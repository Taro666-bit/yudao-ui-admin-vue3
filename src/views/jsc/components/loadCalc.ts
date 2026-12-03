/**
 * 装柜行体积 / 行重量（2026-12-03 v1.1，口径同后端 JscProductService.rowVolume / rowWeight，改一处要改两处）：
 * - 体积：商品有外箱尺寸（hasOuterPack ≠ false 且外箱长宽高都 > 0）→ 箱数 × 外箱体积；
 *         没有 → 件数 × 单件体积，estimated = true（页面标黄“没填外箱尺寸，体积是估算的”）
 * - 重量：有外箱毛重且外箱尺寸齐 → 箱数 × 外箱毛重；否则 件数 × 单件毛重；单件毛重也空 → missing = true
 * - 箱数 = ceil(件数 ÷ 每箱装数)，每箱装数空或 ≤ 0 按 1
 *
 * 用在装柜弹窗里“还没保存的改动”：后端 load-calc 只看库里已保存的明细，弹窗里改本次装柜数要前端自己按同公式实时算。
 */
import type { JscPackParams } from '@/api/jsc/shipping/container'

const isPositive = (v?: number | null): boolean => v != null && v > 0

/** 外箱尺寸齐不齐（hasOuterPack 为 null 视为有） */
export const hasBoxSize = (p: JscPackParams): boolean =>
  p.hasOuterPack !== false && isPositive(p.boxLength) && isPositive(p.boxWidth) && isPositive(p.boxHeight)

/** 箱数 = ceil(qty ÷ packQty) */
export const calcBoxCount = (qty: number, packQty?: number | null): number => {
  const pack = packQty == null || packQty <= 0 ? 1 : packQty
  return Math.ceil(Math.max(qty, 0) / pack)
}

export type RowVolume = { value: number; estimated: boolean }
export type RowWeight = { value: number; missing: boolean }

export const rowVolume = (p: JscPackParams, qty: number): RowVolume => {
  if (hasBoxSize(p)) {
    const box = ((p.boxLength ?? 0) * (p.boxWidth ?? 0) * (p.boxHeight ?? 0)) / 1000000
    return { value: box * calcBoxCount(qty, p.packQty), estimated: false }
  }
  return { value: (p.unitVolume ?? 0) * qty, estimated: true }
}

export const rowWeight = (p: JscPackParams, qty: number): RowWeight => {
  if (isPositive(p.boxGrossWeight) && hasBoxSize(p)) {
    return { value: (p.boxGrossWeight ?? 0) * calcBoxCount(qty, p.packQty), missing: false }
  }
  if (p.unitGrossWeight != null) {
    return { value: p.unitGrossWeight * qty, missing: false }
  }
  return { value: 0, missing: true }
}
