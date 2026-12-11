import request from '@/config/axios'
import type { JscContainerType } from '@/api/jsc/shipping/vessel'

/** 柜子入参（§3.3.1；vesselId create 必填、update 不传） */
export interface JscContainerFormVO {
  id?: number
  vesselId?: number
  version?: number
  blNo?: string | null
  containerNo?: string | null
  containerType: JscContainerType
  /** 海外仓（v1.33 起非必填：货到目的国才知道放哪个仓；选了就校验存在） */
  warehouseId?: number | null
  dispatchTime?: string | null
  dispatchPlace?: string | null
  driverPhone?: string | null
  driverPlate?: string | null
}

/** 派柜信息入参（§3.3 set-dispatch） */
export interface JscDispatchFormVO {
  containerId: number
  dispatchTime?: string | null
  dispatchPlace?: string | null
  driverPhone?: string | null
  driverPlate?: string | null
  containerNo?: string | null
  vgmWeight?: number | null
}

/** 容量计算（load-calc；纯计算不写库） */
export interface JscLoadCalcVO {
  volumeUsed: number
  volumeLimit: number
  weightUsed: number | null
  weightLimit: number
  volumeOver: boolean
  weightOver: boolean
  volumePercent: number
  weightPercent: number
  /** 毛重为空的行数 */
  missingGrossCount: number
  /** 体积是估算的行数（2026-12-03 v1.1：商品没填外箱尺寸，按单件体积 × 件数估的） */
  estimatedVolumeCount?: number
}

/** 商品包装参数（装柜弹窗按外箱实时算行体积 / 重量用，2026-12-03 v1.1；公式同后端 JscProductService.rowVolume / rowWeight） */
export interface JscPackParams {
  packQty?: number | null
  hasOuterPack?: boolean | null
  boxLength?: number | null
  boxWidth?: number | null
  boxHeight?: number | null
  boxGrossWeight?: number | null
  unitVolume?: number | null
  unitGrossWeight?: number | null
}

/** 装柜明细行（§3.3.4 JscLoadItemRespVO） */
export interface JscLoadItemVO extends JscPackParams {
  id: number
  containerId: number
  poItemId: number
  purchaseOrderNo: string
  projectId?: number | null
  projectName?: string | null
  supplierId: number
  supplierName?: string | null
  paymentDays?: number | null
  settleMethod?: string | null
  productId: number
  productSku?: string | null
  productName?: string | null
  englishName?: string | null
  supplierSort: number
  planQty: number
  actualQty?: number | null
  /** actual − plan（核对差，累计口径；2026-12-06 v1.10 起核对后 plan_qty 不动，此值不再恒 0） */
  diffQty?: number | null
  diffReason?: string | null
  confirmed: boolean
  declareQty?: number | null
  declareSiId?: number | null
  /** 页面“比对结果”用：后端从 load 行 diffQty 取（= actual − plan）；没核对 → null。非 0 红 / 0 绿 / null 黄 */
  lastCheckDiffQty?: number | null
  qty: number
  shippedQty: number
  loadedQty: number
  /** = shippedQty − loadedQty − bulkQty，整行，不是本柜 */
  waitLoadQty: number
  bulkQty: number
  /** 这一行体积是不是估算的（商品没填外箱尺寸） */
  rowVolumeEstimated?: boolean | null
  readyDate?: string | null
  /** 第 5 步给真值：商品 need_inspection=1 且 settle_method=NORMAL */
  needInspection: boolean
  /** 该 供应商 × SKU × 船讯 商检单行的底账数量；没有 → null */
  ledgerQty: number | null
}

/** 柜子详情（§3.3.4；含 loadItems） */
export interface JscContainerDetailVO {
  id: number
  vesselId: number
  blNo?: string | null
  containerNo?: string | null
  containerType: JscContainerType
  /** v1.33 起可空：柜子不再必填海外仓（货到目的国才知道放哪个仓） */
  warehouseId?: number | null
  warehouseName?: string | null
  status: 'WAIT_LOAD' | 'READY'
  frozen: boolean
  blSiStatus: 'NONE' | 'SUBMITTED' | 'NEED_RESUBMIT' | null
  capacityVolume: number
  weightLimit: number
  tareWeight: number
  vgmWeight?: number | null
  vgmEstimated?: number | null
  dispatchTime?: string | null
  dispatchPlace?: string | null
  driverPhone?: string | null
  driverPlate?: string | null
  version: number
  volumeUsed: number | null
  weightUsed: number | null
  volumeOver: boolean
  weightOver: boolean
  supplierCount: number
  skuCount: number
  planQtyTotal: number
  actualQtyTotal?: number | null
  lastDiffQty: number
  loadItems: JscLoadItemVO[]
}

/** 装柜入参（§3.3.2） */
export interface JscSaveLoadReqVO {
  containerId: number
  items: { loadItemId?: number; poItemId: number; planQty: number }[]
  removedLoadItemIds: number[]
  /** 物流改行（§3.5），每条走 adjustRow；adjustRows 先于 items 执行 */
  adjustRows: { poItemId: number; newShippedQty: number; readyDate?: string | null }[]
  force: boolean
}

/** 装柜缺项（只提醒） */
export interface JscMissingFieldVO {
  sku: string
  field: string
}

