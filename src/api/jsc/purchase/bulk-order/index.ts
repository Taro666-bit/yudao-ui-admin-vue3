import request from '@/config/axios'

/** 运输方式（v1.32 货代直发单加；和后端 JscTransportMethodEnum 对齐） */
export type JscTransportMethod = 'AIR' | 'SEA_LCL' | 'LAND'

/** 运输方式选项：页面下拉和展示都从这里取，别处不再各写一份 */
export const TRANSPORT_METHOD_OPTIONS: { value: JscTransportMethod; label: string }[] = [
  { value: 'AIR', label: '空运' },
  { value: 'SEA_LCL', label: '海运拼箱' },
  { value: 'LAND', label: '陆运' }
]

/** 运输方式值 → 中文名；没填或不认识的原样返回（空则给短横线） */
export const transportMethodLabel = (value?: string | null): string => {
  if (!value) return '-'
  return TRANSPORT_METHOD_OPTIONS.find((o) => o.value === value)?.label ?? value
}

/** 直发单行（一条 = 一个采购单行；v1.32 前叫“散货单行”） */
export interface JscBulkOrderItemVO {
  id: number
  purchaseOrderItemId: number
  purchaseOrderNo?: string
  productId: number
  productSku?: string
  productName?: string
  qty: number // 直发数量
}

/** 货代直发单（04 表 21；第 3 步任务书 §3.3；v1.32 前叫“散货单”） */
export interface JscBulkOrderVO {
  id: number
  no: string // SH-日期-流水
  status: string // IN_TRANSIT / ARRIVED / WITHDRAWN
  forwarderId?: number | null
  forwarderName?: string
  amount?: number | null // 金额（人民币）
  eta?: string | null // 预计到仓日 yyyy-MM-dd
  /** 运输方式 AIR 空运 / SEA_LCL 海运拼箱 / LAND 陆运（v1.32 加，可空） */
  transportMethod?: JscTransportMethod | string | null
  arrivalTime?: Date | null
  arrivalUserId?: number | null
  arrivalUserName?: string
  withdrawTime?: Date | null
  withdrawUserId?: number | null
  withdrawUserName?: string
  remark?: string
  createTime?: Date
  creatorName?: string
  /** 直发结算单状态：DRAFT 未确认 / CONFIRMED 已确认 / null 没有结算单 */
  settlementStatus?: string | null
  /** 能不能撤回（status = IN_TRANSIT 且结算单未确认）；前端只在 true 时显示【撤回】 */
  withdrawable?: boolean
  items?: JscBulkOrderItemVO[]
}

/** 直发单页签的筛选 */
export interface JscBulkOrderPageReqVO extends PageParam {
  status?: string
  forwarderId?: number
}

// 直发单分页（按生成时间从晚到早；权限 jsc:purchase-order:query）
export const getBulkOrderPage = (params: JscBulkOrderPageReqVO) => {
  return request.get<PageResult<JscBulkOrderVO[]>>({ url: '/jsc/bulk-order/page', params })
}

// 补录（整张表单语义：传 null = 清空）
export const updateBulkOrder = (data: {
  id: number
  forwarderId?: number | null
  amount?: number | null
  transportMethod?: JscTransportMethod | string | null
  eta?: string | null
  remark?: string | null
}) => {
  return request.put({ url: '/jsc/bulk-order/update', data })
}

// 确认到仓（在途 → 已到仓，不弹确认）
export const confirmBulkOrderArrival = (id: number) => {
  return request.put({ url: '/jsc/bulk-order/confirm-arrival', data: { id } })
}

// 撤回（原因必填）
export const withdrawBulkOrder = (data: { id: number; reason: string }) => {
  return request.put({ url: '/jsc/bulk-order/withdraw', data })
}
