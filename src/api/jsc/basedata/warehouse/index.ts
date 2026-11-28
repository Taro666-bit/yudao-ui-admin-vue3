import request from '@/config/axios'
import type { JscImportResultVO } from '@/api/jsc/common/import'

/** 海外仓档案（04 表 4 jsc_warehouse） */
export interface JscWarehouseVO {
  id?: number
  name: string
  countryCode?: string // 字典 jsc_country
  type?: string // JscWarehouseTypeEnum：SELF 自营海外仓 / PLATFORM 平台仓
  status?: number // CommonStatusEnum
  remark?: string
  createTime?: Date
}

// 查询海外仓分页：默认按名称
export const getWarehousePage = (params: PageParam & Record<string, any>) => {
  return request.get<PageResult<JscWarehouseVO[]>>({ url: '/jsc/warehouse/page', params })
}

// 查询海外仓详情
export const getWarehouse = (id: number): Promise<JscWarehouseVO> => {
  return request.get({ url: '/jsc/warehouse/get', params: { id } })
}

// 查询海外仓精简列表（下拉用）
export const getSimpleWarehouseList = (params?: Record<string, any>): Promise<JscWarehouseVO[]> => {
  return request.get({ url: '/jsc/warehouse/list-simple', params })
}

// 新增海外仓
export const createWarehouse = (data: JscWarehouseVO): Promise<number> => {
  return request.post({ url: '/jsc/warehouse/create', data })
}

// 修改海外仓
export const updateWarehouse = (data: JscWarehouseVO) => {
  return request.put({ url: '/jsc/warehouse/update', data })
}

// 删除海外仓
export const deleteWarehouse = (id: number) => {
  return request.delete({ url: '/jsc/warehouse/delete', params: { id } })
}

// 下载海外仓导入模板
export const getWarehouseImportTemplate = () => {
  return request.download({ url: '/jsc/warehouse/import-template' })
}

// 导入海外仓
export const importWarehouse = (data: FormData): Promise<JscImportResultVO> => {
  return request.upload({ url: '/jsc/warehouse/import', data })
}
