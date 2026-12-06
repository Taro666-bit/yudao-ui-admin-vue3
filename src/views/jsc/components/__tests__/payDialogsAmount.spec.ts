/**
 * 付款回填两弹窗「金额只读 = 实际应付」（2026-12-06 定：一次付清、不做部分付款）：
 * - JscSubPayDialog（物流子付款单）/ JscPayDialog（采购付款）改动一致，三件事都各测一遍：
 *   ① 打开后「金额」input 带 disabled（只读，不可手改）
 *   ② 切成 USD、填实付汇率 7.15 → 金额自动折算 = round(实际应付 ÷ 7.15, 2)
 *   ③ USD 不填汇率点【确定】→ el-form validate 失败、PaymentApi.payPayment 不被调用
 *   另补：JscPayDialog 改抵扣定金 → 金额跟随实际应付（onDeductChange → recalcPayAmount）
 * 项目 node_modules 没有 @vue/test-utils（pnpm 布局，不随意动依赖）→ 照 JscFeeDetailDialog.spec.ts
 * 用 vue 自带 createApp 手动挂载 + app.use(ElementPlus)；DOM 环境用 happy-dom；接口层 vi.mock 掉。
 * // @vitest-environment happy-dom
 */
// @vitest-environment happy-dom
/// <reference types="@types/node" />
declare const describe: (name: string, fn: () => void) => void
declare const it: (name: string, fn: () => void | Promise<void>) => void
declare const expect: (value: any) => any
declare const vi: {
  fn: (impl?: (...args: any[]) => any) => any
  mock: (path: string, factory: () => any) => void
}

import { createApp, defineComponent, h, nextTick, onMounted, ref } from 'vue'
import ElementPlus from 'element-plus'
import JscSubPayDialog from '../JscSubPayDialog.vue'
import JscPayDialog from '../JscPayDialog.vue'
import Dialog from '@/components/Dialog/src/Dialog.vue'
import { payPayment } from '@/api/jsc/finance/payment'

// mock 回填接口（两个组件都只 import * as PaymentApi 用 payPayment）
vi.mock('@/api/jsc/finance/payment', () => ({
  payPayment: vi.fn()
}))

const mockPayPayment = payPayment as unknown as { mockClear: () => void; mockResolvedValue: (v: any) => void }

// mock 字典（避免拉真 dict store / sessionStorage 缓存；组件只用 JSC_CURRENCY）
vi.mock('@/utils/dict', () => ({
  DICT_TYPE: { JSC_CURRENCY: 'jsc_currency' },
  getStrDictOptions: () => [
    { value: 'CNY', label: '人民币' },
    { value: 'USD', label: '美元' }
  ]
}))

// happy-dom 可能没有 ResizeObserver（el-table / popper 布局要用），缺就补一个空实现
if (typeof (globalThis as any).ResizeObserver === 'undefined') {
  ;(globalThis as any).ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
}

const flush = () => new Promise((r) => setTimeout(r, 0))

type Row = Record<string, any>

/** 物流子付款单行（应付 715，折算示例：715 ÷ 7.15 = 100.00） */
const subRow: Row = {
  id: 701,
  no: 'ZF-20261206-001',
  version: 0,
  payMethod: 'PUBLIC',
  payableAmount: 715,
  status: 'UNPAID',
  serviceProviderName: '货代甲',
  payeeSnapshot: { payeeTitle: '货代甲对公', accountNo: '8888' }
}

/** 采购付款单行（应付 715、定金余额 500） */
const purchaseRow: Row = {
  id: 801,
  no: 'FK-20261206-001',
  version: 0,
  paymentType: 'PURCHASE',
  supplierId: 1,
  supplierName: '供应商甲',
  payableAmount: 715,
  depositBalance: 500,
  status: 'UNPAID',
  payeeSnapshot: null
}

/** 手动挂载一个弹窗组件（照 JscFeeDetailDialog.spec 的 mountDialog） */
const mountDialog = async (comp: any) => {
  const root = document.createElement('div')
  document.body.appendChild(root)
  let dialog: any = null
  const app = createApp(
    defineComponent({
      setup() {
        const r = ref<any>(null)
        onMounted(() => (dialog = r.value))
        return () => h(comp, { ref: r })
      }
    })
  )
  app.use(ElementPlus as any)
  app.component('Dialog', Dialog) // 兜底注册包装组件（正常由 unplugin-vue-components 在编译期注入）
  app.config.warnHandler = () => {} // 全局 UploadFile 等未注册的告警不刷屏
  app.config.errorHandler = () => {} // 用例 ③ validate 抛错走这里，不当 unhandled rejection
  app.mount(root)
  await nextTick()
  return {
    app,
    root,
    open: async (...args: any[]) => {
      dialog.open(...args)
      await nextTick()
      await flush()
    }
  }
}

/** label 是指定文字的那个 el-form-item */
const formItem = (root: HTMLElement, label: string) =>
  Array.from(root.querySelectorAll('.el-form-item')).find(
    (el) => (el.querySelector('.el-form-item__label')?.textContent || '').trim() === label
  )

/** 金额输入框（含 disabled 判定与显示值） */
const amountInput = (root: HTMLElement) => formItem(root, '金额')!.querySelector('input') as HTMLInputElement

