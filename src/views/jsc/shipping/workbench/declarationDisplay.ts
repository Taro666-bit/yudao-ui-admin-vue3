import type {
  JscCustomsGroupVO,
  JscDiffItemVO,
  JscPreCheckMissingVO,
  JscBuyoutItemVO,
  JscInspectionItemVO
} from '@/api/jsc/shipping/declaration'

/**
 * 页签③的展示纯函数（第 20 批 §5 前端第 4 条：新增 declaration 的纯函数 spec）。
 * 全部容错：null / undefined / 乱值都不抛（11-30 渲染卡死的教训）。
 */

/** 三项检查的缺项 → 一行一条（DepartDialog / BatchDepartDialog 里 JscPreCheckList 已按行渲染，这里给合计 / 导出用） */
export const missingToLabels = (missing?: JscPreCheckMissingVO[] | null): string[] =>
  (missing || []).map((m) => m?.label || '')

/** C 区组状态文案（03 684 行）：已过期优先（GENERATED 后截单又提交过 → 必须重新生成），其余按状态 */
export const groupStatusLabel = (
  status: JscCustomsGroupVO['status'] | string | null | undefined,
  expired?: boolean | null
): string => {
  if (expired) return '已过期'
  switch (status) {
    case 'WAIT_SI':
      return '待截单'
    case 'WAIT_INSPECTION':
      return '待商检'
    case 'READY':
      return '可生成'
    case 'GENERATED':
      return '已生成'
    default:
      return String(status ?? '-')
  }
}

/** D 区差异原因三类（03 698 行：少装 / 多装 / 其他） */
export const diffTypeLabel = (type?: JscDiffItemVO['reasonType'] | string | null): string => {
  switch (type) {
    case 'SHORT':
      return '少装'
    case 'OVER':
      return '多装'
    case 'OTHER':
      return '其他'
    default:
      return '-'
  }
}

/** E 区买单项是否填齐（报关单号 + 报关方都非空才算；03 712 行：没填齐不算"报关资料已完成"） */
export const buyoutFilledLabel = (item?: JscBuyoutItemVO | null): boolean =>
  !!(item?.declNo && String(item.declNo).trim() && item?.broker && String(item.broker).trim())

/** B 区计划数合计（03 657 行"商品数 / 计划数"的合计；非法值按 0） */
export const planQtyOfItems = (items?: JscInspectionItemVO[] | null): number =>
  (items || []).reduce((n, item) => n + (Number(item?.planQty) || 0), 0)

/** C 区境内货源地文案（v1.1 契约 origin 字段；空显示 -） */
export const originLabel = (origin?: string | null): string => {
  const v = typeof origin === 'string' ? origin.trim() : ''
  return v || '-'
}
