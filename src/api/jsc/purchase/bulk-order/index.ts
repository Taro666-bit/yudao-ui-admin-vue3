import request from '@/config/axios'

/** 散货单行（一条 = 一个采购单行） */
export interface JscBulkOrderItemVO {
  id: number
  purchaseOrderItemId: number
  purchaseOrderNo?: string
  productId: number
  productSku?: string
  productName?: string
  qty: number // 散货数量
}

/** 散货单（04 表 21；第 3 步任务书 §3.3） */
export interface JscBulkOrderVO {
  id: number
  no: string // SH-日期-流水
  status: string // IN_TRANSIT / ARRIVED / WITHDRAWN
  forwarderId?: number | null
  forwarderName?: string
  amount?: number | null // 金额（人民币）
  eta?: string | null // 预计到仓日 yyyy-MM-dd
  arrivalTime?: Date | null
  arrivalUserId?: number | null
  arrivalUserName?: string
  withdrawTime?: Date | null
  withdrawUserId?: number | null
  withdrawUserName?: string
  remark?: string
  createTime?: Date
  creatorName?: string
  /** 散货结算单状态：DRAFT 未确认 / CONFIRMED 已确认 / null 没有结算单 */
  settlementStatus?: string | null
  /** 能不能撤回（status = IN_TRANSIT 且结算单未确认）；前端只在 true 时显示【撤回】 */
  withdrawable?: boolean
  items?: JscBulkOrderItemVO[]
}

/** 散货单页签的筛选 */
export interface JscBulkOrderPageReqVO extends PageParam {
  status?: string
  forwarderId?: number
}

// 散货单分页（按生成时间从晚到早；权限 jsc:purchase-order:query）
export const getBulkOrderPage = (params: JscBulkOrderPageReqVO) => {
  return request.get<PageResult<JscBulkOrderVO[]>>({ url: '/jsc/bulk-order/page', params })
}

// 补录（整张表单语义：传 null = 清空）
export const updateBulkOrder = (data: {
  id: number
  forwarderId?: number | null
  amount?: number | null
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
