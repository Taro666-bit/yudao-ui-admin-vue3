import request from '@/config/axios'

/** 选品记录（04 表 16 jsc_selection）。字段照第 2 步任务书 §3.1 */
export interface JscSelectionVO {
  id?: number
  no: string // 单号 XP-日期-流水
  projectId: number // 必选项目
  projectName?: string
  name: string // 品名
  categoryId: number // 叶子分类
  categoryName?: string
  length: number // 长（厘米）
  width: number
  height: number
  /** 外箱尺寸（2026-12-03 v1.1，非必填；审批通过带到商品） */
  hasOuterPack?: boolean | null
  boxLength?: number | null
  boxWidth?: number | null
  boxHeight?: number | null
  boxGrossWeight?: number | null
  refPurchasePrice?: number | null // 参考采购到仓价（人民币，选填）
  estSalePrice?: number | null // 预计售价（站点币种，选填）
  shopId?: number | null // 目标店铺（v1.4，选填）：带出国家 / 平台取利润参数
  shopName?: string
  calcSource?: 'AUTO' | 'MANUAL' | null // 毛利率 / 回报率来路（v1.4）：AUTO 系统按参数算 / MANUAL 运营手填
  grossMargin?: number | null // 毛利率（百分数数值，选填）
  roi?: number | null // 资金回报率（百分数数值，选填）
  profitFileUrl?: string | null // 利润核算表附件（选填）
  /** 提交时的参数快照；v1.4 扩展：countryCode / platformCode / calcSource / profitParams / calcDetail / manualReason */
  paramSnapshot?: Record<string, any>
  status: string // JscSelectionStatusEnum：WAIT_LEADER / WAIT_PURCHASER / WAIT_CONVERT / WAIT_CONFIRM / APPROVED / REJECTED
  submitterId: number
  submitterName?: string
  submitTime: Date
  leaderApproverId?: number | null
  leaderApproverName?: string
  leaderApproveTime?: Date | null
  purchaserApproverId?: number | null
  purchaserApproverName?: string
  purchaserApproveTime?: Date | null
  rejectReason?: string | null
  rejectStage?: string | null // LEADER / PURCHASER
  supplierId?: number | null // 默认供应商（转商品时填）
  supplierName?: string
  hsCode?: string | null
  needInspection?: boolean | null
  productId?: number | null // 转商品后生成的商品
  productSku?: string
  selfApproved?: boolean // 自审通过（无他人审批）；只对持 approve-leader 的人返回 true
  /** v1.17 转商品暂存：采购转的、待采购主管确认（WAIT_CONFIRM）的行带回这两项 */
  refPrice?: number | null
  convertUserId?: number | null
}

/** 页签取值 */
export type JscSelectionTab = 'waitApprove' | 'mine' | 'processing' | 'approved' | 'rejected'

/** 选品分页：tab 不传 = 全部；waitApprove / mine / processing 按提交时间从早到晚，其余从晚到早。
 * statuses（v1.17 多状态筛选）：后端 List<String>，qs allowDots 序列化数组会变 statuses[0]=x，
 * Spring 收数组没问题，但逗号分隔最稳（两种后端都兼容），传参前 join 成字符串。 */
export const getSelectionPage = (params: PageParam & Record<string, any>) => {
  return request.get<PageResult<JscSelectionVO[]>>({ url: '/jsc/selection/page', params })
}

// 选品详情
export const getSelection = (id: number): Promise<JscSelectionVO> => {
  return request.get({ url: '/jsc/selection/get', params: { id } })
}

// 待我审批条数（数字卡）
export const getSelectionCount = (): Promise<{ waitApprove: number }> => {
  return request.get({ url: '/jsc/selection/count' })
}

/** 利润实时计算入参（表单填完即算） */
export interface JscProfitCalcReqVO {
  shopId: number
  length: number
  width: number
  height: number
  refPurchasePrice: number
  estSalePrice: number
}

/** 利润核算结果（04 的 4.2 公式）。calcSource = MANUAL 时只有 manualReason，其余为空 */
export interface JscProfitCalcVO {
  calcSource: 'AUTO' | 'MANUAL'
  manualReason?: string | null
  countryCode?: string
  platformCode?: string
  currency?: string
  exchangeRate?: number
  shipBase?: number
  profitParams?: Record<string, any>
  /** 中间值：volume / headFreight / arrivalCostCny / arrivalCostLocal / shipFee / adFee / lossFee / commission / creatorFee / taxFee / sfpFee / perItemFee / grossProfit */
  calcDetail?: Record<string, number>
  grossProfit?: number
  grossMargin?: number
  roi?: number
}

