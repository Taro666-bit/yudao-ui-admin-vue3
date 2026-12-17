import request from '@/config/axios'
import type { JscImportResultVO } from '@/api/jsc/common/import'

/** 商品认证要求（04 表 15 jsc_product_cert；同一商品同一国家不能重复录） */
export interface JscProductCertVO {
  id?: number
  countryCode: string // 国家/地区，字典 jsc_country
  certName: string // 认证名称，如沙特 SABER、墨西哥 NOM
}

/**
 * 商品供货关系（04 表 15a jsc_product_supplier，2026-12-03 v1.1）：一个 SKU 多家供应商。
 * 默认供应商 = isDefault 的那一家（一个商品最多一条，后端保证）；全没标时 supplierId 为空。
 * 子表整体替换：前端把整张子表传上来，后端删旧插新。
 */
export interface JscProductSupplierVO {
  id?: number
  supplierId: number // 供应商
  supplierName?: string // 显示用，后端带出
  refPrice?: number | null // 参考不含税单价（采购线下询价记的；下单时带出来给采购看，不校验不锁定）
  taxPercent?: number | null // 这家供这个品的税点；空了下单时用供应商档案的
  paymentDays?: number | null // 这家供这个品的账期；空了下单时用供应商档案的
  isDefault: boolean // 是否默认
  lastPurchaseTime?: string | null // 最近一次下采购单的时间（采购单保存成功时回写，只读）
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
  /** 有无外包装（2026-12-03 v1.1）：null 视为有；有外箱尺寸时装柜按「箱数 × 外箱体积」算 */
  hasOuterPack?: boolean | null
  /** 外箱长（厘米） */
  boxLength?: number | null
  /** 外箱宽（厘米） */
  boxWidth?: number | null
  /** 外箱高（厘米） */
  boxHeight?: number | null
  /** 外箱毛重（千克）；填了装柜按「箱数 × 外箱毛重」算重量 */
  boxGrossWeight?: number | null
  /** 外箱尺寸是否齐全（后端判：hasOuterPack ≠ false 且长宽高都 > 0；装柜估算提示用） */
  boxSizeComplete?: boolean
  supplierId?: number | null // 默认供应商 = 供货子表 suppliers 里 isDefault 的那一家（派生列，2026-12-03 v1.1）
  supplierName?: string // 列表显示用，后端带出
  hsCode?: string | null // 选自 HS 编码档案
  declElements?: string // 申报要素（带出，可改）
  legalUnit?: string // 法定计量单位（带出，可改）
  supervisionConditions?: string // 监管条件（带出，不可改）
  inspectionCategories?: string // 检验检疫类别（带出，不可改）
  needInspection?: boolean | null // 是否商检；HS 为空时 null = 页面显示“待确认”
  englishName?: string // 英文品名
  imageUrl?: string | null // 商品主图（v1.37；选品转商品时从选品记录带过来，也可在商品表单手动上传）
  convertFactor?: number | null // 换算系数（可选；填了必须 > 0，第 16 批 #3）
  selectionId?: number | null // 来源选品记录；导入的老商品为空
  // v1.27：采购转为商品的预录商品 = 2（主管确认后 → 1 启用；退回 → 0 停用）；后端列表原样返回
  sourceType?: string // SELECTION 选品通过 / IMPORT 导入 / MANUAL 手工新建
  certs?: JscProductCertVO[] // 认证要求子表（详情返回）
  suppliers?: JscProductSupplierVO[] // 供货供应商子表（详情、list-simple 都返回；2026-12-03 v1.1）
  /** 报关字段已填几项 / 共几项（数字卡、列表列用；共几项由后端定，前端不数） */
  customsFieldFilled?: number
  customsFieldTotal?: number
  /** 报关字段是否齐全（筛选用） */
  customsFieldComplete?: boolean
  /** 缺 HS 编码 / 是否商检 → 行标黄“报关字段不全”；数字卡“报关字段没补齐 N 个”只数这一种。由后端判定 */
  customsFieldMissing?: boolean
  /** 资料完整度（2026-12-03 v1.1）：下采购单前必填的 6 项齐了才是 true；false 的商品下采购单会被拦。由后端判定 */
  dataComplete?: boolean
  /** 资料完整度缺的项的中文名，齐了为空列表（悬停显示） */
  dataMissingItems?: string[]
  /** 商品状态（列表返回）：1 启用 / 0 停用；停用后不能再下采购单 */
  status?: number // 1 启用 / 0 停用 / 2 预录（v1.27）
  /** v1.27：当前登录人能不能编辑这条预录商品的全部字段（预录 + 是本人转的）；后端算好，前端只认这个标志 */
  draftEditableByMe?: boolean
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

// 新建商品（2026-12-03 v1.1：运营主管、采购、总经理、超管可以直接建；SKU 系统生成，来源 MANUAL）
export const createProduct = (data: Partial<JscProductVO>) => {
  return request.post<number>({ url: '/jsc/product/create', data })
}

// 编辑商品（运营改全部字段）
export const updateProduct = (data: JscProductVO) => {
  return request.put({ url: '/jsc/product/update', data })
}

// 停用商品（不能再下采购单，历史单据不受影响）；list-simple 已过滤只返回启用的
export const disableProduct = (id: number) => {
  return request.put({ url: '/jsc/product/disable', params: { id } })
}

// 启用商品（恢复下单资格）
export const enableProduct = (id: number) => {
  return request.put({ url: '/jsc/product/enable', params: { id } })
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
