// vitest 没装在项目 node_modules 里（npx 临时拉），类型用这份声明兜底，ts:check 才过
/// <reference types="@types/node" />
declare const describe: (name: string, fn: () => void) => void
declare const it: (name: string, fn: () => void) => void
declare const expect: (value: any) => any

import { buildCheckDoneMsg, isLastUncheckedOfBl, shouldFollowToReady } from './checkFollow'

type C = { id: number; status: 'WAIT_LOAD' | 'READY'; blNo?: string | null }
const c = (id: number, status: C['status'], blNo?: string | null): C => ({ id, status, blNo })
const vessel = (status: string, containers: C[]) => ({ status, containers })

// ======================== A：核对后要不要跟着切「待出运」 ========================
describe('shouldFollowToReady：核完最后一个柜子才跟', () => {
  it('没出运 + 全部柜子待出运 → 跟', () => {
    expect(shouldFollowToReady(vessel('NOT_DEPARTED', [c(1, 'READY')]))).toBe(true)
    expect(shouldFollowToReady(vessel('NOT_DEPARTED', [c(1, 'READY'), c(2, 'READY')]))).toBe(true)
  })

  it('还有柜子待装柜 → 不跟（船还留在「待装柜」页签）', () => {
    expect(shouldFollowToReady(vessel('NOT_DEPARTED', [c(1, 'READY'), c(2, 'WAIT_LOAD')]))).toBe(false)
  })

  it('一个柜子都没有 / 已出运 / 没传 → 不跟', () => {
    expect(shouldFollowToReady(vessel('NOT_DEPARTED', []))).toBe(false)
    expect(shouldFollowToReady(vessel('IN_TRANSIT', [c(1, 'READY')]))).toBe(false)
    expect(shouldFollowToReady(null)).toBe(false)
    expect(shouldFollowToReady(undefined)).toBe(false)
  })
})

// ======================== C：是不是最后一个待核对柜子 ========================
describe('isLastUncheckedOfBl：弹窗提前提示', () => {
  it('首次核对：同提单号下只有它自己待装柜 → 提示', () => {
    expect(
      isLastUncheckedOfBl({
        isRecheck: false,
        vesselStatus: 'NOT_DEPARTED',
        containers: [c(1, 'READY', 'BL1'), c(2, 'WAIT_LOAD', 'BL1')],
        containerId: 2
      })
    ).toBe(true)
  })

  it('首次核对：这条船就它一个柜子 → 提示（核完整条船就全待出运）', () => {
    expect(
      isLastUncheckedOfBl({
        isRecheck: false,
        vesselStatus: 'NOT_DEPARTED',
        containers: [c(1, 'WAIT_LOAD', 'BL1')],
        containerId: 1
      })
    ).toBe(true)
  })

  it('同提单号下还有别的待装柜柜子 → 不提示', () => {
    expect(
      isLastUncheckedOfBl({
        isRecheck: false,
        vesselStatus: 'NOT_DEPARTED',
        containers: [c(1, 'WAIT_LOAD', 'BL1'), c(2, 'WAIT_LOAD', 'BL1')],
        containerId: 1
      })
    ).toBe(false)
  })

  it('按提单号分组：别的提单号下还有待装柜柜子，不影响本提单号是"最后一个"', () => {
    expect(
      isLastUncheckedOfBl({
        isRecheck: false,
        vesselStatus: 'NOT_DEPARTED',
        containers: [c(1, 'WAIT_LOAD', 'BL1'), c(2, 'WAIT_LOAD', 'BL2'), c(3, 'READY', 'BL2')],
        containerId: 1
      })
    ).toBe(true)
  })

  it('提单号没填的柜子归到同一组（按空串比）', () => {
    expect(
      isLastUncheckedOfBl({
        isRecheck: false,
        vesselStatus: 'NOT_DEPARTED',
        containers: [c(1, 'READY', null), c(2, 'WAIT_LOAD', undefined), c(3, 'WAIT_LOAD', 'BL9')],
        containerId: 2
      })
    ).toBe(true)
  })

  it('重新核对 → 不提示（柜子本来就是待出运，页面不会切）', () => {
    expect(
      isLastUncheckedOfBl({
        isRecheck: true,
        vesselStatus: 'NOT_DEPARTED',
        containers: [c(1, 'READY', 'BL1')],
        containerId: 1
      })
    ).toBe(false)
  })

  it('船已出运 → 不提示', () => {
    expect(
      isLastUncheckedOfBl({
        isRecheck: false,
        vesselStatus: 'IN_TRANSIT',
        containers: [c(1, 'WAIT_LOAD', 'BL1')],
        containerId: 1
      })
    ).toBe(false)
  })
})

// ======================== 提示语 ========================
describe('buildCheckDoneMsg：跟着切了页签要说一声', () => {
  it('首次核对 + 跟了 → 带「左栏已切到待出运」', () => {
    expect(buildCheckDoneMsg({ isRecheck: false, followed: true, diffCount: 0, siNeedResubmit: false })).toBe(
      '核对完成，已转待出运（左栏已切到待出运）'
    )
  })

  it('首次核对 + 没跟 → 和原来一样', () => {
    expect(buildCheckDoneMsg({ isRecheck: false, followed: false, diffCount: 0, siNeedResubmit: false })).toBe(
      '核对完成，已转待出运'
    )
  })

  it('有差异行 / 截单要重提 → 接在后面', () => {
    expect(buildCheckDoneMsg({ isRecheck: false, followed: true, diffCount: 2, siNeedResubmit: true })).toBe(
      '核对完成，已转待出运（左栏已切到待出运）；2 行和本次装柜数不一致；这个提单号的截单已回到“待重新提交”，请【重新提交截单】'
    )
  })

  it('重新核对 + 跟了（重新核对不改柜子状态，全待出运时页面同样跟着切）', () => {
    expect(buildCheckDoneMsg({ isRecheck: true, followed: true, diffCount: 0, siNeedResubmit: false })).toBe(
      '重新核对已保存（左栏已切到待出运）'
    )
  })
})
