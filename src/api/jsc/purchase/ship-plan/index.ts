import request from '@/config/axios'
import type { JscCloseSnapshotVO } from '@/api/jsc/purchase/order'

/** 出货计划页签（第 3 步任务书 §3.2；tab 不传 = ready；"diff 差量退回"页签 2026-12-03 v1.2 去掉） */
export type JscShipPlanTab =
  | 'ready' // 货好待出
  | 'noReady' // 待填货好
  | 'shipped' // 已出货
  | 'finished' // 已出完
  | 'closed' // 已关闭
  | 'bulk' // 直发单（前端页签名；v1.32 前叫“散货单”；走 bulk-order/page，不走 ship-plan/page）

/** 出货计划行 = 采购单行（任务书 §3.2 JscShipPlanItemRespVO；不含税点、账期、定金余额） */
export interface JscShipPlanItemVO {
  id: number // 采购单行 id
  no: string // 采购单号
  purchaseOrderId: number
  poStatus: string // DRAFT / IN_PROGRESS / FINISHED / CLOSED（v1.34）
  supplierId?: number | null
  supplierName?: string
  projectId: number
  projectName?: string
  shopId?: number | null
  shopName?: string
  /** 目的国家（取采购单单头；v1.33 替代目的海外仓） */
  countryCode: string
  /** v1.33 起不再使用：只有存量老单还带仓，新单为空 */
  warehouseId?: number | null
  warehouseName?: string | null
  productId: number
  productSku?: string
  productName?: string
  settleMethod?: string | null // 结算方式（取采购单单头，v1.32）
  qty: number // 采购数
  shippedQty: number // 已出数
  bulkQty: number // 已走直发数
  loadedQty: number // 已装柜数
  waitQty: number // 待出数
  waitLoadQty: number // 待装柜数
  price?: number | null // 不含税单价
  demandMonth?: string | null
  readyDate?: string | null // yyyy-MM-dd
  closed: boolean
  rowStatus: string // WAIT_SHIP / SHIPPED / FINISHED / CLOSED
  closeSnapshot?: JscCloseSnapshotVO | null
  closeReason?: string | null // 关闭原因（v1.34 新增，选填）
  closeTime?: Date | string | null // 关闭时间
  createTime?: Date
}

/** 出货计划的数字卡（差量退回数字卡 2026-12-03 v1.2 去掉） */
export interface JscShipPlanCountVO {
  readyCount: number
}

/** 出货入参（任务书 §3.2.1） */
export interface JscShipReqVO {
  items: { itemId: number; qty: number; price?: number; readyDate?: string }[]
  isBulk?: boolean
  /** 直发单字段；除备注外都可留空后补。运输方式 v1.32 加（AIR 空运 / SEA_LCL 海运拼箱 / LAND 陆运，可空） */
  bulkInfo?: {
    forwarderId?: number | null
    amount?: number | null
    transportMethod?: string | null
    eta?: string | null
    remark?: string | null
  }
}

/** 出货缺项类型（直发结算单草稿的缺项；v1.32 前叫“散货结算单”） */
export type JscMissingFieldType = 'INVOICE_TITLE' | 'CN_NAME'

/** 出货响应（任务书 §3.2.2） */
export interface JscShipRespVO {
  bulkOrderId: number | null
  bulkOrderNo: string | null
  missingFields: {
    type: JscMissingFieldType
    supplierId: number
    supplierName?: string
    sku?: string | null
  }[]
}

/** 关闭预检结果（前端只显示 message） */
export interface JscClosePreCheckVO {
  ok: boolean
  message: string
}

// 出货计划分页（tab 不传 = ready）
export const getShipPlanPage = (
  params: PageParam & {
    tab?: JscShipPlanTab
    no?: string
    supplierId?: number
    projectId?: number
    productId?: number
    countryCode?: string // 目的国家（v1.33）
    readyDateBegin?: string
    readyDateEnd?: string
  }
) => {
  return request.get<PageResult<JscShipPlanItemVO[]>>({ url: '/jsc/ship-plan/page', params })
}

// 数字卡：货好待出 N 行
export const getShipPlanCount = (): Promise<JscShipPlanCountVO> => {
  return request.get({ url: '/jsc/ship-plan/count' })
}

// 填货好日期（行内直接改）
export const updateShipPlanReadyDate = (data: { itemId: number; readyDate: string }) => {
  return request.put({ url: '/jsc/ship-plan/ready-date', data })
}

// 出货（isBulk = true 走货代直发；服务端再判 ship-bulk 权限）
export const shipPlan = (data: JscShipReqVO): Promise<JscShipRespVO> => {
  return request.put({ url: '/jsc/ship-plan/ship', data })
}

// 关闭预检：拿确认框文案
export const getClosePreCheck = (itemId: number): Promise<JscClosePreCheckVO> => {
  return request.get({ url: '/jsc/ship-plan/close-pre-check', params: { itemId } })
}

// 关闭行（reason 选填，v1.34）
export const closeShipPlanRow = (data: { itemId: number; reason?: string } | number) => {
  const payload = typeof data === 'number' ? { itemId: data } : data
  return request.put({ url: '/jsc/ship-plan/close', data: payload })
}

// 撤销关闭（原因必填）
export const reopenShipPlanRow = (data: { itemId: number; reason: string }) => {
  return request.put({ url: '/jsc/ship-plan/reopen', data })
}

// 物流改行（第 4 步装柜弹窗里才有按钮；本步只导出函数，页面不调用）
export const adjustShipPlanRow = (data: { itemId: number; newShippedQty: number; readyDate?: string }) => {
  return request.put({ url: '/jsc/ship-plan/adjust-row', data })
}
