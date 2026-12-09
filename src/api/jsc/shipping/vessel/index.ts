import request from '@/config/axios'

/** 左栏页签（任务书 §3.1；统一按柜子状态筛；waitLoad 默认） */
export type JscVesselListTab = 'waitLoad' | 'ready' | 'departed'

/** 排序（03：最近截止时间（默认）/ 开船日 / 创建时间 / 报关进度） */
export type JscVesselSortBy = 'deadline' | 'etd' | 'createTime' | 'customs'

/** 船讯航程状态 */
export type JscVesselStatus = 'NOT_DEPARTED' | 'IN_TRANSIT' | 'ARRIVED' | 'COMPLETED'

/** 放货方式（04 4.4：TELEX 电放 / ORIGINAL 正本提单） */
export type JscReleaseMethod = 'TELEX' | 'ORIGINAL'

/** 柜型 */
export type JscContainerType = '20GP' | '40GP' | '40HQ' | '45HQ'

/** 柜子状态 */
export type JscContainerStatus = 'WAIT_LOAD' | 'READY'

/** 截单状态（§3 开头；没有版本 NONE / 最新版待重新提交 NEED_RESUBMIT / 否则 SUBMITTED） */
export type JscSiStatus = 'NONE' | 'SUBMITTED' | 'NEED_RESUBMIT'

/** 柜子（任务书 §3.3.4 里的 JscContainerRespVO 部分；随 vessel/get 返回） */
export interface JscContainerVO {
  id: number
  vesselId: number
  blNo?: string | null
  containerNo?: string | null
  containerType: JscContainerType
  warehouseId: number
  warehouseName?: string | null
  status: JscContainerStatus
  /** 提单号非空 且 存在 is_latest=1 的截单版本 且 柜子 WAIT_LOAD → 被截单冻结 */
  frozen?: boolean
  /** 柜子自己提单号的截单状态；提单号为空 → null */
  blSiStatus?: JscSiStatus | null
  capacityVolume?: number | null
  weightLimit?: number | null
  tareWeight?: number | null
  vgmWeight?: number | null
  vgmEstimated?: number | null
  dispatchTime?: string | null
  dispatchPlace?: string | null
  driverPhone?: string | null
  driverPlate?: string | null
  version: number
  volumeUsed?: number | null
  weightUsed?: number | null
  volumeOver?: boolean
  weightOver?: boolean
  supplierCount?: number
  skuCount?: number
  planQtyTotal?: number
  actualQtyTotal?: number
  /** Σ|本柜最新批次核对记录的 diff_qty|；没有核对记录 → 0 */
  lastDiffQty?: number | null
}

/** 船讯服务商清单行（§3.2；随 vessel/get 返回） */
export interface JscVesselProviderVO {
  id: number
  serviceProviderId: number
  serviceProviderName?: string | null
  serviceItems: string[]
  quoteAmount?: number | null
  remark?: string | null
}

/** 进度事实（§3.1.3；只返回事实，颜色前端 progress.ts 算） */
export interface JscVesselProgressVO {
  vesselId: number
  status: JscVesselStatus
  deadlines: {
    /** 口径是 "yyyy-MM-dd HH:mm:ss" 字符串；后端嵌套 VO 漏 @JsonFormat 时会是毫秒时间戳，progress.ts 两种都接 */
    openTime?: string | number | null
    siDeadline?: string | number | null
    vgmDeadline?: string | number | null
    cyDeadline?: string | number | null
    customsDeadline?: string | number | null
  }
  tab1: {
    containerCount: number
    missingBlOrNoCount: number
    missingDeadlineCount: number
    allBlAndNoFilled: boolean
  }
  tab2: {
    hasLoad: boolean
    containerCount: number
    waitLoadCount: number
    readyCount: number
    frozenCount: number
    uncheckedLoadedCount: number
    blMissingCount: number
    siDiffCount: number
  }
  tab3: {
    siSubmittedCount: number
    siNeedResubmitCount: number
    blCount: number
    completed: boolean
  }
  tab4: { status: JscVesselStatus }
  /** tab5：费用单三个数 + editingCount（评审 A9 / §3.5 新增：EDITING 张数；页签⑤数字卡用） */
  tab5: { feeCount: number; paidCount: number; rejectCount: number; editingCount: number }
  archive: {
    total: number
    uploaded: number
    items?: { docType: string; required: number; uploaded: number; missingNames?: string[] }[]
  }
}

/** 档案完整度的类型（§3.1.3 archive.items 的 docType；AUTO_* 不计完整度） */
export type JscArchiveDocType =
  | 'BL'
  | 'DECLARATION'
  | 'INSPECTION'
  | 'INVOICE'
  | 'RELEASE'
  | 'GUARANTEE'
  | 'FEE_CONFIRM'
  | 'PURCHASE_CONTRACT'

/** 船讯列表行（§3.1 JscVesselRespVO） */
export interface JscVesselVO {
  id: number
  voyage: string
  pol?: string | null
  pod?: string | null
  destCountry?: string | null
  loadingDate?: string | null
  etd?: string | null
  eta?: string | null
  openTime?: string | null
  siDeadline?: string | null
  vgmDeadline?: string | null
  cyDeadline?: string | null
  customsDeadline?: string | null
  nearestDeadline?: string | null
  releaseMethod?: JscReleaseMethod | null
  ourHeaderId: number
  ourHeaderName?: string | null
  overseasConsigneeHeaderId?: number | null
  consigneeId: number
  consigneeName?: string | null
  shippingCompany?: string | null
  status: JscVesselStatus
  actualEtd?: string | null
  arrivedDate?: string | null
  completedDate?: string | null
  incoterm?: string | null
  packType?: string | null
  version: number
  containerCount: number
  containerCountWaitLoad: number
  containerCountReady: number
  warehouseNames?: string[]
  blNos?: string[]
  /** 提单号或柜号为空的柜子数 + 5 个截止时间没填的个数（左栏“资料缺几项”） */
  missingCount: number
  siSubmittedCount: number
  siNeedResubmitCount: number
  hasAnyLoad: boolean
  createTime?: string | null
}

