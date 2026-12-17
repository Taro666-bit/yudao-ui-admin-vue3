import request from '@/config/axios'
import type * as ProductApi from '@/api/jsc/basedata/product'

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
  /** 目标店铺（v1.4，选填）。v1.24 起表单和核算不再用它，只剩存量老数据还带值 */
  shopId?: number | null
  shopName?: string
  /** 核算站点（v1.24）：所选利润参数的 国家 + 平台；没选 / 项目没配参数 = null */
  countryCode?: string | null
  platformCode?: string | null
  calcSource?: 'AUTO' | 'MANUAL' | null // 毛利率 / 回报率来路（v1.4）：AUTO 系统按参数算 / MANUAL 运营手填
  grossMargin?: number | null // 毛利率（百分数数值，选填）
  roi?: number | null // 资金回报率（百分数数值，选填）
  profitFileUrl?: string | null // 利润核算表附件（选填）
  /** 竞品链接（v1.37，选填）：详情里可点开 */
  competitorUrl?: string | null
  /** 商品主图（v1.37，选填）：系统文件地址；提交时才由后端下载落地 */
  imageUrl?: string | null
  /** 提交时的参数快照；v1.4 扩展：countryCode / platformCode / calcSource / profitParams / calcDetail / manualReason；
   * v1.24 手填时另存 recalcGrossMargin / recalcRoi（系统重算值，审批对照用） */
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

/** 利润实时计算入参（v1.24 按站点算，不经过店铺） */
export interface JscProfitCalcReqVO {
  countryCode: string
  platformCode: string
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

/** 提交选品可选的利润参数站点（v1.24）：项目涉及的国家 × 平台里已配好参数的 */
export interface JscProfitSiteVO {
  countryCode: string
  countryName?: string
  platformCode: string
  platformName?: string
  configured?: boolean
  currency?: string
}

// 利润实时计算（v1.24）：按站点取参数；参数缺返回 calcSource = MANUAL + manualReason，不报错
export const calcProfit = (data: JscProfitCalcReqVO): Promise<JscProfitCalcVO> => {
  return request.post({ url: '/jsc/selection/calc-profit', data })
}

// 可选的利润参数站点（v1.24）：只要 selection:submit 权限；一个都没配 = 空数组
export const getProfitSites = (projectId: number): Promise<JscProfitSiteVO[]> => {
  return request.get({ url: '/jsc/selection/profit-sites', params: { projectId } })
}

/** 提交 / 编辑共用的入参（v1.24：核算站点代替店铺） */
export interface JscSelectionSaveReqVO {
  projectId: number
  name: string
  categoryId: number
  length: number
  width: number
  height: number
  refPurchasePrice?: number
  estSalePrice?: number
  /** 核算站点（v1.24，选填）：国家和平台成对传 */
  countryCode?: string
  platformCode?: string
  /** 兼容字段（v1.24 起后端不信任它）：来路由后端比对两个率决定 */
  calcSource?: 'AUTO' | 'MANUAL'
  grossMargin?: number
  roi?: number
  profitFileUrl?: string
  /** 竞品链接（v1.37，选填） */
  competitorUrl?: string
  /** 商品主图（v1.37，选填）：识别后回传远程地址，后端提交时下载落地；手动上传的就是系统地址，原样存 */
  imageUrl?: string
  hasOuterPack?: boolean
  boxLength?: number
  boxWidth?: number
  boxHeight?: number
  boxGrossWeight?: number
}

/** 竞品链接识别结果（v1.37）：抓不到的字段为 null，前端留空让用户手填；图片只返回远程地址预览，提交时才下载 */
export interface JscCompetitorParsedVO {
  name?: string | null
  imageUrl?: string | null
  length?: number | null
  width?: number | null
  height?: number | null
  price?: number | null
  currency?: string | null
  source?: string // JSON_LD / OG / TITLE / AI / NONE
}

// 解析竞品链接（v1.37）：后端抓网页 + 结构化解析 + AI 辅助；任何情况不报错，抓不到就空
export const parseCompetitor = (url: string): Promise<JscCompetitorParsedVO> => {
  return request.get({ url: '/jsc/selection/parse-competitor', params: { url } })
}

// 提交选品（前 6 项必填，长宽高 > 0；外箱尺寸非必填，知道就填；v1.24 带核算站点时后端重算并比对两个率定 AUTO / MANUAL）
export const submitSelection = (data: JscSelectionSaveReqVO): Promise<number> => {
  return request.post({ url: '/jsc/selection/submit', data })
}

// 编辑选品记录（审批前，提交人本人）：body = 提交 body + id；状态不对 / 不是本人由后端拦
export const updateSelection = (data: JscSelectionSaveReqVO & { id: number }): Promise<boolean> => {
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

/** 转为商品（v1.27 改：弹窗 = 商品新建页预填版，入参和商品新建 VO 同构 + 选品 id）。
 * 四样必填（供货子表至少一行 + 一家默认 + 默认行参考价 > 0 / hsCode / needInspection）由后端一次报全；
 * 采购转的 → 保存即建商品（status = 预录）、选品进待确认；持 confirm 权限（采购主管）转的直接建启用商品 */
export const convertSelection = (data: {
  id: number
  name?: string
  categoryId?: number
  length?: number
  width?: number
  height?: number
  netWeight?: number
  grossWeight?: number
  packQty?: number
  hasOuterPack?: boolean
  boxLength?: number
  boxWidth?: number
  boxHeight?: number
  boxGrossWeight?: number
  hsCode: string
  declElements?: string
  legalUnit?: string
  needInspection: boolean
  englishName?: string
  suppliers: ProductApi.JscProductSupplierVO[]
  certs?: ProductApi.JscProductCertVO[]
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
