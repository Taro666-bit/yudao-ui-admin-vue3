import request from '@/config/axios'

/**
 * 第 6 步物流费用单接口（任务书 §3.4；权限前缀 jsc:logistics-fee:）。
 * 页签⑤ FeePanel 和「物流费用付款」页共用这组接口；export 的权限是 query（§7 取舍 4）。
 */

export interface JscLogisticsFeeItemVO {
  id?: number
  itemName: string
  currency: string // jsc_currency 字典；默认 CNY
  originalAmount: number // 原币金额（> 0）
  exchangeRate?: number | null // CNY 恒 1；外币空 = 取配置（后端带出可改）
  rmbAmount?: number | null // 后端算 = 原币 × 汇率
  payMethod: 'PUBLIC' | 'PRIVATE'
  remark?: string | null
}

export interface JscLogisticsFeeSaveReqVO {
  bizType: 'VESSEL' | 'BULK'
  vesselId?: number | null // VESSEL 必填
  bulkOrderId?: number | null // BULK 必填
  serviceProviderId: number
  sourceFileUrl?: string | null
  sourceFileName?: string | null
  remark?: string | null
  items: JscLogisticsFeeItemVO[]
}

/** 子付款单（费用单确认后按对公 / 对私各生成一条） */
export interface JscSubPaymentVO {
  id: number
  no: string // ZF-
  payMethod: 'PUBLIC' | 'PRIVATE'
  payableAmount: number
  status: 'UNPAID' | 'PAID' | 'CANCELLED'
  payTime?: string | null
  payCurrency?: string | null
  payAmount?: number | null
  payRmbAmount?: number | null
  payeeSnapshot?: { payeeTitle: string; accountNo: string; bankName?: string | null } | null
}

export interface JscLogisticsFeeVO {
  id: number
  no: string // FY-
  requestNo?: string | null // SQ-；确认后才生成，每次确认重新生成
  bizType: 'VESSEL' | 'BULK'
  vesselId?: number | null
  vesselName?: string | null
  bulkOrderId?: number | null
  bulkOrderNo?: string | null
  serviceProviderId: number
  serviceProviderName?: string | null
  sourceFileUrl?: string | null
  sourceFileName?: string | null
  status: 'EDITING' | 'CONFIRMED' | 'REJECTED' | 'PAID' | 'CANCELLED'
  requestTime?: string | null
  rejectReason?: string | null
  rejectTime?: string | null
  createTime?: string | null
  version: number
  remark?: string | null
  publicTotal?: number | null // 对公合计（人民币）
  privateTotal?: number | null // 对私合计（人民币）
  totalRmb?: number | null
  items?: JscLogisticsFeeItemVO[] // 只有 get 一定带；page 不返回（评审 A4）
  subPayments?: JscSubPaymentVO[]
}

/** page 行（§3.4：列表不展开行，page 的 items 为 null；评审 A4——不许当它有 items） */
export interface JscLogisticsFeePageRowVO extends Omit<JscLogisticsFeeVO, 'items' | 'subPayments'> {}

// 分页（id 倒序；行不带 items / subPayments——费用项目数契约没给，别当它有）
export const getLogisticsFeePage = (params: PageParam & Record<string, any>) => {
  return request.get<PageResult<JscLogisticsFeePageRowVO[]>>({ url: '/jsc/logistics-fee/page', params })
}

// 详情（含 items、subPayments）
export const getLogisticsFee = (id: number): Promise<JscLogisticsFeeVO> => {
  return request.get({ url: '/jsc/logistics-fee/get', params: { id } })
}

// 新建（EDITING；不生成申请单号和子付款单）
export const createLogisticsFee = (data: JscLogisticsFeeSaveReqVO): Promise<number> => {
  return request.post({ url: '/jsc/logistics-fee/create', data })
}

// 暂存（status ∈ EDITING / REJECTED 可暂存，状态不变；带 version）
export const updateLogisticsFee = (data: JscLogisticsFeeSaveReqVO & { id: number; version: number }): Promise<number> => {
  return request.put({ url: '/jsc/logistics-fee/update', data })
}

// 确认（EDITING / REJECTED 都直接回 CONFIRMED；生成申请单号 + 子付款单）
export const confirmLogisticsFee = (data: { id: number; version: number }) => {
  return request.put({
    url: '/jsc/logistics-fee/confirm',
    data
  }) as Promise<{ requestNo: string; subPaymentIds: number[] }>
}

// 退回修改（费用单 CONFIRMED 且没有已付款子单；原因必填）
export const rejectLogisticsFee = (data: { id: number; reason: string }): Promise<boolean> => {
  return request.put({ url: '/jsc/logistics-fee/reject', data })
}

// 导出当前船讯 / 散货单的费用（xlsx 流；权限用 query）
export const exportLogisticsFee = (params: Record<string, any>) => {
  return request.download({ url: '/jsc/logistics-fee/export', params })
}
