import type { JscVesselProgressVO } from '@/api/jsc/shipping/vessel'

/**
 * 出运工作台 5 个页签的完成度圆点（03「整体布局」圆点表 + 0 节）。
 * 后端只给事实（JscVesselProgressVO），颜色在这里算：
 *   灰 = 还没轮到，蓝 = 进行中，黄 = 缺信息 / 待处理，红 = 超期，绿 = 完成
 * 同时命中几种按 红 > 黄 > 蓝 > 绿 > 灰 显示。纯函数，不依赖 now 以外的任何运行时状态。
 */
export type DotColor = 'gray' | 'blue' | 'yellow' | 'red' | 'green'
export type WorkbenchTab = 'vessel' | 'loading' | 'customs' | 'voyage' | 'fee'

export const DOT_PRIORITY: DotColor[] = ['red', 'yellow', 'blue', 'green', 'gray']

export const pickByPriority = (colors: DotColor[]): DotColor =>
  DOT_PRIORITY.find((c) => colors.includes(c)) ?? 'gray'

/**
 * 截止时间字符串 → 时间戳；解析不了返回 NaN。
 * 后端口径是 "yyyy-MM-dd HH:mm:ss" 字符串（JscVesselProgressRespVO.Deadlines 已加 @JsonFormat）；
 * 但芋道全局把 LocalDateTime 序列化成毫秒时间戳，嵌套 VO 漏注解时就会给数字——
 * 渲染函数里绝不能抛（12-01 的教训：value.replace 炸了整个 router-view 都切不走），所以数字也接住。
 * 第 20 批 §1 第 9 条：export 出来给本步各面板复用，日期比较一律走它，不许再裸写 new Date(value.replace(...))。
 */
export const toMillis = (value?: string | number | null): number => {
  if (value == null || value === '') return NaN
  if (typeof value === 'number') return value < 1e12 ? value * 1000 : value
  const n = Number(value)
  if (!Number.isNaN(n) && /^\d+$/.test(value.trim())) return n < 1e12 ? n * 1000 : n
  return new Date(value.replace(' ', 'T')).getTime()
}

/** 截止时间对页签 ② 的红：截 VGM / 截港 已过而柜子未核对完；截单已过而截单未提交（或待重新提交） */
const deadlineRed = (
  deadlines: JscVesselProgressVO['deadlines'],
  now: number
): { vgmOrCy: boolean; si: boolean } => {
  const past = (value?: string | number | null) => {
    const ms = toMillis(value)
    return !Number.isNaN(ms) && ms < now
  }
  return {
    vgmOrCy: past(deadlines.vgmDeadline) || past(deadlines.cyDeadline),
    si: past(deadlines.siDeadline)
  }
}

export const vesselDot = (p: JscVesselProgressVO): DotColor => {
  const { tab1 } = p
  // 灰：一个柜子都没有
  if (tab1.containerCount === 0) return pickByPriority(['gray'])
  const colors: DotColor[] = []
  // 黄：提单号/柜号没填，或 5 个截止时间没填
  if (tab1.missingBlOrNoCount > 0 || tab1.missingDeadlineCount > 0) colors.push('yellow')
  // 绿：必填齐、至少一个柜子、所有柜子提单号和柜号都填了
  if (tab1.allBlAndNoFilled && tab1.missingDeadlineCount === 0) colors.push('green')
  // 蓝：有柜子，在补提单号 / 柜号 / 截止时间（没绿也没黄时才是蓝）
  if (!colors.length) colors.push('blue')
  return pickByPriority(colors)
}

export const loadingDot = (p: JscVesselProgressVO, now = Date.now()): DotColor => {
  const { tab2, tab3 } = p
  // 灰：没有任何装货数据
  if (!tab2.hasLoad) return 'gray'
  const colors: DotColor[] = []
  const red = deadlineRed(p.deadlines, now)
  // 红：截 VGM 或截港已过而柜子未核对完成 → 红；截单已过而截单未提交（或待重新提交）→ 红
  //（03 1145 行：还有提单号未提交就红，不看柜子是否已核对完；
  //  提单号为空的柜子按不了截单（03 956 行），不算“未提交”，所以只有“提单号已填且有未提交”才红）
  if (red.vgmOrCy && tab2.waitLoadCount > 0) colors.push('red')
  const hasBl = tab2.blMissingCount < tab2.containerCount
  const allSiSubmitted = tab3.siSubmittedCount > 0 && tab3.siSubmittedCount >= tab3.blCount
  if (red.si && tab3.siNeedResubmitCount > 0) colors.push('red')
  if (red.si && hasBl && !allSiSubmitted) colors.push('red')
  // 黄：有柜子装了货但还没核对完；有柜子提单号或柜号空；截单后首次核对和截单数对不上
  if (tab2.uncheckedLoadedCount > 0 || tab2.blMissingCount > 0 || tab2.siDiffCount > 0) {
    colors.push('yellow')
  }
  // 绿：所有柜子状态 = 待出运
  if (tab2.containerCount > 0 && tab2.readyCount === tab2.containerCount) colors.push('green')
  if (!colors.length) colors.push('blue')
  return pickByPriority(colors)
}

