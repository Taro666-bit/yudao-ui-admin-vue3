import request from '@/config/axios'
import type { JscCloseSnapshotVO } from '@/api/jsc/purchase/order'

/** 货进度页签（第 3 步任务书 §3.4；tab 不传 = all） */
export type JscCargoProgressTab =
  | 'all' // 全部（未关闭的行）
  | 'waitShip' // 待出货
  | 'waitLoad' // 待装柜
  | 'NOT_DEPARTED' // 未出运
  | 'IN_TRANSIT' // 在途
  | 'ARRIVED' // 已到港
  | 'COMPLETED' // 已完成
  | 'closed' // 已关闭

/** 阶段（和页签同一套取值；closed 优先） */
export type JscCargoStage =
  | 'WAIT_SHIP'
  | 'WAIT_LOAD'
  | 'NOT_DEPARTED'
  | 'IN_TRANSIT'
  | 'ARRIVED'
  | 'COMPLETED'
  | 'CLOSED'

/** 船讯（航程状态） */
export interface JscCargoVesselVO {
  vesselId: number
  voyage?: string // 航次
  vesselStatus: string // 航程状态 NOT_DEPARTED / IN_TRANSIT / ARRIVED / COMPLETED
}

/** 货进度行（任务书 §3.4；不含 price / supplierId / supplierName） */
export interface JscCargoProgressVO {
  id: number // 采购单行 id
  purchaseOrderNo: string
  projectId: number
  projectName?: string
  shopId?: number | null
  shopName?: string
  /** 目的国家（取采购单单头；v1.33 替代海外仓） */
  countryCode?: string | null
  /** v1.33 起不再使用：只有存量老单还带仓，新单为空 */
  warehouseId?: number | null
  warehouseName?: string | null
  productId: number
  productSku?: string
  productName?: string
  qty: number
  shippedQty: number
  waitQty: number
  waitLoadQty: number
  bulkQty: number
  closed: boolean
  rowStatus: string
  stage: JscCargoStage
  closeSnapshot?: JscCloseSnapshotVO | null
  closeReason?: string | null // 关闭原因（v1.34 新增，选填）
  containerNo?: string | null // 首个柜号
  containerCount?: number // 柜数
  vessels: JscCargoVesselVO[]
}

// 货进度分页（只读；后端不含价格、供应商）
export const getCargoProgressPage = (
  params: PageParam & {
    tab?: JscCargoProgressTab
    projectId?: number
    shopId?: number
    keyword?: string // SKU / 品名模糊
    countryCode?: string // 目的国家（v1.33）
    vesselStatus?: string
  }
) => {
  return request.get<PageResult<JscCargoProgressVO[]>>({ url: '/jsc/cargo-progress/page', params })
}

// 装柜明细（本步后端留桩，恒为空数组）
export const getCargoLoadDetail = (itemId: number): Promise<unknown[]> => {
  return request.get({ url: '/jsc/cargo-progress/get-load-detail', params: { itemId } })
}
