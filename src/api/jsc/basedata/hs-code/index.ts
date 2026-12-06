import request from '@/config/axios'
import type { JscImportResultVO } from '@/api/jsc/common/import'

/** HS 编码档案（04 表 13 jsc_hs_code；v1.13 起在【基础数据】→「HS 编码」独立页面维护）
 *  接口仍挂在后端 JscProductController 下，路径 /jsc/product/hs-code/*（与后端逐条比对过，2026-11-29）
 */
export interface JscHsCodeVO {
  id?: number
  code: string // HS 编码
  name: string // 品名
  declElements?: string // 申报要素
  legalUnit?: string // 法定计量单位
  supervisionConditions?: string // 监管条件（如 B、AB）
  inspectionCategories?: string // 检验检疫类别（如 N、P/Q）
  /** 选这个编码时“是否商检”的建议值：监管条件 B、检验检疫类别 N / Q / S 任一 → true。由后端按档案值算好返回 */
  suggestNeedInspection?: boolean
  remark?: string
}

// 查询 HS 编码分页（下拉搜索用，keyword 匹配编码 / 品名）
export const getHsCodePage = (params: PageParam & Record<string, any>) => {
  return request.get<PageResult<JscHsCodeVO[]>>({ url: '/jsc/product/hs-code/page', params })
}

// 查询 HS 编码详情
export const getHsCode = (id: number): Promise<JscHsCodeVO> => {
  return request.get({ url: '/jsc/product/hs-code/get', params: { id } })
}

// 新增 HS 编码（v1.13 起前端不再调用：商品弹窗勾“同时加入 HS 档案”已砍掉，新码一律走导入）
export const createHsCode = (data: JscHsCodeVO): Promise<number> => {
  return request.post({ url: '/jsc/product/hs-code/create', data })
}

// 下载 HS 编码导入模板
export const getHsCodeImportTemplate = () => {
  return request.download({ url: '/jsc/product/hs-code/import-template' })
}

// 导入 HS 编码
export const importHsCode = (data: FormData): Promise<JscImportResultVO> => {
  return request.upload({ url: '/jsc/product/hs-code/import', data })
}

// 档案页分页（v1.13，权限 jsc:hs-code:query；商品弹窗下拉仍走 getHsCodePage）
export const getHsCodeArchivePage = (params: PageParam & Record<string, any>) => {
  return request.get<PageResult<JscHsCodeVO[]>>({ url: '/jsc/product/hs-code/page-archive', params })
}

// 删除 HS 编码（有商品引用时后端拒绝）
export const deleteHsCode = (id: number) => {
  return request.delete({ url: '/jsc/product/hs-code/delete', params: { id } })
}

// 只改备注（v1.13：档案 6 列只导不编，页面上只有备注能改）
export const updateHsCodeRemark = (data: { id: number; remark?: string }) => {
  return request.put({ url: '/jsc/product/hs-code/update-remark', data })
}
