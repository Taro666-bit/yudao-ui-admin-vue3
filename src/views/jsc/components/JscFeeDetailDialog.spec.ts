/**
 * JscFeeDetailDialog 弹窗两种入口（2026-12-06 Taro 定「按子付款单看」）：
 * - 物流入口（出运工作台「费用」页签【查看明细】）不传第二个参数 → 整张费用单（标题「费用明细」、全部收费项目、底部子付款单表格）
 * - 财务入口（「物流费用付款」页【付款明细】）传行上的子付款单 { id, payMethod } → 标题「付款明细」、
 *   收费项目只显示该类（对公或对私）、头部 descriptions 加子付款单号 / 对公对私 / 应付金额 / 收款抬头账号 / 子付款单状态、
 *   底部「子付款单」表格不渲染
 * 项目 node_modules 没有 @vue/test-utils（pnpm 布局，不随意动依赖）→ 用 vue 自带 createApp 手动挂载 + app.use(ElementPlus)；
 * DOM 环境用 happy-dom（docblock 声明）；接口层 vi.mock 掉，不发真实请求。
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
import JscFeeDetailDialog from './JscFeeDetailDialog.vue'
import Dialog from '@/components/Dialog/src/Dialog.vue'
import { getLogisticsFee } from '@/api/jsc/finance/logistics-fee'
import type { JscLogisticsFeeVO } from '@/api/jsc/finance/logistics-fee'

// mock 详情接口（组件内部 import * as FeeApi 只用到 getLogisticsFee）
vi.mock('@/api/jsc/finance/logistics-fee', () => ({
  getLogisticsFee: vi.fn()
}))

const mockGetLogisticsFee = getLogisticsFee as unknown as { mockResolvedValue: (v: JscLogisticsFeeVO) => void }

// happy-dom 可能没有 ResizeObserver（el-table 布局要用），缺就补一个空实现
if (typeof (globalThis as any).ResizeObserver === 'undefined') {
  ;(globalThis as any).ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
}

const FEE: JscLogisticsFeeVO = {
  id: 9001,
  no: 'FY-20261206-01',
  requestNo: 'SQ-20261206-01',
  bizType: 'VESSEL',
  vesselId: 16004,
  vesselName: 'COSCO ELA/003E',
  serviceProviderId: 1,
  serviceProviderName: '货代甲',
  status: 'CONFIRMED',
  version: 1,
  items: [
    { itemName: '海运费', currency: 'CNY', originalAmount: 100, rmbAmount: 100, payMethod: 'PUBLIC' },
    { itemName: '私账费', currency: 'CNY', originalAmount: 20, rmbAmount: 20, payMethod: 'PRIVATE' }
  ],
  subPayments: [
    {
      id: 701,
      no: 'ZF-20261206-001',
      payMethod: 'PUBLIC',
      payableAmount: 100,
      status: 'UNPAID',
      payeeSnapshot: { payeeTitle: '货代甲对公', accountNo: '8888' }
    },
    { id: 702, no: 'ZF-20261206-002', payMethod: 'PRIVATE', payableAmount: 20, status: 'UNPAID', payeeSnapshot: null }
  ]
}

const flush = () => new Promise((r) => setTimeout(r, 0))

/** 手动挂载弹窗；open 透传给组件暴露的 open（第二参传子付款单 = 财务入口按子付款单看） */
const mountDialog = async () => {
  const root = document.createElement('div')
  document.body.appendChild(root)
  let dialog: any = null
  const app = createApp(
    defineComponent({
      setup() {
        const r = ref<any>(null)
        onMounted(() => (dialog = r.value))
        return () => h(JscFeeDetailDialog, { ref: r })
      }
    })
  )
  app.use(ElementPlus as any)
  app.component('Dialog', Dialog) // 兜底注册包装组件（正常由 unplugin-vue-components 在编译期注入）
  app.config.warnHandler = () => {} // 全局 Icon 等未注册的告警不刷屏
  app.mount(root)
  await nextTick()
  return {
    app,
    root,
    open: async (...args: any[]) => {
      await dialog.open(...args)
      await nextTick()
      await flush()
    }
  }
}

