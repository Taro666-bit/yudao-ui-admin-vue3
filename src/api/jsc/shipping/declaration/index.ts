import request from '@/config/axios'

/**
 * 第 5 步报关与出运接口（任务书 §3.1～3.4；字段名 camelCase，前后端逐字对齐）。
 * 后端可以多返回字段，前端只许用这里声明的字段。
 */

// ======================== 通用 ========================

/** 文档生成结果（§3 开头；缺字段列出提醒人工补，不拦） */
export interface JscDocGenerateRespVO {
  fileUrl: string
  fileName?: string | null
  missingFields: { field: string; label: string; path?: string | null }[]
}

// ======================== §3.1 供应商报关记录 /jsc/supplier-decl（读 jsc:customs:query；没有写接口，预建由 saveLoad 内部调） ========================

/** 商检单明细行（§3.2 JscInspectionItemRespVO；电子底账号 / 底账数量逐行记） */
export interface JscInspectionItemVO {
  id: number
  productId: number
  sku?: string | null
  englishName?: string | null
  hsCode?: string | null
  planQty: number
  price?: number | null
  amount?: number | null
  eAccount?: string | null
  ledgerQty?: number | null
  /** yyyy-MM-dd */
  ledgerValidUntil?: string | null
  reportFileUrl?: string | null
  reportFileName?: string | null
  reportTime?: string | null
  /** eAccount 非空 且 ledgerQty 非空 */
  returned: boolean
  /** 该供应商该 SKU 报关数之和 > ledgerQty（没截单或没底账 → false） */
  overLedger: boolean
}

/** 供应商报关记录（§3.1 JscSupplierDeclRespVO；B 区"供应商 × 船讯一张"） */
export interface JscSupplierDeclVO {
  id: number
  vesselId: number
  supplierId: number
  supplierName?: string | null
  contractNo?: string | null
  /** 按实时算（结算方式 NORMAL 且商品 need_inspection=1 且 plan_qty>0），不读库 */
  needInspection: boolean
  /** 申请单位（空则页面显示供应商名） */
  applyCompany?: string | null
  inspectionStatus: 'NOT_GENERATED' | 'GENERATED'
  currentVersion: number
  /** 当前版本的 docx，未生成 null */
  versionFileUrl?: string | null
  items: JscInspectionItemVO[]
}

// 供应商报关记录列表（按 need_inspection 降序、supplier_id 升序；只返回当前有效装柜明细里有正报行的供应商）
export const getSupplierDeclList = (params: { vesselId: number }): Promise<JscSupplierDeclVO[]> => {
  return request.get({ url: '/jsc/supplier-decl/list', params })
}

// ======================== §3.2 商检 /jsc/inspection（权限前缀 jsc:customs:） ========================

/** 商检单版本（§3.2 list-versions；version 降序） */
export interface JscInspectionVersionVO {
  version: number
  planQty?: number | null
  totalAmount?: number | null
  fileUrl?: string | null
  fileName?: string | null
  missingFields: { field: string; label: string; path?: string | null }[]
  generateTime?: string | null
  generateUserName?: string | null
}

// 生成商检单（【生成】【重新生成】同一个接口；权限 jsc:customs:generate-inspection）→ 返回的 fileUrl 直接下载
export const generateInspection = (data: { vesselId: number; supplierDeclId: number }): Promise<JscDocGenerateRespVO> => {
  return request.post({ url: '/jsc/inspection/generate', data })
}

/** 上传报告的明细行（一份报告覆盖哪几行商品，逐行填电子底账号 / 底账数量 / 有效期） */
export interface JscInspectionReportItemReqVO {
  inspectionItemId: number
  eAccount: string
  ledgerQty: number
  validUntil?: string | null
}

// 回传商检报告（权限 jsc:customs:record-inspection；fileUrl 是前端先走 /infra/file/upload 拿到的）
export const recordInspectionReport = (data: {
  vesselId: number
  supplierDeclId: number
  fileUrl: string
  fileName: string
  items: JscInspectionReportItemReqVO[]
}): Promise<boolean> => {
  return request.post({ url: '/jsc/inspection/record-report', data })
}

// 改底账数量（权限 jsc:customs:record-inspection；已在单一窗口改过底账的用）
export const updateLedgerQty = (data: { inspectionItemId: number; ledgerQty: number }): Promise<boolean> => {
  return request.put({ url: '/jsc/inspection/update-ledger-qty', data })
}

// 商检单版本列表（权限 jsc:customs:query；B 区"点开看版本"）
export const getInspectionVersions = (params: { supplierDeclId: number }): Promise<JscInspectionVersionVO[]> => {
  return request.get({ url: '/jsc/inspection/list-versions', params })
}

