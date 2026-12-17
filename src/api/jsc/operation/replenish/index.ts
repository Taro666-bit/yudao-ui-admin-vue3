import request from '@/config/axios'

/** 补货申请行（04 表 18 jsc_replenish_item） */
export interface JscReplenishItemVO {
  id: number
  productId: number
  productSku?: string
  productName?: string
  qty: number // 补货数量
  supplierId?: number | null // 转采购单时按三级解析出的供应商
  supplierName?: string
  purchaseOrderId?: number | null // 转出来的采购单草稿
  purchaseOrderNo?: string
}

/** 补货申请（04 表 17 jsc_replenish）。字段照第 2 步任务书 §3.2 */
export interface JscReplenishVO {
  id?: number
  no: string // 申请单号 BH-日期-流水
  /** 申请类型（v1.37）：REPLENISH 补货 / NEW_PROJECT 新品上架（商品页【新品上架】发起） */
  applyType?: 'REPLENISH' | 'NEW_PROJECT' | string
  shopId: number
  shopName?: string
  projectId: number // 由店铺带出
  projectName?: string
  /** 目的国家（字典 jsc_country；v1.33 替代目的海外仓；转采购单时抄到草稿；必须在项目的涉及国家里） */
  countryCode: string
  /** v1.33 起不再使用：只有存量老单还带仓，新单为空 */
  warehouseId?: number | null
  warehouseName?: string | null
  applicantId?: number
  applicantName?: string
  applyDate?: string // yyyy-MM-dd
  status: string // JscReplenishStatusEnum：WAIT_AUDIT / APPROVED / REJECTED
  auditorId?: number | null
  auditorName?: string
  auditTime?: Date | null
  convertedCount?: number // 已转成几张采购单；> 0 = 已转过
  rejectReason?: string | null
  remark?: string
  skuCount?: number
  qtyTotal?: number
  items?: JscReplenishItemVO[] // 详情返回
}

/** 页签取值 */
export type JscReplenishTab = 'waitAudit' | 'mine' | 'approved' | 'rejected'

/** 补货申请分页：tab 不传 = 全部；waitAudit / mine 按申请日期从早到晚，其余从晚到早 */
export const getReplenishPage = (params: PageParam & Record<string, any>) => {
  return request.get<PageResult<JscReplenishVO[]>>({ url: '/jsc/replenish/page', params })
}

// 补货申请详情（含 items）
export const getReplenish = (id: number): Promise<JscReplenishVO> => {
  return request.get({ url: '/jsc/replenish/get', params: { id } })
}

// 待我审核条数（数字卡）
export const getReplenishCount = (): Promise<{ waitAudit: number }> => {
  return request.get({ url: '/jsc/replenish/count' })
}

// 提交申请（items 至少 1 行，qty > 0；projectId 由店铺带出，前端不传；countryCode 必须在项目的涉及国家里，由后端校验）
/** 提交补货申请 / 新品上架申请（v1.37：applyType 不传 = 补货；商品页【新品上架】传 NEW_PROJECT） */
export const submitReplenish = (data: {
  shopId: number
  countryCode: string
  remark?: string
  applyType?: 'REPLENISH' | 'NEW_PROJECT'
  items: { productId: number; qty: number }[]
}): Promise<number> => {
  return request.post({ url: '/jsc/replenish/submit', data })
}

// 审核（approve = false 时 reason 必填）
export const auditReplenish = (data: { id: number; approve: boolean; reason?: string }) => {
  return request.put({ url: '/jsc/replenish/audit', data })
}

// 转采购单（一张申请只能转一次）
export const convertReplenish = (id: number): Promise<{ convertedCount: number; purchaseOrderIds: number[] }> => {
  return request.put({ url: '/jsc/replenish/convert', data: { id } })
}

// 删除未通过的补货申请（申请人本人删自己 REJECTED 的，或持 audit 权限的人删；状态不对 / 无权由后端拦）
export const deleteReplenish = (id: number) => {
  return request.delete({ url: '/jsc/replenish/delete', params: { id } })
}
