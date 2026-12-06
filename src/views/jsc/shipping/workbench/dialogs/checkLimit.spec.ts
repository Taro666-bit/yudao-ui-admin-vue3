// vitest 没装在项目 node_modules 里（npx 临时拉），类型用这份声明兜底，ts:check 才过
/// <reference types="@types/node" />
declare const describe: (name: string, fn: () => void) => void
declare const it: (name: string, fn: () => void) => void
declare const expect: (value: any) => any

import { baseOf, limitOf, overLimit, overLimitText } from './checkLimit'

// ======================== 夹具 ========================

/** 首次核对行：plan 300、待装柜 300（shipped 600 / loaded 300 / bulk 0） */
const firstRow = (actualQty: number | null) => ({
  planQty: 300,
  confirmed: false,
  lastActualQty: null,
  actualQty,
  waitLoadQty: 300
})

/** 重新核对行：plan 300、上次实装 250、退回后待装柜 350（shipped 600 / loaded 250 / bulk 0） */
const recheckRow = (actualQty: number | null) => ({
  planQty: 300,
  confirmed: true,
  lastActualQty: 250,
  actualQty,
  waitLoadQty: 350
})

// ======================== 基线 ========================

describe('checkLimit baseOf', () => {
  it('首次核对基线 = 本次装柜数', () => {
    expect(baseOf(firstRow(null))).toBe(300)
  })

  it('重新核对基线 = 上次实装数（250，不是 plan 300）', () => {
    expect(baseOf(recheckRow(null))).toBe(250)
  })

  it('confirmed 但上次实装数缺失 → 退回本次装柜数（历史数据兜底）', () => {
    expect(baseOf({ planQty: 300, confirmed: true, lastActualQty: null, actualQty: null, waitLoadQty: 300 })).toBe(300)
  })

  it('没核对过的行不使用上次实装数', () => {
    expect(baseOf({ planQty: 300, confirmed: false, lastActualQty: 250, actualQty: null, waitLoadQty: 300 })).toBe(300)
  })
})

// ======================== 上限 ========================

describe('checkLimit limitOf / overLimit', () => {
  it('首次核对上限 = plan + 待装柜 = 600；600 过、601 拦', () => {
    expect(limitOf(firstRow(null))).toBe(600)
    expect(overLimit(firstRow(600))).toBe(false)
    expect(overLimit(firstRow(601))).toBe(true)
  })

  it('重新核对上限 = 上次实装 + 待装柜 = 250 + 350 = 600；基线以上但在上限内不拦', () => {
    expect(limitOf(recheckRow(null))).toBe(600)
    // 500 > 基线 250，但 ≤ 600 → 不拦（v1.10：少装退回的差量可以补回来）
    expect(overLimit(recheckRow(500))).toBe(false)
    expect(overLimit(recheckRow(601))).toBe(true)
  })

  it('没有待装柜的行不拦（已关闭行例外由后端校验）', () => {
    expect(overLimit({ planQty: 300, confirmed: false, lastActualQty: null, actualQty: 9999, waitLoadQty: 0 })).toBe(false)
  })

  it('实装数没填 → 不拦', () => {
    expect(overLimit(firstRow(null))).toBe(false)
    expect(overLimit(recheckRow(null))).toBe(false)
  })
})

// ======================== 文案 ========================

describe('checkLimit overLimitText', () => {
  it('带的是基线口径的上限值', () => {
    expect(overLimitText(firstRow(601))).toContain('600')
    expect(overLimitText(recheckRow(601))).toContain('600')
  })

  it('首次核对文案说“本次装柜数”，重新核对说“上次实装数”（Y4 2026-12-06，和后端两种错误码对齐）', () => {
    expect(overLimitText(firstRow(601))).toContain('超过本次装柜数')
    expect(overLimitText(recheckRow(601))).toContain('超过上次实装数')
  })
})
