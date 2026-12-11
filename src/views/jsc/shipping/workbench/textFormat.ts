import { useClipboard } from '@vueuse/core'
import type { JscWaitingCargoGroupVO } from '@/api/jsc/shipping/container'
import type { JscContainerDetailVO } from '@/api/jsc/shipping/container'

/**
 * 复制文本到剪贴板，返回是否成功（照 infra/file 的写法：先看 isSupported，copy 后看 copied）。
 * legacy: true → 内网 http（非安全上下文）下也复制得了。
 */
export const useCopyText = () => {
  const { copy, copied, isSupported } = useClipboard({ legacy: true })
  const copyText = async (text: string): Promise<boolean> => {
    if (!isSupported.value) return false
    await copy(text)
    return !!copied.value
  }
  return { copyText }
}

/**
 * 货物清单 / 装柜清单的文本排版（纯函数，发微信用）。
 * 03 的“货物清单弹窗”：一个 SKU 一行、不分供应商；末尾合计总体积、总重量。
 * 03 的“装柜清单弹窗”：一个柜子 × 一个供应商 = 一份，内容 = 整柜完整装柜顺序表 + “贵司”标注。
 */

const num = (value: number | null | undefined): string => {
  if (value == null || Number.isNaN(Number(value))) return '-'
  return Number(value).toLocaleString('en-US', { maximumFractionDigits: 4 })
}

const pad = (text: string, width: number): string => {
  // 中文按 2 个宽度算，让表格在等宽 / 微信里都能对齐
  let len = 0
  for (const ch of text) len += ch.charCodeAt(0) > 0xff ? 2 : 1
  return len >= width ? text + '  ' : text + ' '.repeat(width - len + 2)
}

const widths = (rows: string[][]): number[] => {
  const w = rows[0].map(() => 0)
  rows.forEach((r) => r.forEach((cell, i) => (w[i] = Math.max(w[i], [...cell].reduce((n, ch) => n + (ch.charCodeAt(0) > 0xff ? 2 : 1), 0)))))
  return w
}

const table = (header: string[], rows: string[][]): string => {
  const w = widths([header, ...rows])
  return [header, ...rows].map((r) => r.map((cell, i) => pad(cell, w[i])).join('')).join('\n')
}

/** 合并同一 SKU（不分供应商）：待装柜数 / 体积合计 / 重量合计相加 */
export type CargoListRow = {
  sku: string
  name: string
  waitLoadQty: number
  unitVolume: number | null
  unitGrossWeight: number | null
  volumeTotal: number | null
  weightTotal: number | null
  /** 体积是估算的（商品没填外箱尺寸；2026-12-03 v1.1） */
  volumeEstimated?: boolean
}

export const mergeCargoBySku = (rows: JscWaitingCargoGroupVO['rows']): CargoListRow[] => {
  const map = new Map<string, CargoListRow>()
  rows.forEach((r) => {
    const key = r.productSku || ''
    const hit = map.get(key)
    if (hit) {
      hit.waitLoadQty += r.waitLoadQty || 0
      if (hit.volumeTotal != null || r.volumeTotal != null) hit.volumeTotal = (hit.volumeTotal ?? 0) + (r.volumeTotal ?? 0)
      if (hit.weightTotal != null || r.weightTotal != null) hit.weightTotal = (hit.weightTotal ?? 0) + (r.weightTotal ?? 0)
      hit.volumeEstimated = hit.volumeEstimated || !!r.volumeEstimated
    } else {
      map.set(key, {
        sku: key,
        name: r.productName || '',
        waitLoadQty: r.waitLoadQty || 0,
        unitVolume: r.unitVolume ?? null,
        unitGrossWeight: r.unitGrossWeight ?? null,
        volumeTotal: r.volumeTotal ?? null,
        weightTotal: r.weightTotal ?? null,
        volumeEstimated: !!r.volumeEstimated
      })
    }
  })
  return [...map.values()]
}

