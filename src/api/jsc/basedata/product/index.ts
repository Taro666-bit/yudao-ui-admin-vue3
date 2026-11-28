import request from '@/config/axios'
import type { JscImportResultVO } from '@/api/jsc/common/import'

/** 商品认证要求（04 表 15 jsc_product_cert；同一商品同一国家不能重复录） */
export interface JscProductCertVO {
  id?: number
  countryCode: string // 国家/地区，字典 jsc_country
  certName: string // 认证名称，如沙特 SABER、墨西哥 NOM
}

/** 商品档案 = 正式商品 = 选品池（04 表 14 jsc_product） */
export interface JscProductVO {
  id?: number
  sku: string // SKU 编码（系统算；老商品导入原编码不改）
  name: string // 品名
  categoryId?: number // 叶子分类
  categoryName?: string // 列表显示用，后端带出
  length?: number // 长（厘米，一个销售单位的包装尺寸）
  width?: number
  height?: number
  unitVolume?: number // 单件体积（立方米）= 长×宽×高÷1,000,000，后端算
  netWeight?: number | null // 单件净重（千克）
  grossWeight?: number | null // 单件毛重（千克）
  packQty?: number // 每箱装数（默认 1）
  supplierId?: number | null // 默认供应商（可选）
  supplierName?: string // 列表显示用，后端带出
  hsCode?: string | null // 选自 HS 编码档案
  declElements?: string // 申报要素（带出，可改）
  legalUnit?: string // 法定计量单位（带出，可改）
  supervisionConditions?: string // 监管条件（带出，不可改）
  inspectionCategories?: string // 检验检疫类别（带出，不可改）
  needInspection?: boolean | null // 是否商检；HS 为空时 null = 页面显示“待确认”
  englishName?: string // 英文品名
  convertFactor?: number | null // 换算系数（可选；填了必须 > 0，第 16 批 #3）
  selectionId?: number | null // 来源选品记录；导入的老商品为空
  sourceType?: string // SELECTION 选品通过 / IMPORT 导入
  certs?: JscProductCertVO[] // 认证要求子表（详情返回）
  /** 报关字段已填几项 / 共几项（数字卡、列表列用；共几项由后端定，前端不数） */
  customsFieldFilled?: number
  customsFieldTotal?: number
  /** 报关字段是否齐全（筛选用） */
  customsFieldComplete?: boolean
  /** 缺 HS 编码 / 是否商检 → 行标黄“报关字段不全”；数字卡“报关字段没补齐 N 个”只数这一种。由后端判定 */
  customsFieldMissing?: boolean
  updateTime?: Date
}

/**
 * 只改报关字段（采购、物流用，权限 jsc:product:update-customs-field）的入参。
 * 约定（第 16 批 #5，后端 Javadoc 同）：整组回传、没改的传原值；null = 不动。
 * - hsCode 传空串 = 清空：清 HS、监管条件、检验检疫类别，是否商检回“待确认”，申报要素和法定计量单位保留
 * - englishName 传空串 = 清空
 * - 换算系数、净重、毛重、每箱装数不在这个接口里清（传 null = 不动；要清走普通 /update）
 */
export interface JscProductCustomsFieldReqVO {
  id: number
  hsCode?: string | null // 传空串 = 清空整组（见上）；null = 不动
  declElements?: string | null
  legalUnit?: string | null
  needInspection?: boolean | null // null = 按监管条件算
  englishName?: string | null
  convertFactor?: number | null
}

// 查询商品分页：默认按更新时间倒序
export const getProductPage = (params: PageParam & Record<string, any>) => {
  return request.get<PageResult<JscProductVO[]>>({ url: '/jsc/product/page', params })
}

// 查询商品详情（含认证要求子表）
export const getProduct = (id: number): Promise<JscProductVO> => {
  return request.get({ url: '/jsc/product/get', params: { id } })
}

// 查询商品精简列表（下拉用；params 可带 keyword，透传给后端）
export const getSimpleProductList = (params?: Record<string, any>): Promise<JscProductVO[]> => {
  return request.get({ url: '/jsc/product/list-simple', params })
}

// 编辑商品（运营改全部字段；本期不新建）
export const updateProduct = (data: JscProductVO) => {
  return request.put({ url: '/jsc/product/update', data })
}

// 只改商品的报关字段（HS 编码到换算系数）
export const updateProductCustomsField = (data: JscProductCustomsFieldReqVO) => {
  return request.put({ url: '/jsc/product/update-customs-field', data })
}

// 导出商品（当前筛选结果）
export const exportProduct = (params: PageParam & Record<string, any>) => {
  return request.download({ url: '/jsc/product/export', params })
}

// 下载商品导入模板
export const getProductImportTemplate = () => {
  return request.download({ url: '/jsc/product/import-template' })
}

// 导入商品（老商品，SKU 沿用原编码）
export const importProduct = (data: FormData): Promise<JscImportResultVO> => {
  return request.upload({ url: '/jsc/product/import', data })
}