// ======================== §3.3 报关 /jsc/customs（权限前缀 jsc:customs:） ========================

/** 报关分组（§3.3.1 C 区；按 blNo 再按 supplierId 排） */
export interface JscCustomsGroupVO {
  id: number
  blNo: string
  containerCount: number
  /** MERGED 组为 0 */
  supplierId: number
  /** MERGED 组 null */
  supplierName?: string | null
  groupType: 'SUPPLIER' | 'MERGED'
  status: 'WAIT_SI' | 'WAIT_INSPECTION' | 'READY' | 'GENERATED'
  contractNo?: string | null
  declNo?: string | null
  /** GENERATED 且最新 doc 的 si_versions ≠ 当前截单版本 → 已过期（status 已回 READY），给【重新生成】 */
  expired: boolean
  /** 该提单号当前最新截单版本号（"V1" 这种字符串，自带 V 前缀），没截单 null */
  siVersion?: string | null
  items: JscCustomsItemVO[]
}

/** 报关单行（§3.3.1 C 区；行 = 供应商 × SKU × 含税采购价 × 项目） */
export interface JscCustomsItemVO {
  id: number
  productId: number
  projectId?: number | null
  sku?: string | null
  name?: string | null
  englishName?: string | null
  hsCode?: string | null
  declElements?: string | null
  legalUnit?: string | null
  declareQty?: number | null
  taxPrice?: number | null
  salePrice?: number | null
  amount?: number | null
  needInspection: boolean
  eAccount?: string | null
  ledgerQty?: number | null
  /** 该行所属 供应商 × SKU 汇总的报关数 > ledgerQty */
  overLedger: boolean
  /** "采购单 PO-xxx 行 3 / 柜 TCLU…"拼好的字符串，点 SKU 行弹窗显示 */
  sourceLabel?: string | null
  /** 境内货源地 = 供应商所在城市名（v1.1 契约新增；空显示 -） */
  origin?: string | null
}

/** 报关数与实装数差异行（§3.3 list-diff） */
export interface JscDiffItemVO {
  loadItemId: number
  sku?: string | null
  name?: string | null
  supplierName?: string | null
  containerNo?: string | null
  blNo?: string | null
  declareQty?: number | null
  actualQty?: number | null
  diffQty?: number | null
  reasonType?: 'SHORT' | 'OVER' | 'OTHER' | null
  reasonRemark?: string | null
  reasonFilled: boolean
}

/** 买单项（§3.3.1 E 区；按提单号一条；id null = 库里还没有） */
export interface JscBuyoutItemVO {
  id?: number | null
  blNo: string
  declNo?: string | null
  broker?: string | null
  remark?: string | null
  /** 已弹过合规提醒 */
  remindShown: boolean
}

/** 三单核对（§3.3.1 G 区） */
export interface JscDocCheckVO {
  result: 'NONE' | 'CONSISTENT' | 'DIFF'
  reason?: string | null
  checkUserName?: string | null
  checkTime?: string | null
}

/** 页签③整体数据（§3.3.1 JscCustomsTabRespVO；进页签调一次拿 A～G 全部） */
export interface JscCustomsTabRespVO {
  vesselId: number
  /** status = NOT_DEPARTED */
  editable: boolean
  header: {
    incoterm?: string | null
    packType?: string | null
    freight?: number | null
    insurance?: number | null
    producerHeaderId?: number | null
    producerHeaderName?: string | null
    ourHeaderId?: number | null
    ourHeaderName?: string | null
    overseasConsigneeHeaderId?: number | null
    overseasConsigneeHeaderName?: string | null
    overseasConsigneeName?: string | null
  }
  supplierDecls: JscSupplierDeclVO[]
  groups: JscCustomsGroupVO[]
  diff: { items: JscDiffItemVO[]; unfilledCount: number }
  buyout: { hasBuyout: boolean; items: JscBuyoutItemVO[] }
  docCheck: JscDocCheckVO
  /** 数据走 guarantee-data 单独接口 */
  guarantee: { releaseMethod?: string | null; show: boolean }
}

// 页签③整体数据（权限 jsc:customs:query）
export const getCustomsTab = (params: { vesselId: number }): Promise<JscCustomsTabRespVO> => {
  return request.get({ url: '/jsc/customs/get', params })
}

// 报关表头（权限 jsc:customs:update；前置 NOT_DEPARTED。
// v1.3：incoterm? / packType? / producerHeaderId? 三个可选——空 = incoterm/packType 取配置默认、producerHeaderId 取船讯 our_header_id；传非空才校验存在）
export const updateCustomsHeader = (data: {
  vesselId: number
  incoterm?: string | null
  packType?: string | null
  freight?: number | null
  insurance?: number | null
  producerHeaderId?: number | null
}): Promise<boolean> => {
  return request.put({ url: '/jsc/customs/update-header', data })
}

