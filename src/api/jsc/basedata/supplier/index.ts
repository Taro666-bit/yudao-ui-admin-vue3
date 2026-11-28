import request from '@/config/axios'
import type { JscImportResultVO } from '@/api/jsc/common/import'
import type { JscPayeeAccountVO } from '@/api/jsc/common/enums'

/** 供应商开票抬头（04 表 7 jsc_supplier_invoice_title；随档案一起保存） */
export interface JscSupplierInvoiceTitleVO {
  id?: number
  titleName: string // 抬头名称
  taxNo?: string // 纳税人识别号
  isDefault?: boolean // 生成合同时默认选它
}

/** 供应商档案（04 表 6 jsc_supplier） */
export interface JscSupplierVO {
  id?: number
  name: string // 供应商名称
  contact?: string // 联系人
  mobile?: string // 联系方式
  taxPercent?: number // 税点（13 = 13%）
  paymentDays?: number // 账期（天）
  invoiceEnabled?: boolean // 能否开发票
  provinceId?: number // 所在省（芋道区划码）
  cityId?: number // 所在市（芋道区划码；退税风险名单和它比对）
  provinceName?: string // 列表显示用，后端带出
  taxRefundRisk?: boolean // 所在市在退税风险名单里（列表“退税风险”列用）
  cityName?: string // 列表显示用，后端带出
  depositBalance?: number // 定金余额（只读，后端按定金流水实时算）
  invoiceTitles?: JscSupplierInvoiceTitleVO[] // 开票抬头子表
  payeeAccounts?: JscPayeeAccountVO[] // 收款抬头账号子表
  /** 行标黄的提示：所在地区在退税风险名单（“退税风险地区”）；空 = 不标黄。由后端判定 */
  warnTip?: string
  remark?: string // 备注（第 14 批 #8，可选）
  status?: number // CommonStatusEnum 0 启用 / 1 停用（第 14 批 #4）
  createTime?: Date
}

// 查询供应商分页：默认按名称
export const getSupplierPage = (params: PageParam & Record<string, any>) => {
  return request.get<PageResult<JscSupplierVO[]>>({ url: '/jsc/supplier/page', params })
}

// 查询供应商详情（含开票抬头、收款账户两个子表）
export const getSupplier = (id: number): Promise<JscSupplierVO> => {
  return request.get({ url: '/jsc/supplier/get', params: { id } })
}

// 查询供应商精简列表（下拉用）
export const getSimpleSupplierList = (params?: Record<string, any>): Promise<JscSupplierVO[]> => {
  return request.get({ url: '/jsc/supplier/list-simple', params })
}

// 新增供应商（主表单传全部；【+新建】小弹窗传必填项：名称、税点、账期、能否开发票、所在地区）
export const createSupplier = (data: JscSupplierVO): Promise<number> => {
  return request.post({ url: '/jsc/supplier/create', data })
}

// 修改供应商（整条提交，子表整体替换）
export const updateSupplier = (data: JscSupplierVO) => {
  return request.put({ url: '/jsc/supplier/update', data })
}

// 只改供应商状态（第 16 批 #4）：不动其它字段和子表；权限用 jsc:supplier:update
export const updateSupplierStatus = (data: { id: number; status: number }) => {
  return request.put({ url: '/jsc/supplier/update-status', data })
}

// 删除供应商（被引用不能删）
export const deleteSupplier = (id: number) => {
  return request.delete({ url: '/jsc/supplier/delete', params: { id } })
}

// 导出供应商（当前筛选结果）
export const exportSupplier = (params: PageParam & Record<string, any>) => {
  return request.download({ url: '/jsc/supplier/export', params })
}

// 下载供应商导入模板
export const getSupplierImportTemplate = () => {
  return request.download({ url: '/jsc/supplier/import-template' })
}

// 导入供应商
export const importSupplier = (data: FormData): Promise<JscImportResultVO> => {
  return request.upload({ url: '/jsc/supplier/import', data })
}
