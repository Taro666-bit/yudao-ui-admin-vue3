import request from '@/config/axios'

/** 收货人税号（04 表 11 jsc_consignee_tax，按国家一套；随档案一起保存） */
export interface JscConsigneeTaxVO {
  id?: number
  countryCode: string // 国家/地区，字典 jsc_country
  crNo?: string // CR 号
  vatNo?: string // VAT 号
  importNo?: string // 进口号
}

/** 收货人抬头（04 表 10 jsc_consignee） */
export interface JscConsigneeVO {
  id?: number
  nameEn: string // 公司名（英文），不记中文名
  address?: string
  phone?: string
  email?: string
  contact?: string
  countryCodes?: string[] // 用在哪些国家，字典 jsc_country 的值
  taxes?: JscConsigneeTaxVO[] // 税号子表（详情返回）
  /** 行标黄的提示：税号子表为空（提单收货人要带税号）；空 = 不标黄。由后端判定 */
  warnTip?: string
  remark?: string
  status?: number // CommonStatusEnum 0 启用 / 1 停用（第 14 批 #4）
  createTime?: Date
}

// 查询收货人抬头分页：默认按公司名
export const getConsigneePage = (params: PageParam & Record<string, any>) => {
  return request.get<PageResult<JscConsigneeVO[]>>({ url: '/jsc/consignee/page', params })
}

// 查询收货人抬头详情（含税号子表）
export const getConsignee = (id: number): Promise<JscConsigneeVO> => {
  return request.get({ url: '/jsc/consignee/get', params: { id } })
}

// 查询收货人抬头精简列表（下拉用；可带 countryCode 按目的国过滤，透传给后端）
export const getSimpleConsigneeList = (params?: {
  countryCode?: string
}): Promise<JscConsigneeVO[]> => {
  return request.get({ url: '/jsc/consignee/list-simple', params })
}

// 新增收货人抬头
export const createConsignee = (data: JscConsigneeVO): Promise<number> => {
  return request.post({ url: '/jsc/consignee/create', data })
}

// 修改收货人抬头（整条提交，子表整体替换）
export const updateConsignee = (data: JscConsigneeVO) => {
  return request.put({ url: '/jsc/consignee/update', data })
}

// 只改收货人抬头状态（第 16 批 #4）：不动其它字段和子表；权限用 jsc:consignee:update
export const updateConsigneeStatus = (data: { id: number; status: number }) => {
  return request.put({ url: '/jsc/consignee/update-status', data })
}

// 删除收货人抬头（被引用不能删）
export const deleteConsignee = (id: number) => {
  return request.delete({ url: '/jsc/consignee/delete', params: { id } })
}