// 改销售价（权限 jsc:customs:update；组 GENERATED 时后端拦）
export const updateSalePrice = (data: { declItemId: number; salePrice: number }): Promise<boolean> => {
  return request.put({ url: '/jsc/customs/update-sale-price', data })
}

// 调整免检货归属（权限 jsc:customs:adjust-group；行自己的供应商有要商检的货时后端拦）
export const adjustGroup = (data: { declItemId: number; targetDeclId: number }): Promise<boolean> => {
  return request.put({ url: '/jsc/customs/adjust-group', data })
}

// 手填报关单号（权限 jsc:customs:update；不查船讯状态，任何时点可填可改）
export const updateDeclNo = (data: { declId: number; declNo: string }): Promise<boolean> => {
  return request.put({ url: '/jsc/customs/update-decl-no', data })
}

// 生成四件套（【生成四件套】【重新生成】同一个接口；权限 jsc:customs:generate-docs）
export const generateCustomsDocs = (data: { declId: number }): Promise<JscDocGenerateRespVO> => {
  return request.post({ url: '/jsc/customs/generate-docs', data })
}

// 导出四件套（权限 jsc:customs:export；merge=true 后端按 供应商 × SKU 合并后再出，不写库；不查船讯状态）
export const exportCustomsDocs = (params: { declId: number; merge?: boolean }) => {
  return request.download({ url: '/jsc/customs/export-docs', params })
}

// 分组重算兜底（权限 jsc:customs:update；§3.3.2：正常由截单提交自动跑，前端本步不接，后端留着）
export const regenerateCustomsGroups = (data: { vesselId: number; blNo: string }): Promise<boolean> => {
  return request.post({ url: '/jsc/customs/regenerate-groups', data })
}

// 差异列表（权限 jsc:customs:query）
export const listCustomsDiff = (params: { vesselId: number }): Promise<JscDiffItemVO[]> => {
  return request.get({ url: '/jsc/customs/list-diff', params })
}

// 填差异原因（权限 jsc:customs:record-diff；不查船讯状态）
export const recordCustomsDiff = (data: {
  loadItemId: number
  reasonType: 'SHORT' | 'OVER' | 'OTHER'
  remark?: string | null
}): Promise<boolean> => {
  return request.put({ url: '/jsc/customs/record-diff', data })
}

/** 买单项保存返回（v1.1 契约：需要提醒时正常返回不抛异常——芋道拦截器对非 0 code 一律 reject('error')，code 到不了页面） */
export interface JscBuyoutSaveRespVO {
  /** false = 本次没保存（等提醒确认后重调） */
  saved: boolean
  /** true = 先弹合规提醒 → markBuyoutReminded → 再调一次本接口 */
  needRemind: boolean
}

// 买单项保存（权限 jsc:customs:record-buyout；不查船讯状态。
// v1.1：首次保存返回 { saved: false, needRemind: true }（不抛异常）→ 前端弹合规提醒 → markBuyoutReminded → 自动再调一次；
// 接口抛异常 = 真错误（CUSTOMS_BUYOUT_NO_GOODS 之类），走全局错误提示，不弹合规提醒）
export const recordBuyout = (data: {
  vesselId: number
  blNo: string
  declNo: string
  broker: string
  remark?: string | null
}): Promise<JscBuyoutSaveRespVO> => {
  return request.put({ url: '/jsc/customs/record-buyout', data })
}

// 买单项合规提醒已确认（权限 jsc:customs:record-buyout；不记日志）
export const markBuyoutReminded = (data: { vesselId: number; blNo: string }): Promise<boolean> => {
  return request.put({ url: '/jsc/customs/mark-buyout-reminded', data })
}

// 三单核对（权限 jsc:customs:record-doc-check；DIFF 时 reason 必填）
export const recordDocCheck = (data: {
  vesselId: number
  result: 'NONE' | 'CONSISTENT' | 'DIFF'
  reason?: string | null
}): Promise<boolean> => {
  return request.put({ url: '/jsc/customs/record-doc-check', data })
}

/** 保函数据（§3.3.3；只读，不生成文件；releaseMethod = TELEX 且 destCountry ≠ BR 才 show） */
export interface JscGuaranteeDataRespVO {
  show: boolean
  voyage?: string | null
  pod?: string | null
  shippingCompany?: string | null
  blNos: string[]
  containerNos: string[]
  shipperName?: string | null
  shipperAddress?: string | null
  shipperPhone?: string | null
  consigneeName?: string | null
  consigneeAddress?: string | null
  consigneePhone?: string | null
  consigneeEmail?: string | null
  consigneeContact?: string | null
  consigneeTaxNo?: string | null
  /** 今天 yyyy-MM-dd */
  generatedDate?: string | null
  missingFields: { field: string; label: string }[]
}

