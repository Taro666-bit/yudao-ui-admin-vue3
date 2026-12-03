/**
 * 柜型容量页的 dirty 比对（baseParam.isContainerSpecDirty）：改一个数 → true，改回去 → false
 */
// vitest 没装在项目 node_modules 里（npx 临时拉），类型用这份声明兜底，vue-tsc 才过
/// <reference types="@types/node" />
declare const describe: (name: string, fn: () => void) => void
declare const it: (name: string, fn: () => void) => void
declare const expect: (value: any) => any

import { isContainerSpecDirty } from '../baseParam'
import type { JscContainerSpecVO } from '@/api/jsc/basedata/base-param'

const row = (code: JscContainerSpecVO['code'], over: Partial<JscContainerSpecVO> = {}): JscContainerSpecVO =>
  ({ code, name: code, volume: 33, weight: 28000, tare: 2200, updateTime: null, updater: null, ...over })

const origin = () => [
  row('20GP'),
  row('40GP', { volume: 67, weight: 28000, tare: 3800 }),
  row('40HQ', { volume: 76, weight: 28000, tare: 3900 }),
  row('45HQ', { volume: 85, weight: 28000, tare: 4800 })
]

describe('isContainerSpecDirty', () => {
  it('没改 → false', () => {
    expect(isContainerSpecDirty(origin(), origin())).toBe(false)
  })

  it('改一个数 → true；改回去 → false', () => {
    const current = origin()
    current[1].volume = 76
    expect(isContainerSpecDirty(origin(), current)).toBe(true)
    current[1].volume = 67
    expect(isContainerSpecDirty(origin(), current)).toBe(false)
  })

  it('清空一个数（null / undefined）→ true', () => {
    const current = origin()
    current[2].tare = undefined
    expect(isContainerSpecDirty(origin(), current)).toBe(true)
  })

  it('行数变了 → true', () => {
    expect(isContainerSpecDirty(origin(), origin().slice(0, 3))).toBe(true)
  })

  it('undefined 和没填等价（键不存在）→ false', () => {
    const a = origin()
    const b = origin()
    a[0].volume = undefined
    delete b[0].volume
    expect(isContainerSpecDirty(a, b)).toBe(false)
  })
})
