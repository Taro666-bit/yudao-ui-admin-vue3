// vitest 没装在项目 node_modules 里（npx 临时拉），类型用这份声明兜底，ts:check 才过
/// <reference types="@types/node" />
declare const describe: (name: string, fn: () => void) => void
declare const it: ((name: string, fn: () => void) => void) & {
  each: (cases: ReadonlyArray<ReadonlyArray<unknown>>) => (name: string, fn: (...args: any[]) => void) => void
}
declare const expect: (value: any) => any

import type { JscVesselProgressVO } from '@/api/jsc/shipping/vessel'
import {
  calcDots,
  customsDot,
  feeDot,
  loadingDot,
  pickByPriority,
  tabFromRoute,
  vesselDot,
  voyageDot
} from './progress'

const NOW = new Date('2026-11-30T10:00:00').getTime()
const FUTURE = '2026-12-08 18:00:00'
const PAST = '2026-11-20 18:00:00'

const base = (over: Partial<JscVesselProgressVO> = {}): JscVesselProgressVO => ({
  vesselId: 1,
  status: 'NOT_DEPARTED',
  deadlines: { openTime: null, siDeadline: null, vgmDeadline: null, cyDeadline: null, customsDeadline: null },
  tab1: { containerCount: 0, missingBlOrNoCount: 0, missingDeadlineCount: 0, allBlAndNoFilled: false },
  tab2: {
    hasLoad: false,
    containerCount: 0,
    waitLoadCount: 0,
    readyCount: 0,
    frozenCount: 0,
    uncheckedLoadedCount: 0,
    blMissingCount: 0,
    siDiffCount: 0
  },
  tab3: { siSubmittedCount: 0, siNeedResubmitCount: 0, blCount: 0, completed: false },
  tab4: { status: 'NOT_DEPARTED' },
  tab5: { feeCount: 0, paidCount: 0, rejectCount: 0, editingCount: 0 },
  archive: { total: 0, uploaded: 0 },
  ...over
})

describe('pickByPriority', () => {
  it('红 > 黄 > 蓝 > 绿 > 灰', () => {
    expect(pickByPriority(['green', 'blue', 'gray'])).toBe('blue')
    expect(pickByPriority(['green', 'gray'])).toBe('green')
    expect(pickByPriority(['yellow', 'blue'])).toBe('yellow')
    expect(pickByPriority(['red', 'yellow'])).toBe('red')
    expect(pickByPriority([])).toBe('gray')
  })
})

describe('vesselDot（① 船讯与柜子）', () => {
  it('一个柜子都没有 → 灰', () => {
    expect(vesselDot(base())).toBe('gray')
  })
  it('有柜子，在补提单号 / 柜号 / 截止时间 → 蓝', () => {
    expect(
      vesselDot(
        base({
          tab1: { containerCount: 2, missingBlOrNoCount: 0, missingDeadlineCount: 0, allBlAndNoFilled: false }
        })
      )
    ).toBe('blue')
  })
  it('提单号/柜号没填 → 黄', () => {
    expect(
      vesselDot(
        base({
          tab1: { containerCount: 2, missingBlOrNoCount: 1, missingDeadlineCount: 0, allBlAndNoFilled: false }
        })
      )
    ).toBe('yellow')
  })
  it('截单时间没填 → 黄（v1.7 只看截单）', () => {
    expect(
      vesselDot(
        base({
          tab1: { containerCount: 2, missingBlOrNoCount: 0, missingDeadlineCount: 1, allBlAndNoFilled: true }
        })
      )
    ).toBe('yellow')
  })
  it('必填齐、所有柜子提单号和柜号都填了 → 绿', () => {
    expect(
      vesselDot(
        base({
          tab1: { containerCount: 2, missingBlOrNoCount: 0, missingDeadlineCount: 0, allBlAndNoFilled: true }
        })
      )
    ).toBe('green')
  })
})