const dialogText = (root: HTMLElement) => root.querySelector('.el-dialog')?.textContent || ''
const headerTitle = (root: HTMLElement) => root.querySelector('.el-dialog__header')?.textContent || ''
const allTables = (root: HTMLElement) => Array.from(root.querySelectorAll('.el-table'))
/** 收费项目表：表头含「收费项目」的那张 */
const itemsTable = (root: HTMLElement) =>
  allTables(root).find((t) => (t.querySelector('.el-table__header')?.textContent || '').includes('收费项目'))
/** 底部子付款单表：表头含「付款时间」的那张 */
const subTable = (root: HTMLElement) =>
  allTables(root).find((t) => (t.querySelector('.el-table__header')?.textContent || '').includes('付款时间'))
const bodyRowCount = (t: Element) => t.querySelectorAll('.el-table__body tbody tr').length

describe('JscFeeDetailDialog（物流入口看整张 / 财务入口按子付款单看，2026-12-06 Taro 定）', () => {
  it('默认（不传 sub）：标题「费用明细」、收费项目全 2 行、底部「子付款单」表格存在', async () => {
    mockGetLogisticsFee.mockResolvedValue(FEE)
    const { app, root, open } = await mountDialog()
    await open(9001)
    expect(headerTitle(root)).toContain('费用明细')
    expect(bodyRowCount(itemsTable(root)!)).toBe(2)
    expect(dialogText(root)).toContain('海运费')
    expect(dialogText(root)).toContain('私账费')
    expect(subTable(root)).toBeTruthy()
    expect(dialogText(root)).toContain('ZF-20261206-001')
    app.unmount()
    root.remove()
  })

  it('传 PUBLIC：标题「付款明细」、收费项目只有对公 1 行、没有对私行', async () => {
    mockGetLogisticsFee.mockResolvedValue(FEE)
    const { app, root, open } = await mountDialog()
    await open(9001, { id: 701, payMethod: 'PUBLIC' })
    expect(headerTitle(root)).toContain('付款明细')
    const it = itemsTable(root)!
    expect(bodyRowCount(it)).toBe(1)
    expect(it.textContent).toContain('海运费')
    expect(it.textContent).not.toContain('私账费')
    app.unmount()
    root.remove()
  })

  it('传 PRIVATE：收费项目只有对私 1 行、没有对公行', async () => {
    mockGetLogisticsFee.mockResolvedValue(FEE)
    const { app, root, open } = await mountDialog()
    await open(9001, { id: 702, payMethod: 'PRIVATE' })
    expect(headerTitle(root)).toContain('付款明细')
    const it = itemsTable(root)!
    expect(bodyRowCount(it)).toBe(1)
    expect(it.textContent).toContain('私账费')
    expect(it.textContent).not.toContain('海运费')
    app.unmount()
    root.remove()
  })

  it('传 sub：头部出现「子付款单号」「应付金额（人民币）」等，底部「子付款单」表格不渲染', async () => {
    mockGetLogisticsFee.mockResolvedValue(FEE)
    const { app, root, open } = await mountDialog()
    await open(9001, { id: 701, payMethod: 'PUBLIC' })
    const text = dialogText(root)
    expect(text).toContain('子付款单号')
    expect(text).toContain('ZF-20261206-001')
    expect(text).toContain('应付金额（人民币）')
    expect(text).toContain('100.00')
    expect(text).toContain('货代甲对公 · 8888')
    expect(subTable(root)).toBeUndefined()
    expect(allTables(root).length).toBe(1) // 只剩收费项目一张表
    app.unmount()
    root.remove()
  })

  it('传的 id 在 subPayments 里配不到 → 按 payMethod 兜底，仍显示对私那条并过滤', async () => {
    mockGetLogisticsFee.mockResolvedValue(FEE)
    const { app, root, open } = await mountDialog()
    await open(9001, { id: 424242, payMethod: 'PRIVATE' })
    expect(dialogText(root)).toContain('ZF-20261206-002')
    const it = itemsTable(root)!
    expect(bodyRowCount(it)).toBe(1)
    expect(it.textContent).toContain('私账费')
    expect(it.textContent).not.toContain('海运费')
    app.unmount()
    root.remove()
  })
})
