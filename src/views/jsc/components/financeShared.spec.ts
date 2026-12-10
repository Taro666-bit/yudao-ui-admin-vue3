// vitest 没装在项目 node_modules 里（npx 临时拉），类型用这份声明兜底，ts:check 才过
/// <reference types="@types/node" />
declare const describe: (name: string, fn: () => void) => void
declare const it: ((name: string, fn: () => void) => void) & {
  each: (cases: ReadonlyArray<ReadonlyArray<unknown>>) => (name: string, fn: (...args: any[]) => void) => void
}
declare const expect: (value: any) => any

import {
  MISSING_TYPE_OPTIONS,
  contractConfirmText,
  declNoDisplay,
  isOverdue,
  missingLabelsOf,
  paymentSourceText
} from './financeShared'
import { formatAmount } from './format'

// 2026-12-01 10:00:00 本地时间
const NOW = new Date(2026, 11, 1, 10, 0, 0).getTime()

describe('isOverdue（逾期判断）', () => {
  it('UNPAID 且到期日已过 → true', () => {
    expect(isOverdue('2026-11-30', 'UNPAID', NOW)).toBe(true)
    expect(isOverdue('2026-11-01', 'UNPAID', NOW)).toBe(true)
  })
  it('到期日是今天 / 还没到 → false', () => {
    expect(isOverdue('2026-12-01', 'UNPAID', NOW)).toBe(false)
    expect(isOverdue('2026-12-31', 'UNPAID', NOW)).toBe(false)
  })
  it('不是 UNPAID → false（status = undefined 也一样）', () => {
    expect(isOverdue('2026-11-30', 'PAID', NOW)).toBe(false)
    expect(isOverdue('2026-11-30', null, NOW)).toBe(false)
    expect(isOverdue('2026-11-30', undefined, NOW)).toBe(false)
  })
  it('到期日是数字时间戳也能比（后端漏 @JsonFormat 兜底）', () => {
    // 2026-11-30 00:00:00 本地时间的毫秒值
    expect(isOverdue(new Date(2026, 10, 30, 0, 0, 0).getTime(), 'UNPAID', NOW)).toBe(true)
    // 2026-12-25 00:00:00
    expect(isOverdue(new Date(2026, 11, 25, 0, 0, 0).getTime(), 'UNPAID', NOW)).toBe(false)
    // 秒级时间戳（< 1e12，toMillis × 1000）
    expect(isOverdue(Math.floor(new Date(2026, 10, 30, 0, 0, 0).getTime() / 1000), 'UNPAID', NOW)).toBe(true)
  })
  it('到期日空 / 解析不了 → false（渲染容错）', () => {
    expect(isOverdue(null, 'UNPAID', NOW)).toBe(false)
    expect(isOverdue('', 'UNPAID', NOW)).toBe(false)
    expect(isOverdue('不是日期', 'UNPAID', NOW)).toBe(false)
  })
})

describe('缺项标签映射', () => {
  it('两种缺项都翻译', () => {
    expect(missingLabelsOf(['INVOICE_TITLE'])).toEqual(['缺开票抬头'])
    expect(missingLabelsOf(['CN_NAME'])).toEqual(['缺中文品名'])
    expect(missingLabelsOf(['INVOICE_TITLE', 'CN_NAME'])).toEqual(['缺开票抬头', '缺中文品名'])
  })
  it('空 / 未知代码 → 空数组', () => {
    expect(missingLabelsOf([])).toEqual([])
    expect(missingLabelsOf(null)).toEqual([])
    expect(missingLabelsOf(['UNKNOWN'])).toEqual([])
  })
  it('筛选三选一（全部 / 缺开票抬头 / 缺中文品名）', () => {
    expect(MISSING_TYPE_OPTIONS.map((o) => o.label)).toEqual(['全部', '缺开票抬头', '缺中文品名'])
    expect(MISSING_TYPE_OPTIONS.map((o) => o.value)).toEqual(['', 'INVOICE_TITLE', 'CN_NAME'])
  })
})

describe('contractConfirmText（确认框文案）', () => {
  it('“起算日 X 年 X 月 X 日，到期日 X 年 X 月 X 日”，不带前导零（评审 A1）', () => {
    expect(contractConfirmText('2026-12-01', '2026-12-31')).toBe('起算日 2026 年 12 月 1 日，到期日 2026 年 12 月 31 日')
    expect(contractConfirmText('2026-12-25', '2027-01-05')).toBe('起算日 2026 年 12 月 25 日，到期日 2027 年 1 月 5 日')
  })
  it('空日期 → “-”，不抛异常', () => {
    expect(contractConfirmText(null, undefined)).toBe('起算日 -，到期日 -')
    expect(contractConfirmText('bad', '')).toBe('起算日 bad，到期日 -')
  })
})

describe('paymentSourceText（付款单来源文案）', () => {
  it('直发来源优先（v1.32 前叫“散货结算单”）', () => {
    expect(paymentSourceText('NORMAL', 'BULK')).toBe('直发结算单')
    expect(paymentSourceText('BUYOUT', 'BULK')).toBe('直发结算单')
    expect(paymentSourceText(null, 'BULK')).toBe('直发结算单')
  })
  it('转出运来源按单据类型（billType 空按正报）', () => {
    expect(paymentSourceText('NORMAL', 'DEPART')).toBe('正报合同')
    expect(paymentSourceText('BUYOUT', 'DEPART')).toBe('买单结算单')
    expect(paymentSourceText(null, null)).toBe('正报合同')
    expect(paymentSourceText(null, 'CONTRACT')).toBe('正报合同')
  })
})

describe('declNoDisplay（报关单号列）', () => {
  it('HKC 开头 → 灰 + 悬停提示', () => {
    const r = declNoDisplay('HKC-20261101')
    expect(r.text).toBe('HKC-20261101')
    expect(r.gray).toBe(true)
    expect(r.tip).toBe('海关报关单号未回填')
  })
  it('已回填的海关单号 → 正常显示', () => {
    const r = declNoDisplay('123456789, 987654321')
    expect(r.text).toBe('123456789, 987654321')
    expect(r.gray).toBe(false)
    expect(r.tip).toBeUndefined()
  })
  it('空 → “-”', () => {
    expect(declNoDisplay(null).text).toBe('-')
    expect(declNoDisplay('').gray).toBe(true)
  })
  it('直发来源显示“货代直发”（后端 declNosOf 给的文字），不标灰', () => {
    const r = declNoDisplay('货代直发')
    expect(r.text).toBe('货代直发')
    expect(r.gray).toBe(false)
  })
})

describe('formatAmount（金额显示，评审 B11 / B12）', () => {
  it('千分位 + 2 位小数', () => {
    expect(formatAmount(1234567.891)).toBe('1,234,567.89')
    expect(formatAmount(7560)).toBe('7,560.00')
    expect(formatAmount(0.5)).toBe('0.50')
  })
  it('0 → “0.00”（0 不是空）', () => {
    expect(formatAmount(0)).toBe('0.00')
  })
  it('null / undefined / 空串 → “—”', () => {
    expect(formatAmount(null)).toBe('—')
    expect(formatAmount(undefined)).toBe('—')
    expect(formatAmount('')).toBe('—')
  })
  it('非数字字符串 → “—”（不抛异常）', () => {
    expect(formatAmount('abc')).toBe('—')
    expect(formatAmount('12.5')).toBe('12.50')
  })
  it('负数带千分位（定金抵扣流水）', () => {
    expect(formatAmount(-1234.5)).toBe('-1,234.50')
  })
})