/** 船讯详情（§3.1.2） */
export interface JscVesselDetailVO extends JscVesselVO {
  overseasConsigneeHeaderName?: string | null
  consigneeAddress?: string | null
  consigneeTaxNo?: string | null
  /** status = NOT_DEPARTED */
  editable: boolean
  containers: JscContainerVO[]
  providers: JscVesselProviderVO[]
  progress: JscVesselProgressVO
}

/** 船讯入参（§3.1.1；overseasConsigneeHeaderId 新建 / 编辑都可传，传了就用传的（v1.29），不传新建取境外第一条、编辑沿用） */
export interface JscVesselFormVO {
  id?: number
  version?: number
  voyage: string
  pol: string
  pod: string
  destCountry: string
  loadingDate?: string | null
  etd?: string | null
  eta?: string | null
  openTime?: string | null
  siDeadline?: string | null
  vgmDeadline?: string | null
  cyDeadline?: string | null
  customsDeadline?: string | null
  releaseMethod?: JscReleaseMethod | null
  overseasConsigneeHeaderId?: number | null
  ourHeaderId: number
  consigneeId: number
  shippingCompany?: string | null
  incoterm?: string | null
  packType?: string | null
}

/** 船讯分页请求 */
export interface JscVesselPageReqVO extends PageParam {
  tab?: JscVesselListTab
  /** 截止时间筛（2026-12-03 v1.5.1：今日截止 / 已过截止数字卡点击用；不传 = 不筛） */
  deadline?: 'today' | 'overdue'
  keyword?: string
  pod?: string
  etdBegin?: string
  etdEnd?: string
  sortBy?: JscVesselSortBy
  status?: JscVesselStatus
}

// 船讯分页（tab 不传 = waitLoad；keyword 模糊匹配 船名航次 / 提单号 / 柜号）
export const getVesselPage = (params: JscVesselPageReqVO) => {
  return request.get<PageResult<JscVesselVO[]>>({ url: '/jsc/vessel/page', params })
}

// 新建船讯（返回新船讯 id）
export const createVessel = (data: JscVesselFormVO): Promise<number> => {
  return request.post({ url: '/jsc/vessel/create', data })
}

// 编辑船讯（带 version 乐观锁；status ≠ NOT_DEPARTED 后端拦）
export const updateVessel = (data: JscVesselFormVO) => {
  return request.put({ url: '/jsc/vessel/update', data })
}

// 删除船讯（没有任何柜子才能删）
export const deleteVessel = (id: number) => {
  return request.delete({ url: '/jsc/vessel/delete', params: { id } })
}

// 船讯详情（左栏选中后 get 一次，provide 给各面板）
export const getVessel = (id: number): Promise<JscVesselDetailVO> => {
  return request.get({ url: '/jsc/vessel/get', params: { id } })
}

// 进度事实（圆点用；和 get 的 progress 同结构）
export const getVesselProgress = (id: number): Promise<JscVesselProgressVO> => {
  return request.get({ url: '/jsc/vessel/get-progress', params: { id } })
}

/** 左栏数字卡计数（03 左侧船讯列表：待出运 / 今日截止 / 已过截止 / 待核对柜） */
export interface JscVesselCountVO {
  waitLoadCount: number
  /** 柜子全部待出运（READY）的未出运船讯数（和左栏「待出运」页签同口径，2026-12-03 v1.5.1） */
  readyCount?: number
  todayDeadlineCount: number
  overdueCount: number
  uncheckedCount: number
}

// 数字卡计数（全公司维度，不随筛选变；后端未就绪时调用方自行兜底为 0）
export const getVesselCount = (): Promise<JscVesselCountVO> => {
  return request.get({ url: '/jsc/vessel/count' })
}

// ======================== 第 5 步：标记到港 / 标记完成（§3.4；接口在 JscVesselController） ========================

// 标记到港（权限 jsc:vessel:mark-arrived；IN_TRANSIT → ARRIVED；arrivedDate yyyy-MM-dd 必填）
export const markVesselArrived = (data: { vesselId: number; arrivedDate: string }): Promise<boolean> => {
  return request.put({ url: '/jsc/vessel/mark-arrived', data })
}

// 标记完成（权限 jsc:vessel:mark-completed；ARRIVED → COMPLETED；completedDate 入仓日期 yyyy-MM-dd 必填）
export const markVesselCompleted = (data: { vesselId: number; completedDate: string }): Promise<boolean> => {
  return request.put({ url: '/jsc/vessel/mark-completed', data })
}

// ======================== 服务商清单（§3.2；权限全部 jsc:vessel:update） ========================

/** 服务商清单入参 */
export interface JscVesselProviderFormVO {
  vesselId: number
  id?: number
  serviceProviderId: number
  serviceItems: string[]
  quoteAmount?: number | null
  remark?: string | null
}

// 新增 / 编辑一行（id 空 = 新增；同船讯同服务商重复后端拦）
export const saveVesselProvider = (data: JscVesselProviderFormVO): Promise<number> => {
  return request.post({ url: '/jsc/vessel-provider/save', data })
}

// 删除一行（物理删除；无状态限制）
export const deleteVesselProvider = (id: number) => {
  return request.delete({ url: '/jsc/vessel-provider/delete', params: { id } })
}
