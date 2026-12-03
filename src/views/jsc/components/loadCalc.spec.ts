// vitest 没装在项目 node_modules 里（npx 临时拉），类型用这份声明兜底，ts:check 才过
/// <reference types="@types/node" />
declare const describe: (name: string, fn: () => void) => void
declare const it: (name: string, fn: () => void) => void
declare const expect: (value: any) => any

import type { JscPackParams } from '@/api/jsc/shipping/container'
import { calcBoxCount, hasBoxSize, rowVolume, rowWeight } from './loadCalc'

/** 数值比较（浮点乘法会有 0.1 + 0.2 的误差） */
const close = (a: number, b: number) => Math.abs(a - b) < 1e-9

const sofa: JscPackParams = { unitVolume: 0.05, unitGrossWeight: 15, packQty: 2 }
const boxed: JscPackParams = { ...sofa, hasOuterPack: true, boxLength: 120, boxWidth: 100, boxHeight: 80, boxGrossWeight: 520 }

describe('hasBoxSize', () => {
  it('hasOuterPack 为 null 视为有；长宽高都 > 0 才算齐', () => {
    expect(hasBoxSize({ ...boxed, hasOuterPack: null })).toBe(true)
    expect(hasBoxSize({ ...boxed, hasOuterPack: false })).toBe(false)
    expect(hasBoxSize({ ...boxed, boxHeight: null })).toBe(false)
    expect(hasBoxSize({ ...boxed, boxLength: 0 })).toBe(false)
    expect(hasBoxSize({})).toBe(false)
  })
})

describe('calcBoxCount', () => {
  it('ceil(件数 ÷ 每箱装数)；每箱装数空或 ≤ 0 按 1', () => {
    expect(calcBoxCount(401, 2)).toBe(201)
    expect(calcBoxCount(100, 2)).toBe(50)
    expect(calcBoxCount(100, null)).toBe(100)
    expect(calcBoxCount(100, 0)).toBe(100)
    expect(calcBoxCount(0, 2)).toBe(0)
  })
})

describe('rowVolume', () => {
  it('有外箱尺寸 → 箱数 × 外箱体积，不估算（同后端 testLoadCalc_boxSize）', () => {
    const v = rowVolume(boxed, 100)
    expect(close(v.value, 48)).toBe(true)
    expect(v.estimated).toBe(false)
  })
  it('没外箱尺寸 → 件数 × 单件体积，估算', () => {
    const v = rowVolume(sofa, 100)
    expect(close(v.value, 5)).toBe(true)
    expect(v.estimated).toBe(true)
  })
  it('外箱尺寸不齐 → 退回估算，哪怕外箱长宽有值', () => {
    expect(rowVolume({ ...boxed, boxHeight: null }, 100).estimated).toBe(true)
  })
  it('hasOuterPack = false 填了外箱尺寸也不用', () => {
    expect(rowVolume({ ...boxed, hasOuterPack: false }, 100).estimated).toBe(true)
  })
})

describe('rowWeight', () => {
  it('有外箱毛重且外箱尺寸齐 → 箱数 × 外箱毛重', () => {
    const w = rowWeight(boxed, 100)
    expect(close(w.value, 26000)).toBe(true)
    expect(w.missing).toBe(false)
  })
  it('外箱尺寸不齐 → 件数 × 单件毛重', () => {
    expect(close(rowWeight({ ...boxed, boxHeight: null }, 100).value, 1500)).toBe(true)
  })
  it('没外箱毛重 → 件数 × 单件毛重', () => {
    expect(close(rowWeight({ ...boxed, boxGrossWeight: null }, 100).value, 1500)).toBe(true)
  })
  it('单件毛重也空 → missing', () => {
    expect(rowWeight({ ...boxed, boxGrossWeight: null, unitGrossWeight: null }, 100).missing).toBe(true)
    expect(rowWeight({}, 100).missing).toBe(true)
  })
})
