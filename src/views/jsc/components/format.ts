import { erpNumberFormatter } from '@/utils/index'

/** 单价：保留 4 位小数（03 / 04 的金额与数量约定：单价 4 位、金额 2 位） */
export const formatPrice = (num: number | string | undefined | null): string =>
  erpNumberFormatter(num ?? undefined, 4)

/** 金额：保留 2 位小数 + 千分位（1234567.891 → 1,234,567.89）；null / undefined / 空串 / 非数字 → '—'。
 *  只用于显示（评审 B11）：返回值带逗号，不许再拿去 Number() 参与 计算。 */
export const formatAmount = (num: number | string | undefined | null): string => {
  if (num == null || num === '') return '—'
  const value = Number(num)
  if (Number.isNaN(value)) return '—'
  return value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

/** 数字去掉末尾多余的零 + 千分位（7560.0000 → 7,560；0.0500 → 0.05）；空值返回空串 */
export const formatNumber = (
  num: number | string | undefined | null,
  maxDigits = 4
): string => {
  if (num == null || num === '') return ''
  const value = Number(num)
  if (Number.isNaN(value)) return ''
  return value.toLocaleString('en-US', { maximumFractionDigits: maxDigits })
}

/** 百分比：12.5 → 12.5%；空值返回空串 */
export const formatPercent = (num: number | string | undefined | null): string =>
  num == null || num === '' ? '' : `${formatNumber(num)}%`