describe('loadingDot（② 装柜与核对）', () => {
  it('没有任何装货数据 → 灰', () => {
    expect(loadingDot(base(), NOW)).toBe('gray')
    expect(
      loadingDot(base({ tab2: { ...base().tab2, hasLoad: false, containerCount: 2 } }), NOW)
    ).toBe('gray')
  })
  it('有柜子在装、在核对，还没核对完 → 蓝', () => {
    expect(
      loadingDot(base({ tab2: { ...base().tab2, hasLoad: true, containerCount: 2, waitLoadCount: 1, readyCount: 1 } }), NOW)
    ).toBe('blue')
  })
  it('有柜子装了货但还没核对完 → 黄', () => {
    expect(
      loadingDot(base({ tab2: { ...base().tab2, hasLoad: true, containerCount: 1, waitLoadCount: 1, uncheckedLoadedCount: 1 } }), NOW)
    ).toBe('yellow')
  })
  it('有柜子提单号空 → 黄', () => {
    expect(
      loadingDot(base({ tab2: { ...base().tab2, hasLoad: true, containerCount: 1, blMissingCount: 1 } }), NOW)
    ).toBe('yellow')
  })
  it('截单后首次核对和截单数对不上 → 黄', () => {
    expect(
      loadingDot(base({ tab2: { ...base().tab2, hasLoad: true, containerCount: 1, readyCount: 1, siDiffCount: 2 } }), NOW)
    ).toBe('yellow')
  })
  it('截 VGM 已过 → 不红（v1.7 只看截单）', () => {
    const p = base({
      deadlines: { ...base().deadlines, vgmDeadline: PAST },
      tab2: { ...base().tab2, hasLoad: true, containerCount: 2, waitLoadCount: 1, readyCount: 1 }
    })
    expect(loadingDot(p, NOW)).not.toBe('red')
  })
  it('截港已过 → 不红（v1.7 只看截单）', () => {
    const p = base({
      deadlines: { ...base().deadlines, cyDeadline: PAST },
      tab2: { ...base().tab2, hasLoad: true, containerCount: 1, waitLoadCount: 1 }
    })
    expect(loadingDot(p, NOW)).not.toBe('red')
  })
  it('只填截 VGM 过期、截单未过 → loadingDot 不红', () => {
    const p = base({
      deadlines: { ...base().deadlines, vgmDeadline: PAST, siDeadline: FUTURE },
      tab2: { ...base().tab2, hasLoad: true, containerCount: 2, waitLoadCount: 1, readyCount: 1 },
      tab3: { siSubmittedCount: 1, siNeedResubmitCount: 0, blCount: 1, completed: false }
    })
    expect(loadingDot(p, NOW)).not.toBe('red')
  })
  it('截单已过而截单未提交 → 红', () => {
    const p = base({
      deadlines: { ...base().deadlines, siDeadline: PAST },
      tab2: { ...base().tab2, hasLoad: true, containerCount: 1, readyCount: 1, blMissingCount: 0 },
      tab3: { siSubmittedCount: 0, siNeedResubmitCount: 0, blCount: 1, completed: false }
    })
    expect(loadingDot(p, NOW)).toBe('red')
  })
  it('截单已过、提单号全空 → 不按截单标红（提单号空按不了截单，由黄提示）', () => {
    const p = base({
      deadlines: { ...base().deadlines, siDeadline: PAST },
      tab2: { ...base().tab2, hasLoad: true, containerCount: 1, waitLoadCount: 1, blMissingCount: 1 }
    })
    expect(loadingDot(p, NOW)).toBe('yellow')
  })
  it('截单已过、全部提单号都已提交 → 不红', () => {
    const p = base({
      deadlines: { ...base().deadlines, siDeadline: PAST },
      tab2: { ...base().tab2, hasLoad: true, containerCount: 1, readyCount: 1, blMissingCount: 0 },
      tab3: { siSubmittedCount: 1, siNeedResubmitCount: 0, blCount: 1, completed: false }
    })
    expect(loadingDot(p, NOW)).toBe('green')
  })
  it('截单已过、截单待重新提交 → 红', () => {
    const p = base({
      deadlines: { ...base().deadlines, siDeadline: PAST },
      tab2: { ...base().tab2, hasLoad: true, containerCount: 1, readyCount: 1, blMissingCount: 0 },
      tab3: { siSubmittedCount: 0, siNeedResubmitCount: 1, blCount: 1, completed: false }
    })
    expect(loadingDot(p, NOW)).toBe('red')
  })
  it('所有柜子状态 = 待出运 → 绿（截止时间都没过）', () => {
    const p = base({
      deadlines: { ...base().deadlines, siDeadline: FUTURE },
      tab2: { ...base().tab2, hasLoad: true, containerCount: 2, readyCount: 2 }
    })
    expect(loadingDot(p, NOW)).toBe('green')
  })
})

