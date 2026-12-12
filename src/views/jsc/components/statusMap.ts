/**
 * 状态标签映射（03 〇节，五色只用于状态语义）：
 *   红 danger  = 超期 / 差异 / 必须处理
 *   黄 warning = 快到期 / 缺信息
 *   绿 success = 完成 / 对得上
 *   蓝 primary = 正常进行中
 *   灰 info    = 不适用 / 已关闭
 * '' = el-tag 默认色（03 写“默认色”或不属于五色语义的取值）
 * 取值名照 04 2.6 的枚举；状态 → 文案 + 颜色集中在这张表，页面用 <JscStatusTag :domain :value />
 */
export type JscStatusTone = 'danger' | 'warning' | 'success' | 'info' | 'primary' | ''

type StatusItem = Record<string, [JscStatusTone, string]>

export const JSC_STATUS_MAP = {
  // 档案启用 / 停用（CommonStatusEnum）：启用 = 默认色；停用 灰
  commonStatus: { 0: ['', '启用'], 1: ['info', '停用'] },
  // 选品审批（v1.17）：四级进行中 黄；已转正式商品 绿；未通过 灰
  selection: {
    WAIT_LEADER: ['warning', '待主管审批'],
    WAIT_PURCHASER: ['warning', '待采购审批'],
    WAIT_CONVERT: ['warning', '待转商品'],
    WAIT_CONFIRM: ['warning', '待确认转商品'],
    APPROVED: ['success', '已转正式商品'],
    REJECTED: ['info', '未通过']
  },
  // 补货申请：待审核 黄；已通过 绿；未通过 灰
  replenish: {
    WAIT_AUDIT: ['warning', '待审核'],
    APPROVED: ['success', '已通过'],
    REJECTED: ['info', '未通过']
  },
  // 采购单单头（v1.34 单头 4 状态）：草稿 灰；进行中 蓝；已完结 绿；已关闭 灰
  purchaseOrder: {
    DRAFT: ['info', '草稿'],
    IN_PROGRESS: ['primary', '进行中'],
    FINISHED: ['success', '已完结'],
    CLOSED: ['info', '已关闭']
  },
  // 采购单行（采购单、出货计划共用；后端按实时数量算）：待出货 灰；已出货 蓝；已出完 绿；已关闭 灰
  poRow: {
    WAIT_SHIP: ['info', '待出货'],
    SHIPPED: ['primary', '已出货'],
    FINISHED: ['success', '已出完'],
    CLOSED: ['info', '已关闭']
  },
  // 货进度阶段：待出货 灰；待装柜 蓝；未出运 灰；在途 蓝；已到港 黄；已完成 绿；已关闭 灰
  cargoStage: {
    WAIT_SHIP: ['info', '待出货'],
    WAIT_LOAD: ['primary', '待装柜'],
    NOT_DEPARTED: ['info', '未出运'],
    IN_TRANSIT: ['primary', '在途'],
    ARRIVED: ['warning', '已到港'],
    COMPLETED: ['success', '已完成'],
    CLOSED: ['info', '已关闭']
  },
  // 船讯航程状态：未出运 灰；在途 蓝；已到港 黄；已完成 绿
  vessel: {
    NOT_DEPARTED: ['info', '未出运'],
    IN_TRANSIT: ['primary', '在途'],
    ARRIVED: ['warning', '已到港'],
    COMPLETED: ['success', '已完成']
  },
  // 柜子状态：待装柜、待出运都是正常进行中 蓝
  container: {
    WAIT_LOAD: ['primary', '待装柜'],
    READY: ['primary', '待出运']
  },
  // 采购合同（正报合同 / 买单结算单 / 散货结算单共用）：草稿 黄；已确认 绿；已作废 灰
  contract: {
    DRAFT: ['warning', '草稿'],
    CONFIRMED: ['success', '已确认'],
    CANCELLED: ['info', '已作废'],
    REVOKED: ['info', '已作废（超管强制撤销）']
  },
  // 付款单（采购付款）：待付款 黄；已付款 绿；已作废 灰（到期日已过 → 红，由调用处用 overdue 域）
  payment: {
    UNPAID: ['warning', '待付款'],
    PAID: ['success', '已付款'],
    CANCELLED: ['info', '已作废']
  },
  // 物流子付款单：待付款 黄；已付款 绿；已作废 灰（第 6 步照 03 的 2.7 改名，原“已确认”只用在合同上）
  subPayment: {
    UNPAID: ['warning', '待付款'],
    PAID: ['success', '已付款'],
    CANCELLED: ['info', '已作废']
  },
  // 物流费用单（03 的 2.8，第 12 批 03-2 改名）：录费用中 灰；待付款 黄；被退回 黄（原因在状态旁）；已付款 绿；已作废 灰
  feeOrder: {
    EDITING: ['info', '录费用中'],
    CONFIRMED: ['warning', '待付款'],
    REJECTED: ['warning', '被退回'],
    PAID: ['success', '已付款'],
    CANCELLED: ['info', '已作废']
  },
  // 定金流水来源（03 定金流水页“来源”列）：手录 / 付款单抵扣；余额相关的 VOID 由调用处显示“已作废”
  depositSource: {
    MANUAL: ['primary', '手录'],
    PAYMENT: ['warning', '付款单抵扣']
  },
  // 采购付款单已逾期
  overdue: { true: ['danger', '已逾期'] },
  // 散货单：在途 蓝；已到仓 绿；已撤回 灰
  bulkOrder: {
    IN_TRANSIT: ['primary', '在途'],
    ARRIVED: ['success', '已到仓'],
    WITHDRAWN: ['info', '已撤回']
  },
  // 散货结算单状态（散货单页签“货款付款状态”列）：未确认 灰；已确认 绿；null → 调用处显示“-”
  bulkSettlement: {
    DRAFT: ['info', '未确认'],
    CONFIRMED: ['success', '已确认']
  },
  // 三单核对：一致 绿；有差异 红；没核对 灰
  docCheckResult: {
    NONE: ['info', '未核对'],
    CONSISTENT: ['success', '一致'],
    DIFF: ['danger', '有差异']
  },
  // 是否商检：HS 编码为空时 null = 待确认（黄），不默认成“否”
  needInspection: { true: ['', '是'], false: ['info', '否'], null: ['warning', '待确认'] },
  // 报关字段：未满 黄；满 绿
  customsField: { true: ['success', '已填齐'], false: ['warning', '未填齐'] },
  // 商品资料完整度（2026-12-03 v1.1）：下采购单前必填的 6 项齐 = 绿；缺 = 黄（这些商品下采购单会被拦）
  dataComplete: { true: ['success', '完整'], false: ['warning', '缺项'] },
  // 提单号的截单状态（第 19 批任务书 §3 开头）：没版本 灰；已提交 绿；待重新提交 黄
  si: {
    NONE: ['info', '未提交'],
    SUBMITTED: ['success', '已提交'],
    NEED_RESUBMIT: ['warning', '待重新提交']
  },
  // 核对结果（装柜明细的 lastCheckDiffQty）：非 0 有差异 红；0 一致 绿；null 实装数空 黄（待核对）
  checkDiff: { true: ['danger', '有差异'], false: ['success', '一致'], null: ['warning', '待核对'] },
  // 报关分组状态（第 20 批 §5 前端第 2 条）：待截单 灰 / 待商检回传 黄 / 可生成 蓝 / 已生成 绿；已过期由调用处传 text（expired=true 时组标黄）
  customsGroup: {
    WAIT_SI: ['info', '待截单'],
    WAIT_INSPECTION: ['warning', '待商检'],
    READY: ['primary', '可生成'],
    GENERATED: ['success', '已生成']
  },
  // 商检单状态：未生成 灰 / 已生成 绿
  inspection: {
    NOT_GENERATED: ['info', '未生成'],
    GENERATED: ['success', '已生成']
  },
  // 报关单行的底账校验（B 区明细 / C 区行）：超底账 红；已回传且没超 绿；没回传 灰（文案由调用处传）
  ledgerCheck: { true: ['danger', '超底账'], false: ['success', '已回传'] },
  // 草稿类型（出运弹窗"草稿生成缺项"分组标明）：正报合同 蓝；买单结算单 黄
  billType: {
    NORMAL: ['primary', '正报合同'],
    BUYOUT: ['warning', '买单结算单']
  }
} satisfies Record<string, StatusItem>

export type JscStatusDomain = keyof typeof JSC_STATUS_MAP
