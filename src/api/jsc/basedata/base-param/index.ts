import request from '@/config/axios'

/** 基础参数（2026-12-03 v1.6：汇率 / 利润参数 / 柜型容量 / 清关资料模板，数据存 infra_config，键名不变） */

// ---------- 2.1 汇率（1 外币 = ? 人民币） ----------

/** 一行一个币种；行来源是字典 jsc_currency 全部值，含 CNY（CNY 固定 1、不可编辑） */
export interface JscExchangeRateVO {
  currency: string // 字典 jsc_currency 的值，如 USD
  currencyName: string // 字典 label，如 美元
  rate?: number | null // 汇率，没配过为 null
  updateTime?: Date | null
  updater?: string | null
}

// 查询汇率列表（全量，无分页）
export const getExchangeRateList = (): Promise<JscExchangeRateVO[]> => {
  return request.get({ url: '/jsc/base-param/exchange-rate/list' })
}

// 保存一个币种的汇率（rate > 0，≤ 6 位小数；不允许 CNY）
export const updateExchangeRate = (data: { currency: string; rate: number }) => {
  return request.put({ url: '/jsc/base-param/exchange-rate', data })
}

// ---------- 2.2 利润参数（项目 × 国家 × 平台） ----------

/** 站点 = 项目涉及国家 × 平台字典的笛卡尔积；configured=false 表示这个站点还没配参数 */
export interface JscProfitSiteVO {
  countryCode: string
  countryName: string
  platformCode: string
  platformName: string
  configured: boolean
  currency?: string | null
}

/** 一个站点的参数；configured=false 时后端只回前 5 个字段，其余 undefined */
export interface JscProfitParamVO {
  countryCode: string
  countryName: string
  platformCode: string
  platformName: string
  configured: boolean
  currency?: string
  shipBase?: number // 海运基数（元/m³，键 jsc.profit.ship_base.{国家}）
  shipFee?: number // 发货费用（站点币/件）
  adRate?: number // 广告费 %
  lossRate?: number // 货损 %
  commissionRate?: number // 平台佣金 %
  creatorRate?: number // 达人广告佣金 %
  taxRate?: number // 税 %
  sfpRate?: number // SFP 服务费 %
  sfpCap?: number // SFP 服务费上限（站点币）
  perItemFee?: number // 每件扣费（站点币/件）
  updateTime?: Date | null
  updater?: string | null
}

// 查询项目的站点列表（国家 × 平台，含配置状态）
export const getProfitSites = (projectId: number): Promise<JscProfitSiteVO[]> => {
  return request.get({ url: '/jsc/base-param/profit-param/sites', params: { projectId } })
}

// 查询一个站点的利润参数（没配的回 configured=false，不报错）
export const getProfitParam = (params: {
  projectId: number
  countryCode: string
  platformCode: string
}): Promise<JscProfitParamVO> => {
  return request.get({ url: '/jsc/base-param/profit-param/get', params })
}

/** 保存一个站点的利润参数；比例类 ≤ 100、全部 ≥ 0、空着不传 */
export interface JscProfitParamSaveVO {
  projectId: number
  countryCode: string
  platformCode: string
  currency: string
  shipBase: number
  shipFee?: number
  adRate?: number
  lossRate?: number
  commissionRate?: number
  creatorRate?: number
  taxRate?: number
  sfpRate?: number
  sfpCap?: number
  perItemFee?: number
}

// 保存站点的利润参数
export const updateProfitParam = (data: JscProfitParamSaveVO) => {
  return request.put({ url: '/jsc/base-param/profit-param', data })
}

// ---------- 2.3 柜型容量（固定 4 行） ----------

export type JscContainerSpecCode = '20GP' | '40GP' | '40HQ' | '45HQ'

export interface JscContainerSpecVO {
  code: JscContainerSpecCode
  name: string // 如 20 尺
  volume?: number // 总容量（m³）
  weight?: number // 重量上限（kg）
  tare?: number // 箱皮重（kg）
  updateTime?: Date | null
  updater?: string | null
}

// 查询柜型容量（固定 4 行）
export const getContainerSpecList = (): Promise<JscContainerSpecVO[]> => {
  return request.get({ url: '/jsc/base-param/container-spec/list' })
}

// 保存柜型容量（4 个元素，每项 code + volume + weight + tare 必填 > 0）
export const updateContainerSpec = (data: JscContainerSpecVO[]) => {
  return request.put({ url: '/jsc/base-param/container-spec', data })
}

// ---------- 2.4 清关资料模板（按国家） ----------

export interface JscClearanceTemplateItemVO {
  name: string // 资料名称，如 目的国发票（外币）
  remark?: string // 备注，如 CR、VAT 号、Import Number
}

/** 一国一份；行来源字典 jsc_country 全部值，没配的 items = [] */
export interface JscClearanceTemplateVO {
  countryCode: string
  countryName: string
  items: JscClearanceTemplateItemVO[]
}

// 查询清关资料模板（全量国家）
export const getClearanceTemplateList = (): Promise<JscClearanceTemplateVO[]> => {
  return request.get({ url: '/jsc/base-param/clearance-template/list' })
}

// 保存一个国家的清关资料模板
export const updateClearanceTemplate = (data: {
  countryCode: string
  items: JscClearanceTemplateItemVO[]
}) => {
  return request.put({ url: '/jsc/base-param/clearance-template', data })
}

// ---------- 退税风险地区（市级名单，全量覆盖保存） ----------

/** 一行一个市；cityCode = 芋道区划码（字符串），和供应商档案的 cityId 比对 */
export interface TaxRefundRegionVO {
  cityCode: string
  provinceName: string
  cityName: string
  addTime?: string | null
}

// 查询退税风险地区名单（全量，无分页）
export const getTaxRefundRegionList = (): Promise<TaxRefundRegionVO[]> => {
  return request.get({ url: '/jsc/base-param/tax-refund-region/list' })
}

// 保存退税风险地区名单（全量覆盖：传什么名单就整份变成什么，传 [] = 清空）
export const saveTaxRefundRegion = (data: { cityCodeList: string[] }) => {
  return request.put({ url: '/jsc/base-param/tax-refund-region', data })
}
