/**
 * 列表行标黄（03 各档案页“状态与提示”：未绑海外仓 / 缺英文名或信用代码 / 没有收款账户 / 税号子表为空 / 退税风险地区 / 报关字段不全）。
 * 哪些情况标黄是业务规则，由后端判定后放在行的 warnTip 字段里；前端只负责把行染黄并在名称旁说明原因。
 * 用法：el-table 上 :row-class-name="warnRowClassName"，名称列里放 <JscRowWarnTag :tip="row.warnTip" />
 */
export const warnRowClassName = ({ row }: { row: { warnTip?: string } }): string =>
  row.warnTip ? 'jsc-row-warn' : ''

/** 空状态：一行说明 + 一个主按钮（03 〇节“空状态写法统一”）；按钮放在默认插槽里 */
export const JSC_EMPTY_HINT = {
  project: '还没有项目。点【新建】添加第一个项目。',
  shop: '还没有店铺。点【新建】添加，或【导入】现有店铺。',
  warehouse: '还没有海外仓。点【新建】添加，或【导入】。',
  ourHeader: '还没有抬头。点【新建】添加第一条。',
  supplier: '还没有供应商。点【新建】添加，或【导入】现有供应商。',
  serviceProvider: '还没有服务商。点【新建】添加，或【导入】。',
  consignee: '还没有收货人。点【新建】添加。',
  category: '还没有分类。点【新增一级分类】开始。',
  product: '还没有商品。点【新建商品】直接建、点【导入】现有商品，或等选品审批通过后自动出现在这里。',
  selection: '还没有选品记录。点【提交选品】记下第一个想卖的品。',
  replenish: '还没有补货申请。点【提交申请】发起第一张。',
  purchaseOrder: '还没有采购单。点【新建】下第一张，或去「补货申请」转采购单。',
  shipPlan: '没有货好待出的行。等供应商通知货好后，先填货好日期。',
  cargoProgress: '这个项目还没有在途的货。',
  // 出运工作台（第 19 批任务书 §5 前端第 2 条）
  workbench: '还没有船讯。点【新建船讯】录第一条。',
  workbenchFiltered: '没有符合条件的船讯。',
  noVessel: '在左边选一条船讯，或点【新建船讯】。',
  noContainer: '还没有柜子。点【添加柜子】。',
  noProvider: '还没录服务公司。点【添加】。',
  noWaitingCargo: '没有等装柜的货。',
  noContainerLoading: '这条船讯还没有柜子。去「船讯与柜子」页签添加。',
  noArchive: '还没有资料。系统生成的会自动出现在这里，其它的点【上传资料】。',
  customsEmpty: '装柜计划排好后，这里会出现商检单和报关分组。',
  feeEmpty: '这一票还没有费用。拿到费用确认单后点【新建费用】。',
  // 报关页签（第 20 批任务书 §5 前端第 2 条）
  customsNoSi: '截单提交后，这里会出现报关分组。',
  customsNoDecl: '还没有报关单。',
  noDiff: '没有差异。',
  noBuyout: '这票没有买单货。',
  // 第 6 步：合同与付款（03 的 458 / 799 / 1042 / 1058 / 1080 行原文）
  contractNormal: '船讯转出运后，这里会出现合同草稿。',
  contractBuyout: '船讯转出运后，这里会出现结算单草稿。',
  purchasePayment: '没有待付的采购款。',
  subPayment: '没有待回填的物流费用。',
  deposit: '还没有定金流水。点【新建】记第一笔。'
} as const
