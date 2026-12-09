/**
 * 核对后工作台怎么跟（2026-12-09 v1.28，Taro 拍板 A+C）
 *
 * A：核完这条船最后一个待核对的柜子 → 这条船讯保持选中、右栏原地不动，左栏自动切到「待出运」页签让它继续高亮。
 *    原来的规则（v1.5）是"选中的船讯不在当前列表 → 退回待装柜货物"，核完最后一个柜子整条船挪去「待出运」页签，
 *    页面就整个换成了全公司待装柜清单，看着像"跳走了"。
 * C：首次核对且这是该提单号下最后一个待核对的柜子 → 弹窗【确定】上方先出一行黄色提示。
 *
 * 纯函数单独放一个文件，vitest 直接测（同 checkLimit.ts / progress.ts 的做法）。
 */
import type { JscContainerVO } from '@/api/jsc/shipping/vessel'

/**
 * 核对 / 重新核对成功后，这条船讯要不要跟着切到「待出运」页签。
 * 条件：船讯还没出运、至少一个柜子、所有柜子都是「待出运」。
 * （和 LoadingPanel 里"全部核对完成 → 去出运"绿条同一个口径；重新核对不改柜子状态，这里也返回 true，页面表现一致。）
 */
export const shouldFollowToReady = (vessel?: Pick<JscVesselDetailLike, 'status' | 'containers'> | null): boolean => {
  if (!vessel || vessel.status !== 'NOT_DEPARTED') return false
  const cs = vessel.containers ?? []
  return cs.length > 0 && cs.every((c) => c.status === 'READY')
}

/** shouldFollowToReady 只用到这两个字段 */
interface JscVesselDetailLike {
  status: string
  containers?: Pick<JscContainerVO, 'status'>[] | null
}

/**
 * 核对弹窗要不要出"最后一个待核对柜子"的提前提示（只提醒不拦）。
 * 条件：首次核对（重新核对不显示）、这条船还没出运、同一个提单号下还有别的柜子，且它们都已核对（待出运）。
 * - 同提单号下没有任何别的柜子（这条船就这一个柜子 / 一个提单号一个柜）→ 也算"最后一个"，照样提示：
 *   核完它整条船就全待出运了，一样会切页签。
 * - 同提单号下还有别的待装柜柜子 → 不提示（核完这个船还有活没干，页面不会切）。
 * - 提单号没填的柜子归到"提单号未填"组，按空串比。
 */
export const isLastUncheckedOfBl = (opts: {
  isRecheck: boolean
  vesselStatus?: string | null
  /** 这条船全部柜子（含当前柜） */
  containers: Pick<JscContainerVO, 'id' | 'status' | 'blNo'>[]
  /** 当前柜 id */
  containerId: number
}): boolean => {
  const { isRecheck, vesselStatus, containers, containerId } = opts
  if (isRecheck || vesselStatus !== 'NOT_DEPARTED') return false
  const blNo = containers.find((c) => c.id === containerId)?.blNo ?? ''
  const sameBl = containers.filter((c) => (c.blNo ?? '') === blNo)
  return sameBl.filter((c) => c.status === 'WAIT_LOAD').length === 1
}
/**
 * 核对成功提示语（v1.28）：跟着切了页签就说一声，不让用户以为页面自己乱跳。
 * @param followed true = 页面已经跟着切到「待出运」
 */
export const buildCheckDoneMsg = (opts: {
  isRecheck: boolean
  followed: boolean
  /** 和本次装柜数不一致的行数 */
  diffCount: number
  siNeedResubmit: boolean
}): string => {
  const lines = [opts.isRecheck ? '重新核对已保存' : '核对完成，已转待出运']
  if (opts.followed) lines[0] += '（左栏已切到待出运）'
  if (opts.diffCount) lines.push(`${opts.diffCount} 行和本次装柜数不一致`)
  if (opts.siNeedResubmit) lines.push('这个提单号的截单已回到“待重新提交”，请【重新提交截单】')
  return lines.join('；')
}
