import request from '@/config/axios'

/**
 * 第 6 步定金流水接口（任务书 §3.3；权限前缀 jsc:deposit:）。
 * amount 一律正数录入；负数（付款单抵扣）只能由后端 pay 生成，前端不改不录。
 */

export interface JscDepositRecordVO {
  id: number
  supplierId: number
  supplierName?: string | null
  payDate: string // yyyy-MM-dd
  amount: number // 正数付的、负数抵扣的
  handlerId?: number | null
  handlerName?: string | null
  sourceType: 'MANUAL' | 'PAYMENT'
  paymentId?: number | null
  paymentNo?: string | null // source_type = PAYMENT 时带；MANUAL 为 null
  status: 'VALID' | 'VOID'
  remark?: string | null
  createTime?: string | null
}

// 分页（pay_date 倒序、id 倒序）
export const getDepositPage = (params: PageParam & Record<string, any>) => {
  return request.get<PageResult<JscDepositRecordVO[]>>({ url: '/jsc/deposit/page', params })
}

// 新建（amount > 0）
export const createDeposit = (data: {
  supplierId: number
  payDate: string
  amount: number
  handlerId?: number
  remark?: string
}): Promise<number> => {
  return request.post({ url: '/jsc/deposit/create', data })
}

// 修改（只许手录的；不许改 supplierId，后端拦）
export const updateDeposit = (data: {
  id: number
  payDate?: string
  amount?: number
  handlerId?: number
  remark?: string
}): Promise<boolean> => {
  return request.put({ url: '/jsc/deposit/update', data })
}

// 删除（只许手录的；逻辑删）
export const deleteDeposit = (id: number) => {
  return request.delete({ url: '/jsc/deposit/delete', params: { id } })
}

// 某供应商当前余额（SUM(有效流水)；没有流水 → 0）
export const getDepositBalance = (supplierId: number): Promise<{ balance: number }> => {
  return request.get({ url: '/jsc/deposit/get-balance', params: { supplierId } })
}

// 导出当前筛选（xlsx 流）
export const exportDeposit = (params: Record<string, any>) => {
  return request.download({ url: '/jsc/deposit/export', params })
}
