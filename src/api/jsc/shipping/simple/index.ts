import request from '@/config/axios'

/** 附件项（清关凭证 / 买单凭证 / 其他附件共用） */
export interface SimpleFileItem {
  name: string
  url: string
  category?: 'CLEARANCE' | 'BUYOUT' | 'OTHER' | string
}

/** 待装柜货物查询入参 */
export interface SimpleWaitingCargoReqVO {
  countryCode?: string
  keyword?: string
  onlyStagnant?: boolean
}

export interface SimpleWaitingCargoRow {
  poItemId: number
  purchaseOrderId: number
  purchaseOrderNo: string
  supplierId: number
  supplierName: string
  paymentDays?: number
  settleMethod?: string
  projectId?: number
  projectName?: string
  productId: number
  productSku: string
  productName: string
  waitLoadQty: number
  unitVolume?: number
  unitGrossWeight?: number
  packQty?: number
  hasOuterPack?: boolean
  boxLength?: number
  boxWidth?: number
  boxHeight?: number
  boxGrossWeight?: number
  volumeTotal?: number
  weightTotal?: number
  volumeEstimated?: boolean
  demandMonth?: string
  readyDate?: string
  waitDays: number
  stagnant: boolean
}

export interface SimpleWaitingCountryGroup {
  countryCode: string
  countryLabel: string
  rowCount: number
  stagnantCount: number
  totalQty: number
  totalVolume: number
  totalWeight: number
  rows: SimpleWaitingCargoRow[]
}

export interface SimpleWaitingCargoRespVO {
  stagnantThresholdDays: number
  stagnantCount: number
  totalRowCount: number
  groups: SimpleWaitingCountryGroup[]
}

/** 简版出运顶部 5 张预警卡 + 页签计数 */
export interface SimpleVesselSummaryRespVO {
  stagnantCount: number
  siWarnCount: number
  overdueDepartCount: number
  clearanceWarnCount: number
  overdueArriveCount: number
  waitLoadTabCount: number
  readyTabCount: number
  inTransitTabCount: number
  arrivedTabCount: number
  completedTabCount: number
  allTabCount: number
}

/** 简版出运分页入参 */
export interface SimpleVesselPageReqVO {
  pageNo: number
  pageSize: number
  tab?: 'all' | 'waitLoad' | 'ready' | 'inTransit' | 'arrived' | 'completed' | string
  alertType?: 'siWarn' | 'overdueDepart' | 'clearanceWarn' | 'overdueArrive' | ''
  keyword?: string
  clearanceFilter?: 'all' | 'missing' | 'assigned' | ''
  clearanceProviderId?: number
}

/** 简版出运列表行 */
export interface SimpleVesselListRowVO {
  id: number
  voyage: string
  destCountry: string
  destCountryLabel: string
  pol?: string
  pod?: string
  etd?: string
  actualEtd?: string
  eta?: string
  siDeadline?: string
  shippingCompany?: string
  releaseMethod?: string
  remark?: string
  status: 'NOT_DEPARTED' | 'IN_TRANSIT' | 'ARRIVED' | 'COMPLETED'
  displayStatus: 'WAIT_LOAD' | 'READY' | 'IN_TRANSIT' | 'ARRIVED' | 'COMPLETED'
  arrivedDate?: string
  completedDate?: string
  siDone?: boolean
  siDoneTime?: string
  siWarn?: boolean
  siDaysLeft?: number
  overdueDepart?: boolean
  clearanceProviderId?: number
  clearanceProviderName?: string
  clearanceSent?: boolean
  clearanceSentTime?: string
  clearanceWarn?: boolean
  daysToEta?: number
  overdueArrive?: boolean
  containerCount: number
  checkedContainerCount: number
  emptyContainerCount: number
  planQtyTotal: number
  actualQtyTotal: number
  containerSummary?: string
  feeCount: number
  feeTotalRmb: number
  createTime?: string
}

/** 简版出运详情 */
export interface SimpleLoadItemVO {
  id: number
  containerId: number
  poItemId: number
  purchaseOrderId: number
  purchaseOrderNo: string
  supplierId: number
  supplierName: string
  supplierSort: number
  paymentDays?: number
  settleMethod?: string
  projectId?: number
  projectName?: string
  productId: number
  productSku: string
  productName: string
  planQty: number
  actualQty?: number | null
  diffQty?: number | null
  diffReason?: string | null
  confirmed?: boolean
  poolRemainQty: number
  unitVolume?: number
  unitGrossWeight?: number
  packQty?: number
  hasOuterPack?: boolean
  boxLength?: number
  boxWidth?: number
  boxHeight?: number
  boxGrossWeight?: number
  rowVolume?: number
  rowWeight?: number
  rowVolumeEstimated?: boolean
  declId?: number | null
  declNo?: string | null
  declIndex?: number | null
}

