import request from '@/config/axios'
import type { JscImportResultVO } from '@/api/jsc/common/import'
import type { JscPayeeAccountVO } from '@/api/jsc/common/enums'

/** 服务商档案（04 表 9 jsc_service_provider） */
export interface JscServiceProviderVO {
  id?: number
  name: string // 公司名称（不分类型）
  contact?: string
  mobile?: string
  servicePort?: string // 服务港口
  regionType?: string // JscRegionTypeEnum：DOMESTIC 国内 / OVERSEAS 国外
  payeeAccounts?: JscPayeeAccountVO[] // 收款抬头账号子表（详情返回）
  payeeAccountCount?: number // 收款账户数（列表用，后端带出）
  /** 行标黄的提示：没有收款账户（费用付款时要用）；空 = 不标黄。由后端判定 */
  warnTip?: string
  remark?: string
  status?: number // CommonStatusEnum 0 启用 / 1 停用（第 14 批 #4）
  createTime?: Date
}

// 查询服务商分页：默认按名称
export const getServiceProviderPage = (params: PageParam & Record<string, any>) => {
  return request.get<PageResult<JscServiceProviderVO[]>>({ url: '/jsc/service-provider/page', params })
}

// 查询服务商详情（含收款账户子表）
export const getServiceProvider = (id: number): Promise<JscServiceProviderVO> => {
  return request.get({ url: '/jsc/service-provider/get', params: { id } })
}

// 查询服务商精简列表（下拉用）
export const getSimpleServiceProviderList = (
  params?: Record<string, any>
): Promise<JscServiceProviderVO[]> => {
  return request.get({ url: '/jsc/service-provider/list-simple', params })
}

// 新增服务商（主表单传全部；【+新建】小弹窗传必填项：公司名称、国内/国外）
export const createServiceProvider = (data: JscServiceProviderVO): Promise<number> => {
  return request.post({ url: '/jsc/service-provider/create', data })
}

// 修改服务商（整条提交，子表整体替换）
export const updateServiceProvider = (data: JscServiceProviderVO) => {
  return request.put({ url: '/jsc/service-provider/update', data })
}

// 只改服务商状态（第 16 批 #4）：不动其它字段和子表；权限用 jsc:service-provider:update
export const updateServiceProviderStatus = (data: { id: number; status: number }) => {
  return request.put({ url: '/jsc/service-provider/update-status', data })
}

// 删除服务商（被引用不能删）
export const deleteServiceProvider = (id: number) => {
  return request.delete({ url: '/jsc/service-provider/delete', params: { id } })
}

// 导出服务商（当前筛选结果）
export const exportServiceProvider = (params: PageParam & Record<string, any>) => {
  return request.download({ url: '/jsc/service-provider/export', params })
}

// 下载服务商导入模板
export const getServiceProviderImportTemplate = () => {
  return request.download({ url: '/jsc/service-provider/import-template' })
}

// 导入服务商
export const importServiceProvider = (data: FormData): Promise<JscImportResultVO> => {
  return request.upload({ url: '/jsc/service-provider/import', data })
}
