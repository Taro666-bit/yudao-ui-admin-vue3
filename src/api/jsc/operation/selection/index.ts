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
  refPurchasePrice?: number | null // 参考采购价（选填）
  estSalePrice?: number | null // 预计售价（选填）
  grossMargin?: number | null // 毛利率（百分数数值，选填）
  roi?: number | null // 资金回报率（百分数数值，选填）
  profitFileUrl?: string | null // 利润核算表附件
  paramSnapshot?: Record<string, any> // 提交时的参数快照
  status: string // JscSelectionStatusEnum：WAIT_LEADER / WAIT_PURCHASER / APPROVED / REJECTED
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
  supplierId?: number | null // 默认供应商（采购审批时选填）
  supplierName?: string
  hsCode?: string | null
  needInspection?: boolean | null
  productId?: number | null // 通过时生成的商品
  productSku?: string
  selfApproved?: boolean // 自审通过（无他人审批）；只对持 approve-leader 的人返回 true
}

/** 页签取值 */
export type JscSelectionTab = 'waitApprove' | 'mine' | 'processing' | 'approved' | 'rejected'

/** 选品分页：tab 不传 = 全部；waitApprove / mine / processing 按提交时间从早到晚，其余从晚到早 */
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

// 提交选品（前 6 项必填，长宽高 > 0；外箱尺寸非必填，知道就填）
export const submitSelection = (data: {
  projectId: number
  name: string
  categoryId: number
  length: number
  width: number
  height: number
  refPurchasePrice?: number
  estSalePrice?: number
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

// 主管审批：通过
export const approveSelectionByLeader = (data: { id: number }) => {
  return request.put({ url: '/jsc/selection/approve-leader', data })
}

// 主管审批：不通过（reason 必填）
export const rejectSelectionByLeader = (data: { id: number; reason: string }) => {
  return request.put({ url: '/jsc/selection/reject-leader', data })
}

// 采购审批：通过（hsCode、needInspection 必填；supplierId 选填；addToHsArchive 默认 false；外箱尺寸选填，传了覆盖提交值）
export const approveSelectionByPurchaser = (data: {
  id: number
  hsCode: string
  needInspection: boolean
  supplierId?: number
  addToHsArchive?: boolean
  hasOuterPack?: boolean
  boxLength?: number
  boxWidth?: number
  boxHeight?: number
  boxGrossWeight?: number
}): Promise<number> => {
  return request.put({ url: '/jsc/selection/approve-purchaser', data })
}

// 采购审批：不通过
export const rejectSelectionByPurchaser = (data: { id: number; reason: string }) => {
  return request.put({ url: '/jsc/selection/reject-purchaser', data })
}