export interface SimpleContainerVO {
  id: number
  containerType: string
  containerNo?: string
  blNo?: string
  status: 'WAIT_LOAD' | 'READY'
  capacityVolume: number
  weightLimit: number
  volumeUsed: number
  weightUsed: number
  volumePercent: number
  weightPercent: number
  volumeOver: boolean
  weightOver: boolean
  planQtyTotal: number
  actualQtyTotal: number
  version: number
  loadItems: SimpleLoadItemVO[]
}

export interface SimpleDeclVO {
  id: number
  vesselId: number
  declNo?: string
  loadItemIds: number[]
  fileName?: string
  fileUrl?: string
  remark?: string
  createTime?: string
}

export interface SimpleFeeSummaryVO {
  id: number
  no: string
  serviceProviderId?: number
  serviceProviderName?: string
  status: string
  totalRmbAmount: number
  payMethods?: string
  itemSummary?: string
  createTime?: string
}

export interface SimpleVesselDetailRespVO {
  id: number
  voyage: string
  destCountry: string
  destCountryLabel: string
  pol?: string
  pod?: string
  etd?: string
  actualEtd?: string
  eta?: string
  siDeadline?: string
  shippingCompany?: string
  releaseMethod?: string
  remark?: string
  status: 'NOT_DEPARTED' | 'IN_TRANSIT' | 'ARRIVED' | 'COMPLETED'
  displayStatus: 'WAIT_LOAD' | 'READY' | 'IN_TRANSIT' | 'ARRIVED' | 'COMPLETED'
  editable: boolean
  departTime?: string
  arrivedDate?: string
  completedDate?: string
  siDone: boolean
  siDoneUserId?: number
  siDoneUserName?: string
  siDoneTime?: string
  siWarn: boolean
  siDaysLeft?: number | null
  overdueDepart: boolean
  clearanceProviderId?: number | null
  clearanceProviderName?: string
  clearanceSent: boolean
  clearanceSentUserId?: number
  clearanceSentUserName?: string
  clearanceSentTime?: string
  clearanceSentNote?: string
  clearanceFiles: SimpleFileItem[]
  clearanceWarn: boolean
  daysToEta?: number | null
  overdueArrive: boolean
  otherFiles: SimpleFileItem[]
  canDepart: boolean
  departBlockReason?: string
  containerCount: number
  checkedContainerCount: number
  emptyContainerCount: number
  planQtyTotal: number
  actualQtyTotal: number
  hasBuyoutCargo: boolean
  containers: SimpleContainerVO[]
  decls: SimpleDeclVO[]
  feeTotalRmb: number
  fees: SimpleFeeSummaryVO[]
}

export interface SimpleVesselCreateReqVO {
  voyage: string
  destCountry: string
  pod: string
  pol?: string
  etd?: string
  eta?: string
  siDeadline?: string
  shippingCompany?: string
  releaseMethod?: string
  clearanceProviderId?: number | null
  remark?: string
}

export interface SimpleVesselUpdateReqVO extends SimpleVesselCreateReqVO {
  id: number
}

export interface SimpleSplitOrMoveReqVO {
  loadItemId: number
  moveQty: number
  targetMode: 'EXISTING_CONTAINER' | 'NEW_CONTAINER' | 'WAITING_POOL'
  targetContainerId?: number
  newContainerType?: string
  newContainerNo?: string
  newBlNo?: string
}

export interface SimpleSplitOrMoveRespVO {
  sourceContainerId: number
  targetContainerId?: number
  targetLoadItemId?: number
  targetContainerUnlocked?: boolean
  createdNewContainer?: boolean
}

export interface SimpleSaveDeclReqVO {
  id?: number
  vesselId: number
  declNo?: string
  loadItemIds?: number[]
  fileName?: string
  fileUrl?: string
  remark?: string
}

// ========== 1. 待装柜货物 ==========

export const getWaitingCargo = (params?: SimpleWaitingCargoReqVO): Promise<SimpleWaitingCargoRespVO> => {
  return request.get({ url: '/jsc/simple-shipping/waiting-cargo', params })
}

// ========== 2. 列表 / 预警卡 / CRUD / 详情 ==========

export const getSimpleSummary = (): Promise<SimpleVesselSummaryRespVO> => {
  return request.get({ url: '/jsc/simple-shipping/summary' })
}

export const getSimpleVesselPage = (
  params: SimpleVesselPageReqVO
): Promise<{ list: SimpleVesselListRowVO[]; total: number }> => {
  return request.get({ url: '/jsc/simple-shipping/page', params })
}

export const createSimpleVessel = (data: SimpleVesselCreateReqVO): Promise<number> => {
  return request.post({ url: '/jsc/simple-shipping/create', data })
}

export const updateSimpleVessel = (data: SimpleVesselUpdateReqVO): Promise<boolean> => {
  return request.put({ url: '/jsc/simple-shipping/update', data })
}

