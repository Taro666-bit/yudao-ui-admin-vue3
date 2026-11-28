import { erpNumberFormatter } from '@/utils/index'

/** 单价：保留 4 位小数（03 / 04 的金额与数量约定：单价 4 位、金额 2 位） */
export const formatPrice = (num: number | string | undefined | null): string =>
  erpNumberFormatter(num ?? undefined, 4)

/** 金额：保留 2 位小数 */
export const formatAmount = (num: number | string | undefined | null): string =>
  erpNumberFormatter(num ?? undefined, 2)