// 利润实时计算（v1.4）：按店铺定站点取参数；参数缺返回 calcSource = MANUAL + manualReason，不报错
export const calcProfit = (data: JscProfitCalcReqVO): Promise<JscProfitCalcVO> => {
  return request.post({ url: '/jsc/selection/calc-profit', data })
}

// 提交选品（前 6 项必填，长宽高 > 0；外箱尺寸非必填，知道就填；v1.4 带店铺时后端按站点参数重算）
export const submitSelection = (data: {
  projectId: number
  name: string
  categoryId: number
  length: number
  width: number
  height: number
  refPurchasePrice?: number
  estSalePrice?: number
  shopId?: number
  /** AUTO（或不传）= 没改自动算的数，后端重算；MANUAL = 手填 / 改过，照传入值存 */
  calcSource?: 'AUTO' | 'MANUAL'
  grossMargin?: number
  roi?: number
  profitFileUrl?: string
  hasOuterPack?: boolean
  boxLength?: number
  boxWidth?: number
  boxHeight?: number
  boxGrossWeight?: number
}): Promise<number> => {
  return request.post({ url: '/jsc/selection/submit', data })
}

// 编辑选品记录（审批前，提交人本人）：body = 提交 body + id；状态不对 / 不是本人由后端拦
export const updateSelection = (data: {
  id: number
  projectId: number
  name: string
  categoryId: number
  length: number
  width: number
  height: number
  refPurchasePrice?: number
  estSalePrice?: number
  shopId?: number
  calcSource?: 'AUTO' | 'MANUAL'
  grossMargin?: number
  roi?: number
  profitFileUrl?: string
  hasOuterPack?: boolean
  boxLength?: number
  boxWidth?: number
  boxHeight?: number
  boxGrossWeight?: number
}): Promise<boolean> => {
  return request.put({ url: '/jsc/selection/update', data })
}

// 主管审批：通过
export const approveSelectionByLeader = (data: { id: number }) => {
  return request.put({ url: '/jsc/selection/approve-leader', data })
}

// 主管审批：不通过（reason 必填）
export const rejectSelectionByLeader = (data: { id: number; reason: string }) => {
  return request.put({ url: '/jsc/selection/reject-leader', data })
}

// 采购审批：通过（v1.17 只做决定，不填供应商 / HS / 参考价；通过后待转商品；审批人不能是提交人，由后端拦）
export const approveSelectionByPurchaser = (id: number) => {
  return request.put({ url: '/jsc/selection/approve-purchaser', params: { id } })
}

// 采购审批：不通过
export const rejectSelectionByPurchaser = (data: { id: number; reason: string }) => {
  return request.put({ url: '/jsc/selection/reject-purchaser', data })
}

/** 转为商品（v1.17）：四样必填（supplierId / refPrice / hsCode / needInspection）由后端一次报全；
 * 持 confirm 权限（采购主管）转的直接生效建商品，采购转的进待确认 */
export const convertSelection = (data: {
  id: number
  supplierId: number
  refPrice: number
  hsCode: string
  needInspection: boolean
  /** HS 编码是手填的、档案里没有的：勾了后端补进 HS 档案 */
  addToHsArchive?: boolean
  hasOuterPack?: boolean
  boxLength?: number
  boxWidth?: number
  boxHeight?: number
  boxGrossWeight?: number
}): Promise<boolean> => {
  return request.put({ url: '/jsc/selection/convert', data })
}

/** 采购主管确认转商品（v1.17）：pass = true 建商品发 SKU；false 退回待转商品（reason 必填） */
export const confirmSelectionConvert = (data: {
  id: number
  pass: boolean
  reason?: string
}): Promise<boolean> => {
  return request.put({ url: '/jsc/selection/confirm', data })
}

/** 采购主管撤销转商品（v1.17）：商品只停用不删，记录退回待转商品 */
export const revokeSelectionConvert = (id: number) => {
  return request.put({ url: '/jsc/selection/revoke', params: { id } })
}

// 删除未通过的选品记录（提交人本人删自己 REJECTED 的，或持 approve-purchaser 权限的人删；状态不对 / 无权由后端拦）
export const deleteSelection = (id: number) => {
  return request.delete({ url: '/jsc/selection/delete', params: { id } })
}
