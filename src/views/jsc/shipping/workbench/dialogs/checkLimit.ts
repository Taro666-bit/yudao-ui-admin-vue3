/**
 * 核对弹窗 · 多装上限（2026-12-06 v1.10）：
 * 差量基线 = 重新核对（打开时行已核对过）用上次的实装数、首次核对用本次装柜数；上限 = 基线 + 该行待装柜数。
 * 已关闭行例外由后端校验（前端没有 closed 字段，不拦）。纯函数单独放一个文件，vitest 直接测（LoadDialog.spec.ts 的 loadCart 模式）。
 */
import { formatNumber } from '@/views/jsc/components/format'

/** 多装上限计算用到的行字段（CheckRow 的子集） */
export interface CheckLimitRow {
  /** 本次装柜数（核对后不动） */
  planQty: number
  /** 打开时行是否已核对过 */
  confirmed?: boolean | null
  /** 打开时行上一次的实装数（未核对 → null） */
  lastActualQty?: number | null
  /** 正在填的实装数 */
  actualQty: number | null
  /** 该行待装柜数（整行） */
  waitLoadQty: number
}

/** 差量基线：重新核对（confirmed 且有上次实装数）用上次 actual；首次核对用 planQty */
export const baseOf = (row: CheckLimitRow): number =>
  row.confirmed && row.lastActualQty != null ? row.lastActualQty : row.planQty

/** 多装上限 = 基线 + 该行待装柜数 */
export const limitOf = (row: CheckLimitRow): number => baseOf(row) + row.waitLoadQty

/** 超上限：实装数已填、该行有待装柜（没有待装柜的行不拦）且 > 上限 */
export const overLimit = (row: CheckLimitRow): boolean =>
  row.actualQty != null && row.waitLoadQty > 0 && row.actualQty > limitOf(row)

/**
 * 超上限文案按基线口径拆两种（和后端 CHECK_OVER_LOAD / CHECK_OVER_LOAD_RECHECK 对齐）：
 * 首次核对（基线 = 本次装柜数）→「实装数超过本次装柜数 + 待装柜数 {limit}」；
 * 重新核对（基线 = 上次实装数，页面没列显示它）→「实装数超过上次实装数 + 待装柜数 {limit}」。
 */
export const overLimitText = (row: CheckLimitRow): string =>
  isRecheckRow(row)
    ? `实装数超过上次实装数 + 待装柜数 ${formatNumber(limitOf(row))}`
    : `实装数超过本次装柜数 + 待装柜数 ${formatNumber(limitOf(row))}`

/** 该行是不是按“重新核对”口径（基线 = 上次实装数）；和 baseOf 的判定保持一致 */
export const isRecheckRow = (row: CheckLimitRow): boolean =>
  row.confirmed === true && row.lastActualQty != null
