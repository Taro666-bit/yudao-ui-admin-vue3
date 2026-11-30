// vitest 没装在项目 node_modules 里（npx 临时拉），类型用这份声明兜底，ts:check 才过
/// <reference types="@types/node" />
declare const describe: (name: string, fn: () => void) => void
declare const it: (name: string, fn: () => void) => void
declare const expect: (value: any) => any

import { toMillis } from './progress'
import {
  buyoutFilledLabel,
  diffTypeLabel,
  groupStatusLabel,
  missingToLabels,
  originLabel,
  planQtyOfItems
} from './declarationDisplay'

describe('toMillis（progress.ts 第 20 批 §1 第 9 条 export 复用）', () => {
  it('"yyyy-MM-dd HH:mm:ss" 字符串可解析', () => {
    expect(toMillis('2026-12-01 08:00:00')).toBe(new Date('2026-12-01T08:00:00').getTime())
  })
  it('"yyyy-MM-dd" 日期可解析', () => {
    expect(toMillis('2026-12-01')).toBe(new Date('2026-12-01').getTime())
  })
  it('毫秒 / 秒时间戳都接住（后端漏 @JsonFormat 时的兜底）', () => {
    expect(toMillis(1700000000000)).toBe(1700000000000)
    expect(toMillis(1700000000)).toBe(1700000000000)
  })
  it('数字字符串也接住', () => {
    expect(toMillis('1700000000')).toBe(1700000000000)
  })
  it('空值 / 乱串 → NaN，绝不抛', () => {
    expect(Number.isNaN(toMillis(null))).toBe(true)
    expect(Number.isNaN(toMillis(undefined))).toBe(true)
    expect(Number.isNaN(toMillis(''))).toBe(true)
    expect(Number.isNaN(toMillis('not-a-date'))).toBe(true)
  })
})

describe('missingToLabels（三项检查缺项 → 一行一条）', () => {
  it('缺项拼 label，tab 有映射', () => {
    const labels = missingToLabels([
      { label: '柜 C1 没填提单号', tab: 'vessel' },
      { label: '提单号 BL-2 还没提交截单', tab: 'loading' }
    ])
    expect(labels).toEqual(['柜 C1 没填提单号', '提单号 BL-2 还没提交截单'])
  })
  it('空数组 / undefined → 空数组', () => {
    expect(missingToLabels([])).toEqual([])
    expect(missingToLabels(undefined)).toEqual([])
  })
})

describe('groupStatusLabel（C 区组状态文案；expired 优先）', () => {
  it('GENERATED 但 expired → 已过期', () => {
    expect(groupStatusLabel('GENERATED', true)).toBe('已过期')
    expect(groupStatusLabel('READY', true)).toBe('已过期')
  })
  it('没过期按状态', () => {
    expect(groupStatusLabel('WAIT_SI', false)).toBe('待截单')
    expect(groupStatusLabel('WAIT_INSPECTION', false)).toBe('待商检')
    expect(groupStatusLabel('READY', false)).toBe('可生成')
    expect(groupStatusLabel('GENERATED', false)).toBe('已生成')
  })
  it('未知状态不抛，原样返回', () => {
    expect(groupStatusLabel('WHAT', false)).toBe('WHAT')
  })
})

describe('diffTypeLabel（D 区差异原因三类）', () => {
  it('SHORT / OVER / OTHER → 少装 / 多装 / 其他', () => {
    expect(diffTypeLabel('SHORT')).toBe('少装')
    expect(diffTypeLabel('OVER')).toBe('多装')
    expect(diffTypeLabel('OTHER')).toBe('其他')
  })
  it('空 / 未知 → -', () => {
    expect(diffTypeLabel(null)).toBe('-')
    expect(diffTypeLabel(undefined)).toBe('-')
    expect(diffTypeLabel('X')).toBe('-')
  })
})

describe('buyoutFilledLabel（E 区买单项是否填齐）', () => {
  it('报关单号和报关方都非空才算填齐', () => {
    expect(buyoutFilledLabel({ blNo: 'BL-1', declNo: 'D1', broker: 'B1' } as any)).toBe(true)
    expect(buyoutFilledLabel({ blNo: 'BL-1', declNo: 'D1', broker: '  ' } as any)).toBe(false)
    expect(buyoutFilledLabel({ blNo: 'BL-1', declNo: null, broker: 'B1' } as any)).toBe(false)
    expect(buyoutFilledLabel({ blNo: 'BL-1', declNo: undefined, broker: undefined } as any)).toBe(false)
  })
})

describe('planQtyOfItems（B 区计划数合计）', () => {
  it('planQty 相加；非法值按 0', () => {
    expect(planQtyOfItems([{ planQty: 300 }, { planQty: 200 }] as any)).toBe(500)
    expect(planQtyOfItems([{ planQty: null }, { planQty: 1.5 }] as any)).toBe(1.5)
    expect(planQtyOfItems([])).toBe(0)
    expect(planQtyOfItems(undefined)).toBe(0)
  })
})

describe('originLabel（C 区境内货源地，v1.1 契约 origin 字段）', () => {
  it('有值原样返回', () => {
    expect(originLabel('宁波')).toBe('宁波')
    expect(originLabel('  广州 ')).toBe('广州')
  })
  it('空 / 非字符串 → -，绝不抛', () => {
    expect(originLabel(null)).toBe('-')
    expect(originLabel(undefined)).toBe('-')
    expect(originLabel('')).toBe('-')
    expect(originLabel('   ')).toBe('-')
    expect(originLabel(123 as any)).toBe('-')
  })
})