export const customsDot = (p: JscVesselProgressVO, now = Date.now()): DotColor => {
  const { tab2, tab3 } = p
  // 灰：还没提交过截单
  if (tab3.siSubmittedCount === 0 && tab3.siNeedResubmitCount === 0 && tab3.blCount === 0) return 'gray'
  const colors: DotColor[] = []
  // 红：截关时间已过而报关资料未完成
  const customsMs = toMillis(p.deadlines.customsDeadline)
  const customsPast = !Number.isNaN(customsMs) && customsMs < now
  if (customsPast && !tab3.completed) colors.push('red')
  // 黄：待处理（本步只有“待重新提交”和“截单后首次核对对不上”两种事实）
  if (tab3.siNeedResubmitCount > 0 || tab2.siDiffCount > 0) colors.push('yellow')
  // 绿：每个提单号都已提交截单，且报关资料已完成（本步 completed 恒 false，所以③最多到蓝）
  const done = tab3.completed && tab3.blCount > 0 && tab3.siSubmittedCount >= tab3.blCount
  if (done) colors.push('green')
  // 蓝：截单已提交，在报检 / 回传（已完成就不再算蓝）
  else if (tab3.siSubmittedCount > 0) colors.push('blue')
  return pickByPriority(colors)
}

export const voyageDot = (p: JscVesselProgressVO): DotColor => {
  // 灰 未出运 / 蓝 在途 / 黄 已到港 / 绿 已完成
  switch (p.tab4.status) {
    case 'IN_TRANSIT':
      return 'blue'
    case 'ARRIVED':
      return 'yellow'
    case 'COMPLETED':
      return 'green'
    default:
      return 'gray'
  }
}

export const feeDot = (p: JscVesselProgressVO): DotColor => {
  const { tab5 } = p
  // 灰：一张费用单都没有
  if (tab5.feeCount === 0) return 'gray'
  // 绿：所有子付款单已付款
  if (tab5.paidCount >= tab5.feeCount) return 'green'
  // 黄：被退回
  if (tab5.rejectCount > 0) return 'yellow'
  // 蓝：有费用单在录费用中
  return 'blue'
}

export type DotMap = Record<WorkbenchTab, DotColor>

/** 5 个圆点一起算 */
export const calcDots = (p: JscVesselProgressVO | null | undefined, now = Date.now()): DotMap => {
  if (!p) return { vessel: 'gray', loading: 'gray', customs: 'gray', voyage: 'gray', fee: 'gray' }
  return {
    vessel: vesselDot(p),
    loading: loadingDot(p, now),
    customs: customsDot(p, now),
    voyage: voyageDot(p),
    fee: feeDot(p)
  }
}

/** 圆点颜色 → el-tag 的 type（左栏卡片行第四行的小圆点和页签上的圆点共用） */
export const DOT_TAG_TYPE: Record<DotColor, '' | 'info' | 'primary' | 'warning' | 'danger' | 'success'> = {
  gray: 'info',
  blue: 'primary',
  yellow: 'warning',
  red: 'danger',
  green: 'success'
}

export const DOT_LABEL: Record<DotColor, string> = {
  gray: '还没轮到',
  blue: '进行中',
  yellow: '缺信息 / 待处理',
  red: '超期',
  green: '完成'
}

/** 页签顺序（页签栏从左到右） */
export const WORKBENCH_TABS: { key: WorkbenchTab; label: string }[] = [
  { key: 'vessel', label: '船讯与柜子' },
  { key: 'loading', label: '装柜与核对' },
  { key: 'customs', label: '报关' },
  { key: 'voyage', label: '航程与资料' },
  { key: 'fee', label: '费用' }
]

/**
 * 路由 → 默认页签（任务书 §5 前端第 3 条）：按 path 末段去 `entry-` 定默认页签，
 * `workbench → vessel`，其它非法 → vessel；合法 `?tab=` 优先。
 */
export const tabFromRoute = (
  path: string,
  queryTab?: string | null
): WorkbenchTab => {
  if (queryTab && WORKBENCH_TABS.some((t) => t.key === queryTab)) return queryTab as WorkbenchTab
  const last = (path || '').split('/').filter(Boolean).pop() || ''
  const key = last.startsWith('entry-') ? last.slice('entry-'.length) : last
  if (key === 'workbench') return 'vessel'
  return WORKBENCH_TABS.some((t) => t.key === key) ? (key as WorkbenchTab) : 'vessel'
}
