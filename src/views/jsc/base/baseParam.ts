/**
 * 基础参数页面的纯函数（2026-12-03 v1.6）：不碰 DOM、不发请求，方便单测。
 * 页面：柜型容量（行内编辑 + dirty 比对）、清关资料（上移下移）、利润参数（站点下拉文案）。
 */
import type { JscContainerSpecVO, JscProfitSiteVO } from '@/api/jsc/basedata/base-param'

/** 数值比较：null / undefined 视为相等（都 = 没填） */
const sameNum = (a?: number | null, b?: number | null) => (a ?? null) === (b ?? null)

/**
 * 柜型容量有没有改动（和接口返回的原始值比对）。
 * 只比 volume / weight / tare 三个可编辑列；code / name 是固定标识不参与。
 */
export const isContainerSpecDirty = (origin: JscContainerSpecVO[], current: JscContainerSpecVO[]): boolean => {
  if (origin.length !== current.length) return true
  return current.some((row, i) => {
    const o = origin[i]
    if (!o || o.code !== row.code) return true
    return !sameNum(o.volume, row.volume) || !sameNum(o.weight, row.weight) || !sameNum(o.tare, row.tare)
  })
}

/**
 * 列表项上移 / 下移（清关资料排序用）。dir = -1 上移、1 下移；到边界原样返回（新数组）。
 * 返回新数组，不改入参。
 */
export const moveItem = <T>(list: T[], from: number, dir: -1 | 1): T[] => {
  const to = from + dir
  if (from < 0 || from >= list.length || to < 0 || to >= list.length) return [...list]
  const next = [...list]
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  return next
}

/** 利润参数弹窗站点下拉的选项文案：国家名 · 平台名（已配置 / 未配置） */
export const formatSiteLabel = (site: JscProfitSiteVO): string =>
  `${site.countryName} · ${site.platformName}（${site.configured ? '已配置' : '未配置'}）`