/** 静默全局 promise 拒绝（validate 失败的 rejected promise 会被 happy-dom 当 unhandled） */
let muteReject: ((e: any) => void) | null = null
const silenceUnhandled = () => {
  muteReject = () => {
    // PromiseRejectionEvent 来自 el-form validate 失败，测试里已断言 payPayment 未被调，吞掉即可
  }
  window.addEventListener('unhandledrejection', muteReject)
}
const restoreUnhandled = () => {
  if (muteReject) window.removeEventListener('unhandledrejection', muteReject)
  muteReject = null
}

/** 往 el-input-number 的原生 input 里打字并提交（input + change），等模型更新 */
const setInputNumber = async (input: HTMLInputElement, value: string) => {
  input.focus()
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await nextTick()
  input.dispatchEvent(new Event('change', { bubbles: true }))
  input.blur()
  await nextTick()
  await flush()
}

/** 把币种下拉切成指定文字（打开下拉 → 点选项），等 onCurrencyChange 跑完 */
const chooseCurrency = async (root: HTMLElement, label: string) => {
  const select = formItem(root, '币种')!.querySelector('.el-select') as HTMLElement
  select.click()
  await flush()
  const option = Array.from(document.querySelectorAll('.el-select-dropdown__item')).find(
    (el) => (el.textContent || '').trim() === label
  ) as HTMLElement
  option.click()
  await nextTick()
  await flush()
}

const teardown = (ctx: { app: any; root: HTMLElement }) => {
  ctx.app.unmount()
  ctx.root.remove()
}

// ======================== JscSubPayDialog（物流子付款单） ========================

describe('JscSubPayDialog：金额只读 = 实际应付（2026-12-06 定）', () => {
  it('① 打开后金额 input 带 disabled，默认 CNY = 应付 715', async () => {
    const ctx = await mountDialog(JscSubPayDialog)
    await ctx.open(subRow)
    const input = amountInput(ctx.root)
    expect(input.hasAttribute('disabled')).toBe(true)
    expect(parseFloat(input.value)).toBe(715)
    teardown(ctx)
  })

  it('② 切 USD、填汇率 7.15 → 金额自动折算 = round(715 ÷ 7.15, 2) = 100', async () => {
    const ctx = await mountDialog(JscSubPayDialog)
    await ctx.open(subRow)
    await chooseCurrency(ctx.root, '美元')
    const rateInput = formItem(ctx.root, '汇率')!.querySelector('input') as HTMLInputElement
    await setInputNumber(rateInput, '7.15')
    expect(parseFloat(amountInput(ctx.root).value)).toBe(100)
    teardown(ctx)
  })

  it('③ USD 不填汇率点【确定】→ validate 失败、PaymentApi.payPayment 不被调用', async () => {
    mockPayPayment.mockClear()
    mockPayPayment.mockResolvedValue({})
    silenceUnhandled()
    const ctx = await mountDialog(JscSubPayDialog)
    await ctx.open(subRow)
    await chooseCurrency(ctx.root, '美元')
    const submit = ctx.root.querySelector('.el-dialog__footer .el-button--primary') as HTMLElement
    submit.click()
    await flush()
    await flush()
    const calls = (payPayment as any).mock.calls.length
    expect(calls).toBe(0)
    teardown(ctx)
    restoreUnhandled()
  })
})

// ======================== JscPayDialog（采购付款） ========================

describe('JscPayDialog：金额只读 = 实际应付（2026-12-06 定）', () => {
  it('① 打开后金额 input 带 disabled，默认 CNY = 应付 715', async () => {
    const ctx = await mountDialog(JscPayDialog)
    await ctx.open(purchaseRow)
    const input = amountInput(ctx.root)
    expect(input.hasAttribute('disabled')).toBe(true)
    expect(parseFloat(input.value)).toBe(715)
    teardown(ctx)
  })

  it('② 切 USD、填汇率 7.15 → 金额自动折算 = round(715 ÷ 7.15, 2) = 100', async () => {
    const ctx = await mountDialog(JscPayDialog)
    await ctx.open(purchaseRow)
    await chooseCurrency(ctx.root, '美元')
    const rateInput = formItem(ctx.root, '汇率')!.querySelector('input') as HTMLInputElement
    await setInputNumber(rateInput, '7.15')
    expect(parseFloat(amountInput(ctx.root).value)).toBe(100)
    teardown(ctx)
  })

  it('③ USD 不填汇率点【确定】→ validate 失败、PaymentApi.payPayment 不被调用', async () => {
    mockPayPayment.mockClear()
    mockPayPayment.mockResolvedValue({})
    silenceUnhandled()
    const ctx = await mountDialog(JscPayDialog)
    await ctx.open(purchaseRow)
    await chooseCurrency(ctx.root, '美元')
    const submit = ctx.root.querySelector('.el-dialog__footer .el-button--primary') as HTMLElement
    submit.click()
    await flush()
    await flush()
    const calls = (payPayment as any).mock.calls.length
    expect(calls).toBe(0)
    teardown(ctx)
    restoreUnhandled()
  })

  it('④ CNY 改抵扣定金 100 → 金额跟随实际应付 = 615（onDeductChange → recalcPayAmount）', async () => {
    const ctx = await mountDialog(JscPayDialog)
    await ctx.open(purchaseRow)
    const deductInput = formItem(ctx.root, '本次抵扣定金')!.querySelector('input') as HTMLInputElement
    await setInputNumber(deductInput, '100')
    expect(parseFloat(amountInput(ctx.root).value)).toBe(615)
    teardown(ctx)
  })
})
