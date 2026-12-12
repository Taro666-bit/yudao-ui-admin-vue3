import request from '@/config/axios'

/** 结算方式（v1.32 起在采购单单头，整张单一个值；行上的 settleMethod 是遗留列，前端不再读写） */
export enum JscSettleMethodEnum {
  NORMAL = 'NORMAL', // 正报
  BUYOUT = 'BUYOUT' // 买单
}

/** 来源（04 表 19 source_type） */
export enum JscPurchaseOrderSourceTypeEnum {
  MANUAL = 'MANUAL', // 手工新建
  REPLENISH = 'REPLENISH' // 补货申请转来
}

/** 关闭快照（未关闭的行后端返回 null；悬停文案按实际作废未发数 qty − shippedQty 算，v1.34） */
export interface JscCloseSnapshotVO {
  qty: number
  shippedQtyBefore: number
  loadedQty: number
  bulkQty: number
  pendingQtyBefore: number
}

/** 采购单行（04 表 20 jsc_purchase_order_item） */
export interface JscPurchaseOrderItemVO {
  id?: number
  productId: number
  productSku?: string
  productName?: string
  unitVolume?: number | null // 单件体积（立方米），带出商品
  grossWeight?: number | null // 单件毛重（千克），带出商品
  qty: number // 采购数
  shippedQty?: number // 已出数（只读）
  bulkQty?: number // 已走直发数（只读）
  loadedQty?: number // 已装柜数（只读）
  waitQty?: number // 待出数 = 采购数 − 已出数（已关闭的行仍返回这个数，前端显示“已关闭”、不显示数字）
  waitLoadQty?: number // 待装柜数
  price?: number | null // 不含税单价
  demandMonth?: string // 需求时间 yyyy-MM
  readyDate?: string | null // 货好日期（本页只显示）
  closed?: boolean
  rowStatus?: string // WAIT_SHIP / SHIPPED / FINISHED / CLOSED（后端按实时数量算）
  closeSnapshot?: JscCloseSnapshotVO | null
  closeReason?: string | null // 关闭原因（v1.34 新增，选填）
  volume?: number | null // 采购数 × 单件体积
  weight?: number | null // 采购数 × 单件毛重（商品缺重量时为空）
  remark?: string
}

/** 采购单（04 表 19 jsc_purchase_order）。字段照第 2 步任务书 §3.3 */
export interface JscPurchaseOrderVO {
  id?: number
  no: string // 采购单号 PO-日期-流水
  supplierId?: number | null
  supplierName?: string
  supplierTaxRefundRisk?: boolean
  projectId: number
  projectName?: string
  shopId?: number | null
  shopName?: string
  /** 目的国家（字典 jsc_country；v1.33 起替代目的海外仓；已装柜后不能改） */
  countryCode: string
  /** v1.33 起不再使用：只有存量老单还带仓，新单为空 */
  warehouseId?: number | null
  warehouseName?: string | null
  sourceType: string // JscPurchaseOrderSourceTypeEnum
  replenishId?: number | null
  taxPercent?: number | null
  paymentDays?: number | null
  /** 结算方式（v1.32 起在单头）：NORMAL 正报 / BUYOUT 买单；草稿可空，提交前必填 */
  settleMethod?: string | null
  depositBalance?: number | null
  status: string // DRAFT 草稿 / IN_PROGRESS 进行中 / FINISHED 已完结 / CLOSED 已关闭（v1.34）
  submitTime?: Date | null
  remark?: string
  skuCount?: number
  qtyTotal?: number
  shippedQtyTotal?: number
  itemCount?: number
  finishedItemCount?: number
  closedItemCount?: number // 已关闭的行数（v1.34 新增）
  creatorName?: string
  createTime?: Date
  items?: JscPurchaseOrderItemVO[] // 详情返回；分页不带
}

/** 页签取值（v1.34 新增 closed） */
export type JscPurchaseOrderTab = 'draft' | 'inProgress' | 'finished' | 'closed'

/** 采购单分页（列表不带 items）：tab 不传 = 全部；都按创建时间从晚到早 */
export const getPurchaseOrderPage = (params: PageParam & Record<string, any>) => {
  return request.get<PageResult<JscPurchaseOrderVO[]>>({ url: '/jsc/purchase-order/page', params })
}

// 采购单详情（含 items）
export const getPurchaseOrder = (id: number): Promise<JscPurchaseOrderVO> => {
  return request.get({ url: '/jsc/purchase-order/get', params: { id } })
}

// 手工新建（保存即进行中；校验同 submit：单头有供应商、每行商品有 HS 编码，由后端报错）
export const createPurchaseOrder = (data: {
  supplierId: number
  projectId: number
  shopId?: number
  countryCode: string // 目的国家（必填，且必须在项目的涉及国家里）
  taxPercent?: number
  paymentDays?: number
  settleMethod?: string | null
  remark?: string
  items: {
    productId: number
    qty: number
    price: number
    demandMonth: string
    remark?: string
  }[]
}): Promise<number> => {
  return request.post({ url: '/jsc/purchase-order/create', data })
}

// 编辑（items 整体替换：带 id 的是改、不带的是加、没出现的是删）
export const updatePurchaseOrder = (data: {
  id: number
  supplierId?: number | null
  projectId: number
  shopId?: number | null
  countryCode: string // 已有装柜记录时后端拦「不能改目的国家」
  taxPercent?: number | null
  paymentDays?: number | null
  settleMethod?: string | null
  remark?: string
  items: {
    id?: number
    productId: number
    qty: number
    price?: number | null
    demandMonth?: string | null
    remark?: string
  }[]
}) => {
  return request.put({ url: '/jsc/purchase-order/update', data })
}

// 草稿提交（两项校验由后端报错）
export const submitPurchaseOrder = (id: number) => {
  return request.put({ url: '/jsc/purchase-order/submit', data: { id } })
}

// 删除（仅草稿，或所有行已出数 = 0；不满足由后端拦）
export const deletePurchaseOrder = (id: number) => {
  return request.delete({ url: '/jsc/purchase-order/delete', params: { id } })
}

// 导出当前筛选结果的全部（不带 pageNo / pageSize）
export const exportPurchaseOrder = (params: Record<string, any>) => {
  return request.download({ url: '/jsc/purchase-order/export', params })
}

/** 退税风险检查结果 */
export interface JscTaxRefundRiskVO {
  supplierId: number
  taxRefundRisk: boolean
  cityId?: number | null
  cityName?: string | null
}

// 检查供应商所在地区是否在退税风险名单（表单打开 / 换供应商时调，只提醒不拦截）
export const checkTaxRefundRisk = (supplierId: number): Promise<JscTaxRefundRiskVO> => {
  return request.get({ url: '/jsc/purchase-order/check-tax-refund-risk', params: { supplierId } })
}