describe('customsDot（③ 报关）', () => {
  it('还没提交过截单 → 灰', () => {
    expect(customsDot(base(), NOW)).toBe('gray')
  })
  it('截单已提交，在报检 / 回传 → 蓝（本步 completed 恒 false，最多到蓝）', () => {
    const p = base({
      tab3: { siSubmittedCount: 1, siNeedResubmitCount: 0, blCount: 1, completed: false }
    })
    expect(customsDot(p, NOW)).toBe('blue')
  })
  it('待重新提交 → 黄', () => {
    const p = base({
      tab3: { siSubmittedCount: 0, siNeedResubmitCount: 1, blCount: 1, completed: false }
    })
    expect(customsDot(p, NOW)).toBe('yellow')
  })
  it('截单后首次核对对不上 → 黄', () => {
    const p = base({
      tab2: { ...base().tab2, hasLoad: true, containerCount: 1, siDiffCount: 1 },
      tab3: { siSubmittedCount: 1, siNeedResubmitCount: 0, blCount: 1, completed: false }
    })
    expect(customsDot(p, NOW)).toBe('yellow')
  })
  it('截关时间已过而报关资料未完成 → 不红（v1.7 不按截关标红）', () => {
    const p = base({
      deadlines: { ...base().deadlines, customsDeadline: PAST },
      tab3: { siSubmittedCount: 1, siNeedResubmitCount: 0, blCount: 1, completed: false }
    })
    expect(customsDot(p, NOW)).not.toBe('red')
  })
  it('completed 为 true 且都提交了 → 绿（第 5 步才会出现）', () => {
    const p = base({
      tab3: { siSubmittedCount: 2, siNeedResubmitCount: 0, blCount: 2, completed: true }
    })
    expect(customsDot(p, NOW)).toBe('green')
  })
  // ─── 12-01 回归：后端嵌套 VO 漏 @JsonFormat 时 deadlines 是毫秒时间戳，渲染函数不许抛 ───
  // 背景：JscVesselProgressRespVO.Deadlines 内部类没加 @JsonFormat，芋道全局把 LocalDateTime 序列化成时间戳，
  //       past() 对数字调 .replace() 抛 TypeError → Vue 渲染中断 → router-view 再也切不走（Taro 报"页面回不去"）。
  it('【回归】截止时间是毫秒时间戳（后端漏注解）→ 不抛，按时间戳算红', () => {
    const pastTs = new Date('2026-11-20T18:00:00').getTime()
    const futureTs = new Date('2026-12-08T18:00:00').getTime()
    // 截单已过 + 提单号已填未提交 → ② 红（v1.7：只看截单；blMissingCount 必须为 0，提单号空按不了截单不给红）
    const p = base({
      deadlines: { ...base().deadlines, siDeadline: pastTs },
      tab2: { ...base().tab2, hasLoad: true, containerCount: 1, waitLoadCount: 1, blMissingCount: 0 },
      // ③ 灰的条件是"没提交过截单且没提单号"（优先于红），所以给 blCount=1 让它往下走（v1.7 最多蓝）
      tab3: { siSubmittedCount: 0, siNeedResubmitCount: 0, blCount: 1, completed: false }
    })
    expect(() => calcDots(p, NOW)).not.toThrow()
    expect(loadingDot(p, NOW)).toBe('red')
    expect(customsDot(p, NOW)).not.toBe('red')
    // 未来的时间戳不标红
    const ok = base({ deadlines: { ...base().deadlines, siDeadline: futureTs, vgmDeadline: futureTs } })
    expect(loadingDot(ok, NOW)).toBe('gray')
  })
  it('【回归】截止时间是秒级时间戳 / 空串 / undefined → 都不抛', () => {
    const secTs = Math.floor(new Date('2026-11-20T18:00:00').getTime() / 1000)
    const p = base({ deadlines: { siDeadline: secTs as unknown as string, vgmDeadline: '', cyDeadline: undefined } as never })
    expect(() => calcDots(p, NOW)).not.toThrow()
  })
})

