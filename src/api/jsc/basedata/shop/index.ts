import request from '@/config/axios'
import type { JscImportResultVO } from '@/api/jsc/common/import'

/** 店铺档案（04 表 3 jsc_shop） */
export interface JscShopVO {
  id?: number
  name: string
  projectId?: number
  projectName?: string // 列表显示用，后端带出
  countryCode?: string // 字典 jsc_country
  platformCode?: string // 字典 jsc_platform
  operatorUserId?: number // 绑定的运营员工（只作默认负责人提示，不作权限依据）
  operatorUserName?: string // 列表显示用，后端带出
  warehouseId?: number // 绑定的海外仓
  warehouseName?: string // 列表显示用，后端带出
  status?: number // CommonStatusEnum
  remark?: string
  /** 行标黄的提示：未绑海外仓（理论上保存不了，留作数据兜底）；空 = 不标黄。由后端判定 */
  warnTip?: string
  createTime?: Date
}

// 查询店铺分页：默认按项目、平台分组顺序
export const getShopPage = (params: PageParam & Record<string, any>) => {
  return request.get<PageResult<JscShopVO[]>>({ url: '/jsc/shop/page', params })
}

// 查询店铺详情
export const getShop = (id: number): Promise<JscShopVO> => {
  return request.get({ url: '/jsc/shop/get', params: { id } })
}

// 查询店铺精简列表（下拉用；params 可带 projectId 等，透传给后端）
export const getSimpleShopList = (params?: Record<string, any>): Promise<JscShopVO[]> => {
  return request.get({ url: '/jsc/shop/list-simple', params })
}

// 新增店铺
export const createShop = (data: JscShopVO): Promise<number> => {
  return request.post({ url: '/jsc/shop/create', data })
}

// 修改店铺
export const updateShop = (data: JscShopVO) => {
  return request.put({ url: '/jsc/shop/update', data })
}

// 删除店铺
export const deleteShop = (id: number) => {
  return request.delete({ url: '/jsc/shop/delete', params: { id } })
}

// 下载店铺导入模板
export const getShopImportTemplate = () => {
  return request.download({ url: '/jsc/shop/import-template' })
}

// 导入店铺
export const importShop = (data: FormData): Promise<JscImportResultVO> => {
  return request.upload({ url: '/jsc/shop/import', data })
}