export const deleteSimpleVessel = (id: number): Promise<boolean> => {
  return request.delete({ url: '/jsc/simple-shipping/delete', params: { id } })
}

export const getSimpleVesselDetail = (id: number): Promise<SimpleVesselDetailRespVO> => {
  return request.get({ url: '/jsc/simple-shipping/detail', params: { id } })
}

// ========== 3. 截单 / 清关 / 其他附件 ==========

export const toggleSiDone = (data: { vesselId: number; done: boolean }): Promise<boolean> => {
  return request.post({ url: '/jsc/simple-shipping/toggle-si-done', data })
}

export const markClearanceSent = (data: {
  vesselId: number
  clearanceProviderId?: number | null
  clearanceSentNote?: string
  clearanceFiles?: SimpleFileItem[]
}): Promise<boolean> => {
  return request.post({ url: '/jsc/simple-shipping/mark-clearance-sent', data })
}

export const updateClearance = (data: {
  vesselId: number
  clearanceProviderId?: number | null
  clearanceSent?: boolean
  clearanceSentNote?: string
  clearanceFiles?: SimpleFileItem[]
}): Promise<boolean> => {
  return request.post({ url: '/jsc/simple-shipping/update-clearance', data })
}

export const updateOtherFiles = (data: {
  vesselId: number
  otherFiles: SimpleFileItem[]
}): Promise<boolean> => {
  return request.post({ url: '/jsc/simple-shipping/update-other-files', data })
}

// ========== 4. 柜子与两层直操装柜 ==========

export const createSimpleContainer = (data: {
  vesselId: number
  containerType: string
  containerNo?: string
  blNo?: string
}): Promise<number> => {
  return request.post({ url: '/jsc/simple-shipping/container/create', data })
}

export const updateSimpleContainer = (data: {
  id: number
  containerType: string
  containerNo?: string
  blNo?: string
}): Promise<boolean> => {
  return request.put({ url: '/jsc/simple-shipping/container/update', data })
}

export const deleteSimpleContainer = (id: number): Promise<boolean> => {
  return request.delete({ url: '/jsc/simple-shipping/container/delete', params: { id } })
}

export const updateSimpleLoadQty = (data: { loadItemId: number; planQty: number }): Promise<boolean> => {
  return request.post({ url: '/jsc/simple-shipping/container/update-load-qty', data })
}

export const removeSimpleLoadItem = (data: { loadItemId: number }): Promise<boolean> => {
  return request.post({ url: '/jsc/simple-shipping/container/remove-load-item', data })
}

export const splitOrMoveLoadItem = (data: SimpleSplitOrMoveReqVO): Promise<SimpleSplitOrMoveRespVO> => {
  return request.post({ url: '/jsc/simple-shipping/container/split-or-move', data })
}

export const saveSimpleLoad = (data: {
  containerId: number
  items: { loadItemId?: number; poItemId: number; planQty: number }[]
  removedLoadItemIds?: number[]
}): Promise<boolean> => {
  return request.post({ url: '/jsc/simple-shipping/container/save-load', data })
}

export const sortSimpleContainer = (data: {
  containerId: number
  supplierIds: number[]
}): Promise<boolean> => {
  return request.post({ url: '/jsc/simple-shipping/container/sort', data })
}

export const checkSimpleContainer = (data: {
  containerId: number
  feedbackText?: string
  rows: { loadItemId: number; actualQty: number; diffReason?: string }[]
}): Promise<any> => {
  return request.post({ url: '/jsc/simple-shipping/container/check', data })
}

export const unlockSimpleContainer = (data: { containerId: number }): Promise<boolean> => {
  return request.post({ url: '/jsc/simple-shipping/container/unlock', data })
}

// ========== 5. 出口报关单 ==========

export const saveSimpleDecl = (data: SimpleSaveDeclReqVO): Promise<number> => {
  return request.post({ url: '/jsc/simple-shipping/decl/save', data })
}

export const deleteSimpleDecl = (id: number): Promise<boolean> => {
  return request.delete({ url: '/jsc/simple-shipping/decl/delete', params: { id } })
}

// ========== 6. 单向航程闭环 ==========

export const departSimpleVessel = (data: {
  vesselId: number
  actualEtd: string
  eta: string
}): Promise<number[]> => {
  return request.post({ url: '/jsc/simple-shipping/depart', data })
}

export const markSimpleArrived = (data: { vesselId: number; arrivedDate: string }): Promise<boolean> => {
  return request.post({ url: '/jsc/simple-shipping/mark-arrived', data })
}

export const markSimpleCompleted = (data: {
  vesselId: number
  completedDate: string
}): Promise<boolean> => {
  return request.post({ url: '/jsc/simple-shipping/mark-completed', data })
}