/** 装柜响应（§3.3.2） */
export interface JscSaveLoadRespVO {
  planQtyChanged: { loadItemId: number; poItemId: number; oldPlanQty: number; newPlanQty: number }[]
  missingFields: JscMissingFieldVO[]
  missingGrossCount: number
  estimatedVolumeCount?: number
}

/** 超容量错误（LOAD_OVER_CAPACITY 的 data） */
export interface JscOverCapacityVO {
  volumeUsed?: number
  volumeLimit?: number
  weightUsed?: number | null
  weightLimit?: number
}

/** 待装柜货物（§3.3.3；v1.33 起按目的国家分组，不分页） */
export interface JscWaitingCargoRowVO extends JscPackParams {
  id: number
  purchaseOrderNo: string
  supplierId: number
  supplierName?: string | null
  paymentDays?: number | null
  settleMethod?: string | null
  projectId?: number | null
  projectName?: string | null
  productId: number
  productSku?: string | null
  productName?: string | null
  waitLoadQty: number
  volumeTotal?: number | null
  weightTotal?: number | null
  /** 这一行体积是不是估算的（商品没填外箱尺寸） */
  volumeEstimated?: boolean | null
  demandMonth?: string | null
  readyDate?: string | null
}

/** 一个国家的分组（v1.33 前按仓分组；warehouseId / warehouseName 是存量老单的仓，新单为空） */
export interface JscWaitingCargoGroupVO {
  /** 目的国家（字典 jsc_country） */
  countryCode: string
  warehouseId?: number | null
  warehouseName?: string | null
  rows: JscWaitingCargoRowVO[]
  volumeTotal?: number | null
  weightTotal?: number | null
}

/** 待装柜货物筛选（v1.33：按目的国家筛，不按仓） */
export interface JscWaitingCargoReqVO {
  countryCode?: string
  projectId?: number
  supplierId?: number
  keyword?: string
}

/** 核对入参（§3.4.1） */
export interface JscCheckReqVO {
  containerId: number
  version: number
  feedbackText?: string | null
  rows: { loadItemId: number; actualQty: number | null; diffReason?: string | null }[]
}

/** 核对响应（§3.4.1） */
export interface JscCheckRespVO {
  batchNo: number
  checkType: 'CHECK' | 'RECHECK'
  rows: { loadItemId: number; planQtyBefore: number; actualQtyAfter: number; diffQty: number }[]
  siNeedResubmit: boolean
}

/** 核对预检（前端据此显示【核对】还是【重新核对】） */
export interface JscPreCheckVO {
  canCheck: boolean
  canRecheck: boolean
  message?: string | null
}

// 新增柜子（返回柜子 id）
export const createContainer = (data: JscContainerFormVO): Promise<number> => {
  return request.post({ url: '/jsc/container/create', data })
}

// 编辑柜子（改提单号被拦 → 后端返回 CONTAINER_BL_SI_SUBMITTED 的 v1.4 文案）
export const updateContainer = (data: JscContainerFormVO) => {
  return request.put({ url: '/jsc/container/update', data })
}

// 删除柜子（柜里有装货数据后端拦）
export const deleteContainer = (id: number) => {
  return request.delete({ url: '/jsc/container/delete', params: { id } })
}

// 柜子详情（含 loadItems）
export const getContainerDetail = (containerId: number): Promise<JscContainerDetailVO> => {
  return request.get({ url: '/jsc/container/get-detail', params: { containerId } })
}

// 派柜信息（containerNo 同步到柜子）
export const setContainerDispatch = (data: JscDispatchFormVO) => {
  return request.put({ url: '/jsc/container/set-dispatch', data })
}

// 容量计算（纯计算不写库；按柜内有效明细 × 商品算）
export const getContainerLoadCalc = (containerId: number): Promise<JscLoadCalcVO> => {
  return request.get({ url: '/jsc/container/load-calc', params: { containerId } })
}

// 装柜 / 改本次装柜数 / 移出（同一个接口；LOAD_OVER_CAPACITY 的 data 带 volumeUsed 等）
export const saveContainerLoad = (data: JscSaveLoadReqVO): Promise<JscSaveLoadRespVO> => {
  return request.put({ url: '/jsc/container/save-load', data })
}

// 柜内供应商块排序（按新顺序）
export const sortContainer = (data: { containerId: number; supplierIds: number[] }) => {
  return request.put({ url: '/jsc/container/sort', data })
}

// 待装柜货物（按目的国家分组；pageNo / pageSize 接收但忽略，前端不传）
export const getWaitingCargoList = (params: JscWaitingCargoReqVO): Promise<JscWaitingCargoGroupVO[]> => {
  return request.get({ url: '/jsc/container/waiting-list', params })
}

// 核对预检：canCheck 才显示【核对】，canRecheck 才显示【重新核对】
export const getContainerPreCheck = (containerId: number): Promise<JscPreCheckVO> => {
  return request.get({ url: '/jsc/container/pre-check', params: { containerId } })
}

// 首次核对（柜子 WAIT_LOAD → READY）
export const confirmCheck = (data: JscCheckReqVO): Promise<JscCheckRespVO> => {
  return request.put({ url: '/jsc/container/confirm-check', data })
}

// 重新核对（柜子 READY；该提单号有已提交截单 → 置待重新提交）
export const recheck = (data: JscCheckReqVO): Promise<JscCheckRespVO> => {
  return request.put({ url: '/jsc/container/recheck', data })
}
