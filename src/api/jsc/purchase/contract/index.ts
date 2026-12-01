import request from '@/config/axios'

/**
 * 第 6 步采购合同 / 结算单接口（任务书 §3.1）。字段名 camelCase，前后端逐字对齐；
 * 后端可以多返回字段，前端只许用这里声明的字段。
 */

/** 合同 / 结算单行（§3.1 JscPurchaseContractRespVO；page 不带 items，get 带） */
export interface JscPurchaseContractVO {
  id: number
  no: string // CG- 采购合同 / JS- 买单结算单
  billType: 'NORMAL' | 'BUYOUT'
  sourceType: 'DEPART' | 'BULK'
  vesselId?: number | null
  bulkOrderId?: number | null
  supplierId: number
  supplierName?: string | null
  vesselName?: string | null // 船名 + 航次；BULK 为 null
  bulkOrderNo?: string | null // DEPART 为 null
  status: 'DRAFT' | 'CONFIRMED' | 'CANCELLED' | 'REVOKED'
  invoiceTitleId?: number | null
  invoiceTitleName?: string | null
  taxPercent?: number | null
  paymentDays?: number | null
  startDate?: string | null // yyyy-MM-dd
  dueDate?: string | null // yyyy-MM-dd
  totalQty?: number | null
  totalActualQty?: number | null
  totalAmount?: number | null
  payMethod?: 'PUBLIC' | 'PRIVATE' | null
  payeeSnapshot?: { payeeTitle: string; accountNo: string; bankName?: string | null } | null
  paymentId?: number | null
  paymentStatus?: 'UNPAID' | 'PAID' | null
  missingFields?: string[] // [] / ['INVOICE_TITLE'] / ['CN_NAME'] / 两个都有
  declNos?: string | null // 报关单号列（HKC 开头 = 未回填，标灰）
  cancelReason?: string | null
  confirmTime?: string | null
  createTime?: string | null
  version: number
  remark?: string | null
  items?: JscPurchaseContractItemVO[]
  /** get 现算：行数量和报关单对不上的行（BULK 为 []）；黄条“与报关单不一致：N 行” */
  mismatchLines?: JscContractMismatchLineVO[]
}

/** 合同行 */
export interface JscPurchaseContractItemVO {
  id: number
  purchaseOrderId?: number | null
  purchaseOrderItemId?: number | null
  productId: number
  sku?: string | null
  name?: string | null
  qty: number
  actualQty?: number | null
  price?: number | null
  amount?: number | null
}

/** 行数量和报关单对不上的行（§3.1 list-mismatch / get 的 mismatchLines） */
export interface JscContractMismatchLineVO {
  itemId: number
  sku?: string | null
  name?: string | null
  contractQty: number
  declareQty: number
  diffQty: number
}

/** 数字卡（§3.1 get-summary；两页签合计） */
export interface JscContractSummaryVO {
  toConfirmCount: number
  missingCount: number
}

/** 文档生成结果（§3.1 export 返回；和第 5 步报关文档同一结构） */
export interface JscContractExportRespVO {
  fileUrl: string
  fileName?: string | null
  missingFields: { field: string; label: string }[]
}

// 分页（createTime 倒序；REVOKED / CANCELLED 只对持 jsc:vessel:force-revoke 的人返回）
export const getPurchaseContractPage = (params: PageParam & Record<string, any>) => {
  return request.get<PageResult<JscPurchaseContractVO[]>>({ url: '/jsc/purchase-contract/page', params })
}

// 详情（含 items、mismatchLines）
export const getPurchaseContract = (id: number): Promise<JscPurchaseContractVO> => {
  return request.get({ url: '/jsc/purchase-contract/get', params: { id } })
}

// 编辑草稿（NORMAL 行不改；BUYOUT 行可改 qty / price；返回 mismatch = 是否和报关单对不上）
export const updatePurchaseContract = (data: {
  id: number
  version: number
  startDate?: string | null
  payMethod?: 'PUBLIC' | 'PRIVATE' | null
  invoiceTitleId?: number | null
  remark?: string | null
  items?: { id: number; qty: number; price: number; amount: number }[]
}): Promise<{ mismatch: boolean }> => {
  return request.put({ url: '/jsc/purchase-contract/update', data })
}

// 确认（生成付款单；返回合同上的起算日 / 到期日 / 付款单 id）
export const confirmPurchaseContract = (data: { id: number; version: number }) => {
  return request.put({
    url: '/jsc/purchase-contract/confirm',
    data
  }) as Promise<{ id: number; no: string; startDate: string | null; dueDate: string | null; paymentId: number | null }>
}

// 导出 Word（草稿 / 已确认都能导；fileUrl 直接下载）
export const exportPurchaseContract = (id: number): Promise<JscContractExportRespVO> => {
  return request.get({ url: '/jsc/purchase-contract/export', params: { id } })
}

// 行数量和报关单的差（只返回 diffQty ≠ 0 的行；BULK 返回 []）
export const getPurchaseContractMismatch = (id: number): Promise<JscContractMismatchLineVO[]> => {
  return request.get({ url: '/jsc/purchase-contract/list-mismatch', params: { id } })
}

// 数字卡（不带 billType，两个页签合计）
export const getPurchaseContractSummary = (): Promise<JscContractSummaryVO> => {
  return request.get({ url: '/jsc/purchase-contract/get-summary' })
}