describe('voyageDot（④ 航程与资料）', () => {
  it.each([
    ['NOT_DEPARTED', 'gray'],
    ['IN_TRANSIT', 'blue'],
    ['ARRIVED', 'yellow'],
    ['COMPLETED', 'green']
  ] as const)('%s → %s', (status, color) => {
    expect(voyageDot(base({ tab4: { status } }))).toBe(color)
  })
})

describe('feeDot（⑤ 费用）', () => {
  it('一张费用单都没有 → 灰', () => {
    expect(feeDot(base())).toBe('gray')
  })
  it('有费用单在录费用中 → 蓝', () => {
    expect(feeDot(base({ tab5: { feeCount: 2, paidCount: 0, rejectCount: 0, editingCount: 0 } }))).toBe('blue')
  })
  it('被退回 → 黄', () => {
    expect(feeDot(base({ tab5: { feeCount: 2, paidCount: 0, rejectCount: 1, editingCount: 0 } }))).toBe('yellow')
  })
  it('所有子付款单已付款 → 绿', () => {
    expect(feeDot(base({ tab5: { feeCount: 2, paidCount: 2, rejectCount: 0, editingCount: 0 } }))).toBe('green')
  })
})

describe('calcDots', () => {
  it('没有船讯 → 5 个灰', () => {
    expect(calcDots(null)).toEqual({ vessel: 'gray', loading: 'gray', customs: 'gray', voyage: 'gray', fee: 'gray' })
  })
  it('返回 5 个页签的颜色', () => {
    const dots = calcDots(base(), NOW)
    expect(Object.keys(dots).sort()).toEqual(['customs', 'fee', 'loading', 'vessel', 'voyage'])
  })
})

describe('tabFromRoute', () => {
  it('workbench → vessel', () => {
    expect(tabFromRoute('/jsc/shipping/workbench')).toBe('vessel')
  })
  it('entry-* 去掉前缀', () => {
    expect(tabFromRoute('/jsc/logistics/entry-loading')).toBe('loading')
    expect(tabFromRoute('/jsc/logistics/entry-customs')).toBe('customs')
    expect(tabFromRoute('/jsc/logistics/entry-voyage')).toBe('voyage')
    expect(tabFromRoute('/jsc/logistics/entry-fee')).toBe('fee')
    expect(tabFromRoute('/jsc/logistics/entry-vessel')).toBe('vessel')
  })
  it('非法 → vessel', () => {
    expect(tabFromRoute('/jsc/logistics/whatever')).toBe('vessel')
    expect(tabFromRoute('')).toBe('vessel')
  })
  it('合法 ?tab= 优先', () => {
    expect(tabFromRoute('/jsc/logistics/entry-vessel', 'customs')).toBe('customs')
    expect(tabFromRoute('/jsc/logistics/entry-fee', 'bogus')).toBe('fee')
  })
})