// 保函数据（权限 jsc:customs:query）
export const getGuaranteeData = (params: { vesselId: number }): Promise<JscGuaranteeDataRespVO> => {
  return request.get({ url: '/jsc/customs/guarantee-data', params })
}

// ======================== §3.4 转出运 /jsc/vessel（权限前缀 jsc:vessel:；挂在现有 JscVesselController） ========================

/** 三项检查缺项（tab 给"去截单 / 去报关"按钮跳页签用） */
export interface JscPreCheckMissingVO {
  label: string
  tab: 'vessel' | 'loading' | 'customs'
}

/** 三项检查（固定 3 条、顺序固定：① 柜子 ② 截单 ③ 报关） */
export interface JscPreCheckItemVO {
  key: 'CONTAINER' | 'SI' | 'CUSTOMS'
  passed: boolean
  missing: JscPreCheckMissingVO[]
}

/** 草稿生成缺项（空数组 = 没缺） */
export interface JscDraftMissingVO {
  billType: 'NORMAL' | 'BUYOUT'
  supplierName?: string | null
  items: string[]
}

/** 出运 / 批量出运预检（§3.4.1；弹窗一打开就查、两组清单都返回） */
export interface JscPreCheckDepartRespVO {
  vesselId: number
  voyage?: string | null
  checks: JscPreCheckItemVO[]
  draftMissing: JscDraftMissingVO[]
  /** 三项全过 且 draftMissing 为空 */
  allPassed: boolean
}

// 出运预检（权限 jsc:vessel:query）
export const preCheckDepart = (params: { vesselId: number }): Promise<JscPreCheckDepartRespVO> => {
  return request.get({ url: '/jsc/vessel/pre-check-depart', params })
}

// 出运（权限 jsc:vessel:depart；actualEtd yyyy-MM-dd 必填）→ 生成的合同草稿 id
export const departVessel = (data: { vesselId: number; actualEtd: string }): Promise<number[]> => {
  return request.put({ url: '/jsc/vessel/depart', data })
}

// 批量出运预检（权限 jsc:vessel:query；每条一个，顺序同入参）
export const preCheckBatchDepart = (data: { vesselIds: number[] }): Promise<JscPreCheckDepartRespVO[]> => {
  return request.post({ url: '/jsc/vessel/pre-check-batch-depart', data })
}

/** 批量出运单条结果 */
export interface JscBatchDepartResultVO {
  vesselId: number
  success: boolean
  error?: string | null
  contractIds: number[]
}

// 批量出运（权限 jsc:vessel:batch-depart；每条单独成功或失败，失败的不影响其它）
export const batchDepartVessel = (data: { vesselId: number; actualEtd: string }[]): Promise<JscBatchDepartResultVO[]> => {
  return request.post({ url: '/jsc/vessel/batch-depart', data })
}

/** 撤销出运预检 */
export interface JscUndoPreCheckRespVO {
  canUndo: boolean
  /** 不可撤时的提示语 */
  reason?: string | null
  draftContractIds: number[]
}

// 撤销出运预检（权限 jsc:vessel:query）
export const preCheckUndoDepart = (params: { vesselId: number }): Promise<JscUndoPreCheckRespVO> => {
  return request.get({ url: '/jsc/vessel/pre-check-undo-depart', params })
}

// 撤销出运（权限 jsc:vessel:undo-depart；reason 必填）→ 作废的草稿 id
export const undoDepartVessel = (data: { vesselId: number; reason: string }): Promise<number[]> => {
  return request.put({ url: '/jsc/vessel/undo-depart', data })
}

// 强制撤销出运（权限 jsc:vessel:force-revoke，只超管；reason 必填）→ 作废的合同 id
export const forceRevokeVessel = (data: { vesselId: number; reason: string }): Promise<number[]> => {
  return request.put({ url: '/jsc/vessel/force-revoke', data })
}

// 标记到港（权限 jsc:vessel:mark-arrived；arrivedDate yyyy-MM-dd 必填）
export const markVesselArrived = (data: { vesselId: number; arrivedDate: string }): Promise<boolean> => {
  return request.put({ url: '/jsc/vessel/mark-arrived', data })
}

// 标记完成（权限 jsc:vessel:mark-completed；completedDate 入仓日期 yyyy-MM-dd 必填）
export const markVesselCompleted = (data: { vesselId: number; completedDate: string }): Promise<boolean> => {
  return request.put({ url: '/jsc/vessel/mark-completed', data })
}