/** 货物清单（询价用）：目的国家 → 一个 SKU 一行 → 合计总体积、总重量；估算的体积后面带 ≈。title 是国家名（v1.33 前是仓名） */
export const formatCargoList = (
  title: string,
  rows: CargoListRow[],
  totals: { volumeTotal: number | null; weightTotal: number | null }
): string => {
  if (!rows.length) return `【货物清单】${title}\n（没有等装柜的货）`
  const body = table(
    ['SKU', '品名', '待装柜数', '单件体积', '单件毛重', '体积合计', '重量合计'],
    rows.map((r) => [
      r.sku,
      r.name,
      num(r.waitLoadQty),
      num(r.unitVolume),
      num(r.unitGrossWeight),
      r.volumeEstimated ? `${num(r.volumeTotal)}≈` : num(r.volumeTotal),
      num(r.weightTotal)
    ])
  )
  const estimated = rows.filter((r) => r.volumeEstimated).length
  return [
    `【货物清单】${title}`,
    body,
    `合计：体积 ${num(totals.volumeTotal)} m³，重量 ${num(totals.weightTotal)} kg`,
    ...(estimated ? [`注：${estimated} 行体积带 ≈ 是按单件体积估的（商品没填外箱尺寸）`] : [])
  ].join('\n')
}

/**
 * 装柜清单（发给某个供应商）：整柜完整装柜顺序表 + “贵司”标注；数量 = 本次装柜数，不含价格。
 * 按供应商分块，块顺序 = 装货顺序（supplierSort 升序，再 id）。
 * 送柜信息（v1.30）：时间写到几点；送柜地点 / 司机电话 / 车牌取自柜子的【派柜信息】，没填的项不写、不编。
 */
export const formatLoadingList = (
  container: Pick<JscContainerDetailVO, 'containerNo' | 'dispatchTime' | 'dispatchPlace' | 'driverPhone' | 'driverPlate'>,
  loadItems: Pick<JscContainerDetailVO, 'loadItems'>['loadItems'],
  supplierId: number
): string => {
  const sorted = [...loadItems].sort(
    (a, b) => (a.supplierSort ?? 0) - (b.supplierSort ?? 0) || a.id - b.id
  )
  const blocks: { supplierId: number; supplierName: string; items: typeof sorted }[] = []
  sorted.forEach((item) => {
    const last = blocks[blocks.length - 1]
    if (last && last.supplierId === item.supplierId) last.items.push(item)
    else blocks.push({ supplierId: item.supplierId, supplierName: item.supplierName || '', items: [item] })
  })
  const index = blocks.findIndex((b) => b.supplierId === supplierId)
  if (index < 0) return ''
  // 03 示例写的是“12月3日”，月/日不带前导零；v1.30 时间写到几点（供应商装货现场要按点到）
  const [, mm, dd, hh, mi] = (container.dispatchTime || '').split(/[- T:]/)
  const date = mm && dd ? `${Number(mm)}月${Number(dd)}日` : '日期待定'
  const time = hh && mi ? ` ${hh}:${mi}` : ''
  // 派柜信息一行：只写填了的项（纯空格当没填），一项都没填就不出这一行（系统没有的数据不编造）
  const has = (v?: string | null) => !!(v && v.trim())
  const dispatch = [
    has(container.dispatchPlace) ? `送柜地点：${container.dispatchPlace!.trim()}` : '',
    has(container.driverPhone) ? `司机电话：${container.driverPhone!.trim()}` : '',
    has(container.driverPlate) ? `车牌：${container.driverPlate!.trim()}` : ''
  ].filter(Boolean)
  const rows = blocks.flatMap((b, i) =>
    b.items.map((item) => [
      String(i + 1),
      i === index ? '贵司' : b.supplierName,
      item.productSku || '',
      item.productName || '',
      num(item.planQty)
    ])
  )
  const head =
    blocks.length === 1
      ? `本柜共 1 家装货（贵司）`
      : `本柜共 ${blocks.length} 家依次装货，贵司排第 ${index + 1} 位（前面还有 ${index} 家）`
  return [
    `【装柜清单】柜号：${container.containerNo || '待定'} / ${date}${time}送柜`,
    ...(dispatch.length ? [dispatch.join('    ')] : []),
    head,
    '',
    table(['序号', '供应商', 'SKU', '品名', '数量'], rows)
  ].join('\n')
}
