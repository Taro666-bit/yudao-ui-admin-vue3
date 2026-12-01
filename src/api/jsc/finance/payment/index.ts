import request from '@/config/axios'

/**
 * 第 6 步付款单接口（任务书 §3.2；采购付款单和物流子付款单两类共用）。
 * 权限按 paymentType 分两套：PURCHASE → jsc:purchase-payment:*；LOGISTICS → jsc:sub-payment:*。
 * 页面不显示已作废（CANCELLED）的行（§7 取舍 3）。
 */

export interface JscPaymentVO {
  id: number
  no: string // FK-（采购）/ ZF-（物流子付款单）
  paymentType: 'PURCHASE' | 'LOGISTICS'
  sourceType: 'CONTRACT' | 'FEE'
  sourceId: number
  sourceNo: string
  supplierId?: number | null
  supplierName?: string | null
  serviceProviderId?: number | null
  serviceProviderName?: string | null
  vesselId?: number | null
  vesselName?: string | null
  bulkOrderId?: number | null
  bulkOrderNo?: string | null
  payableAmount: number
  depositDeduct?: number | null
  actualPayable?: number | null
  payMethod?: 'PUBLIC' | 'PRIVATE' | null
  payeeSnapshot?: { payeeTitle: string; accountNo: string; bankName?: string | null } | null
  paymentDays?: number | null
  startDate?: string | null // yyyy-MM-dd
  dueDate?: string | null // yyyy-MM-dd
  status: 'UNPAID' | 'PAID' | 'CANCELLED'
  payTime?: string | null
  payCurrency?: string | null
  payAmount?: number | null
  payRmbAmount?: number | null
  payExchangeRate?: number | null
  voucherFileUrl?: string | null
  undoReason?: string | null
  undoTime?: string | null
  cancelReason?: string | null
  cancelTime?: string | null
  createTime?: string | null
  version: number
  /** 只有 PURCHASE 且 status = UNPAID 时填：该供应商当前定金余额；其余 null */
  depositBalance?: number | null
  /** 只有 LOGISTICS + FEE 时 = 所属费用单 status（EDITING / CONFIRMED / REJECTED / PAID / CANCELLED）；其余 null（第 6 步任务书 §3.2） */
  sourceStatus?: string | null
  /** 只有 LOGISTICS + FEE 时 = 所属费用单申请单号（SQ-）；其余 null。物流费用付款页“付款申请单号”列用（评审 A5，§3.2 新增） */
  requestNo?: string | null
  /** 只有 PURCHASE + CONTRACT 时 = 合同 bill_type（NORMAL / BUYOUT）；其余 null。来源列用（评审 A6，§3.2 新增） */
  billType?: 'NORMAL' | 'BUYOUT' | null
}

/** 数字卡（GET /jsc/payment/get-summary；paymentType 必填。LOGISTICS 时 overdueCount 恒 null） */
export interface JscPaymentSummaryVO {
  unpaidCount: number
  unpaidTotal: number
  overdueCount: number | null
}

/** 回填入参（§3.2.1；LOGISTICS 的 depositDeduct 必须 0，由后端拦） */
export interface JscPaymentPayReqVO {
  id: number
  version: number
  supplierId?: number | null // PURCHASE 抵扣 > 0 时必带（后端锁 key 用）
  depositDeduct?: number
  payTime: string // yyyy-MM-dd HH:mm:ss
  payCurrency: string // 默认 CNY
  payAmount: number
  payExchangeRate?: number | null // CNY 忽略；外币空 = 取配置
  voucherFileUrl?: string | null
}

/** page 筛选（评审 A11：overdue = 只看已逾期，后端筛，不许前端自己过滤当页） */
export interface JscPaymentPageReqVO {
  pageNo: number
  pageSize: number
  paymentType: 'PURCHASE' | 'LOGISTICS'
  status?: 'UNPAID' | 'PAID'
  supplierId?: number | null // PURCHASE
  serviceProviderId?: number | null // LOGISTICS
  payMethod?: 'PUBLIC' | 'PRIVATE' | null
  dueDateStart?: string | null // PURCHASE
  dueDateEnd?: string | null // PURCHASE
  /** 只对 PURCHASE 且 status = UNPAID 有意义（due_date < 今天） */
  overdue?: boolean
  vesselId?: number | null
}

// 分页（UNPAID 按 due_date 升序、LOGISTICS 按 id 升序、PAID 按 pay_time 倒序；不显示已作废）
export const getPaymentPage = (params: JscPaymentPageReqVO) => {
  return request.get<PageResult<JscPaymentVO[]>>({ url: '/jsc/payment/page', params })
}

// 详情
export const getPayment = (id: number): Promise<JscPaymentVO> => {
  return request.get({ url: '/jsc/payment/get', params: { id } })
}

// 回填（状态条件更新，并发由后端拦）
export const payPayment = (data: JscPaymentPayReqVO): Promise<JscPaymentVO> => {
  return request.put({ url: '/jsc/payment/pay', data })
}

// 撤销回填（原因必填，后端参数校验）
export const undoPayPayment = (data: { id: number; version: number; reason: string }): Promise<JscPaymentVO> => {
  return request.put({ url: '/jsc/payment/undo-pay', data })
}

// 导出当前筛选（xlsx 流；文件名后端给的是“采购付款-日期”，这里前端定名）
export const exportPayment = (params: Record<string, any>) => {
  return request.download({ url: '/jsc/payment/export', params })
}

// 供应商定金余额（读 purchase-payment:query 或 deposit:query 任一）
export const getPaymentBalance = (supplierId: number): Promise<{ balance: number }> => {
  return request.get({ url: '/jsc/payment/get-balance', params: { supplierId } })
}

// 数字卡（paymentType 必填；PURCHASE → 待付款 N 笔合计 ¥X + 已逾期 N；LOGISTICS → 待回填 N 笔合计 ¥X）
export const getPaymentSummary = (paymentType: 'PURCHASE' | 'LOGISTICS'): Promise<JscPaymentSummaryVO> => {
  return request.get({ url: '/jsc/payment/get-summary', params: { paymentType } })
}
