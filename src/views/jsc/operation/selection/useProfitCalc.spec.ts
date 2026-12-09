/**
 * 选品表单利润核算的状态机（useProfitCalc）：填齐即算 / 没参数回退手填 / 改了标手填 / 过期响应丢弃
 */
// vitest 没装在项目 node_modules 里（npx 临时拉），类型用这份声明兜底，ts:check 才过
/// <reference types="@types/node" />
declare const describe: (name: string, fn: () => void) => void
declare const it: (name: string, fn: () => void) => void
declare const expect: (value: any) => any
declare const vi: {
  fn: (impl?: (...args: any[]) => any) => any
}

import { nextTick } from 'vue'
import { useProfitCalc } from './useProfitCalc'
import type { JscProfitCalcVO } from '@/api/jsc/operation/selection'

const flush = () => new Promise((r) => setTimeout(r, 0))

const autoVO = (over: Partial<JscProfitCalcVO> = {}): JscProfitCalcVO => ({
  calcSource: 'AUTO',
  countryCode: 'MX',
  platformCode: 'TIKTOK',
  currency: 'MXN',
  exchangeRate: 0.4,
  shipBase: 2500,
  profitParams: { currency: 'MXN' },
  calcDetail: { volume: 0.025704, grossProfit: 105.35 },
  grossProfit: 105.35,
  grossMargin: 13.17,
  roi: 30.04,
  ...over
})

const full = {
  countryCode: 'MX',
  platformCode: 'TIKTOK',
  length: 68,
  width: 27,
  height: 14,
  refPurchasePrice: 76,
  estSalePrice: 800
}

describe('useProfitCalc', () => {
  it('条件不齐 → idle，不调接口', async () => {
    const calc = vi.fn()
    const p = useProfitCalc({ calc, onAuto: () => {} })
    expect(await p.run({ ...full, countryCode: undefined })).toBe(false)
    expect(await p.run({ ...full, platformCode: null })).toBe(false)
    expect(await p.run({ ...full, estSalePrice: null })).toBe(false)
    expect(await p.run({ ...full, length: 0 })).toBe(false)
    expect(calc).not.toHaveBeenCalled()
    expect(p.state.value).toBe('idle')
  })

  it('条件齐 + 后端 AUTO → 回填两个框、标自动算', async () => {
    const calc = vi.fn().mockResolvedValue(autoVO())
    const filled: number[] = []
    const p = useProfitCalc({ calc, onAuto: (m, r) => filled.push(m, r) })
    expect(await p.run(full)).toBe(true)
    expect(calc).toHaveBeenCalledWith(full)
    expect(p.state.value).toBe('auto')
    expect(filled).toEqual([13.17, 30.04])
    expect(p.submitSource.value).toBe('AUTO')
    expect(p.showResult.value).toBe(true)
    expect(p.showManualTip.value).toBe(false)
  })

  it('AUTO 亏损品 → 负数原样回填不被夹成 0；sameNumber b 为 null 走判空分支', async () => {
    // Taro 真机同款亏损数据（后端实算：毛利率 −248.10 / 回报率 −19358.05）
    const calc = vi.fn().mockResolvedValue(autoVO({ grossMargin: -248.1, roi: -19358.05 }))
    const filled: number[] = []
    const p = useProfitCalc({ calc, onAuto: (m, r) => filled.push(m, r) })
    await p.run(full)
    expect(p.state.value).toBe('auto')
    expect(filled).toEqual([-248.1, -19358.05])
    expect(p.result.value?.grossMargin).toBe(-248.1)
    expect(p.result.value?.roi).toBe(-19358.05)
    expect(p.submitSource.value).toBe('AUTO')
    // b（自动算的毛利率）为 null、a 为 0 → 走判空分支：0 ≠ null → 标手填
    const calc2 = vi.fn().mockResolvedValue(autoVO({ grossMargin: undefined as any, roi: 30.04 }))
    const p2 = useProfitCalc({ calc: calc2, onAuto: () => {} })
    await p2.run(full)
    p2.syncFields(0, 30.04)
    expect(p2.state.value).toBe('overridden')
  })

  it('后端 MANUAL（没配参数）→ 黄色提示、不回填、submitSource = MANUAL', async () => {
    const calc = vi.fn().mockResolvedValue({ calcSource: 'MANUAL', manualReason: '该站点（MX · SHOPEE）未配利润参数，请手填' })
    const onAuto = vi.fn()
    const p = useProfitCalc({ calc, onAuto })
    await p.run(full)
    expect(p.state.value).toBe('manual')
    expect(onAuto).not.toHaveBeenCalled()
    expect(p.manualReason.value).toContain('未配利润参数')
    expect(p.submitSource.value).toBe('MANUAL')
    expect(p.showManualTip.value).toBe(true)
    expect(p.showResult.value).toBe(false)
  })

  it('AUTO 后运营改了毛利率 → overridden，submitSource = MANUAL，明细还留着', async () => {
    const calc = vi.fn().mockResolvedValue(autoVO())
    const p = useProfitCalc({ calc, onAuto: () => {} })
    await p.run(full)
    p.syncFields(13.17, 30.04)
    expect(p.state.value).toBe('auto')
    p.syncFields(20, 30.04)
    expect(p.state.value).toBe('overridden')
    expect(p.submitSource.value).toBe('MANUAL')
    expect(p.showResult.value).toBe(true)
    // 改回原值 → 又算自动
    p.syncFields(13.17, 30.04)
    expect(p.state.value).toBe('auto')
    expect(p.submitSource.value).toBe('AUTO')
  })

  it('接口报错 → 按手填走，不抛', async () => {
    const calc = vi.fn().mockRejectedValue(new Error('boom'))
    const p = useProfitCalc({ calc, onAuto: () => {} })
    await expect(p.run(full)).resolves.toBe(true)
    expect(p.state.value).toBe('manual')
    expect(p.manualReason.value).toContain('失败')
  })

  it('过期响应丢弃：先发 A 再发 B，A 后回来不覆盖 B', async () => {
    let resolveA: (v: JscProfitCalcVO) => void = () => {}
    const calc = vi
      .fn()
      .mockImplementationOnce(() => new Promise<JscProfitCalcVO>((r) => (resolveA = r)))
      .mockResolvedValueOnce(autoVO({ grossMargin: 99, roi: 99 }))
    const p = useProfitCalc({ calc, onAuto: () => {} })
    const runA = p.run({ ...full, estSalePrice: 800 })
    const runB = p.run({ ...full, estSalePrice: 900 })
    await runB
    resolveA(autoVO({ grossMargin: 1, roi: 1 }))
    await runA
    await flush()
    expect(p.result.value?.grossMargin).toBe(99)
    expect(p.state.value).toBe('auto')
  })

  it('reset 回到 idle', async () => {
    const calc = vi.fn().mockResolvedValue(autoVO())
    const p = useProfitCalc({ calc, onAuto: () => {} })
    await p.run(full)
    p.reset()
    await nextTick()
    expect(p.state.value).toBe('idle')
    expect(p.result.value).toBeNull()
  })
})
