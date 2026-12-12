import type {
  SimpleContainerVO,
  SimpleLoadItemVO,
  SimpleVesselDetailRespVO,
  SimpleWaitingCountryGroup
} from '@/api/jsc/shipping/simple'

/** 柜型选项与默认参考容积/限重（最终以服务端配置表返回为准） */
export const CONTAINER_TYPE_OPTIONS = [
  { value: '40HQ', label: '40HQ（高柜）', hint: '约 67.7~76.3 m³ / 26.5 t' },
  { value: '40GP', label: '40GP（普柜）', hint: '约 58~67.7 m³ / 26.5 t' },
  { value: '20GP', label: '20GP（小柜）', hint: '约 28~33.2 m³ / 21.8 t' },
  { value: '45HQ', label: '45HQ（超高）', hint: '约 78~86 m³ / 26.5 t' }
]

/** 展示状态标签配置 */
export const DISPLAY_STATUS_META: Record<
  string,
  { label: string; type: 'warning' | 'primary' | 'success' | 'info' | 'danger' }
> = {
  WAIT_LOAD: { label: '待装柜', type: 'warning' },
  READY: { label: '待出运', type: 'warning' },
  IN_TRANSIT: { label: '在途', type: 'primary' },
  ARRIVED: { label: '已到港', type: 'primary' },
  COMPLETED: { label: '已到仓', type: 'success' }
}

/** 费用状态标签 */
export const FEE_STATUS_META: Record<
  string,
  { label: string; type: 'warning' | 'primary' | 'success' | 'info' | 'danger' }
> = {
  EDITING: { label: '录费用中', type: 'info' },
  CONFIRMED: { label: '待付款', type: 'warning' },
  REJECTED: { label: '被退回', type: 'danger' },
  PAID: { label: '已付款', type: 'success' },
  CANCELLED: { label: '已作废', type: 'info' }
}

/** 结算方式中文 */
export const settleLabel = (method?: string | null): string => {
  if (method === 'BUYOUT') return '买单'
  if (method === 'NORMAL') return '正报'
  return method || '正报'
}

/** 日期统一截取 YYYY-MM-DD（兼容数组/ISO/时间戳） */
export const fmtDate = (val?: string | number | number[] | null): string => {
  if (val == null || val === '') return ''
  if (Array.isArray(val) && val.length >= 3) {
    const [y, m, d] = val
    return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
  }
  if (typeof val === 'number') {
    const dt = new Date(val)
    if (Number.isNaN(dt.getTime())) return ''
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`
  }
  return String(val).slice(0, 10)
}

/** 短日期 MM-DD */
export const fmtShortDate = (val?: string | number | number[] | null): string => {
  const full = fmtDate(val)
  return full ? full.slice(5) : ''
}

/** 日期时间 YYYY-MM-DD HH:mm */
export const fmtDateTime = (val?: string | number | number[] | null): string => {
  if (val == null || val === '') return ''
  if (Array.isArray(val) && val.length >= 5) {
    const [y, m, d, hh, mm] = val
    return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')} ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`
  }
  if (typeof val === 'number') {
    const dt = new Date(val)
    if (Number.isNaN(dt.getTime())) return ''
    return `${fmtDate(val)} ${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`
  }
  return String(val).replace('T', ' ').slice(0, 16)
}

/** 金额格式化 */
export const fmtMoney = (val?: number | string | null): string => {
  const n = Number(val ?? 0)
  if (!Number.isFinite(n)) return '0.00'
  return n.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

/** 数字千分位 */
export const fmtInt = (val?: number | string | null): string => {
  const n = Number(val ?? 0)
  if (!Number.isFinite(n)) return '0'
  return Math.round(n).toLocaleString('zh-CN')
}

/** 保留小数 */
export const fmtNum = (val?: number | string | null, digits = 2): string => {
  const n = Number(val ?? 0)
  if (!Number.isFinite(n)) return '0'
  return n.toFixed(digits)
}

/** 前端实时估算单行体积（与后端规则对齐：有外箱用箱规算整箱体积，否则 unitVolume * qty） */
export const calcRowVolume = (
  qty: number,
  info: {
    unitVolume?: number
    packQty?: number
    hasOuterPack?: boolean
    boxLength?: number
    boxWidth?: number
    boxHeight?: number
  }
): number => {
  if (!qty || qty <= 0) return 0
  if (
    info.hasOuterPack &&
    info.packQty &&
    info.packQty > 0 &&
    info.boxLength &&
    info.boxWidth &&
    info.boxHeight
  ) {
    const boxes = Math.ceil(qty / info.packQty)
    const boxVol = (Number(info.boxLength) * Number(info.boxWidth) * Number(info.boxHeight)) / 1_000_000
    return Math.round(boxes * boxVol * 1000) / 1000
  }
  if (info.unitVolume && Number(info.unitVolume) > 0) {
    return Math.round(Number(info.unitVolume) * qty * 1000) / 1000
  }
  return 0
}

/** 前端实时估算单行毛重 kg */
export const calcRowWeight = (
  qty: number,
  info: {
    unitGrossWeight?: number
    packQty?: number
    hasOuterPack?: boolean
    boxGrossWeight?: number
  }
): number => {
  if (!qty || qty <= 0) return 0
  if (info.hasOuterPack && info.packQty && info.packQty > 0 && info.boxGrossWeight) {
    const boxes = Math.ceil(qty / info.packQty)
    return Math.round(boxes * Number(info.boxGrossWeight) * 100) / 100
  }
  if (info.unitGrossWeight && Number(info.unitGrossWeight) > 0) {
    return Math.round(Number(info.unitGrossWeight) * qty * 100) / 100
  }
  return 0
}

/** 构造「待装柜货物 · 询价清单」纯文本 */
export const buildInquiryText = (group: SimpleWaitingCountryGroup): string => {
  const lines: string[] = [
    `【待装柜询价清单 · ${group.countryLabel}】`,
    `汇总：${group.rowCount} 行 · 共 ${fmtInt(group.totalQty)} 件 · 约 ${fmtNum(group.totalVolume)} m³ · 约 ${fmtNum(group.totalWeight, 1)} kg`,
    '----------------------------------------'
  ]
  group.rows.forEach((r, idx) => {
    const vol = r.volumeTotal != null ? `${fmtNum(r.volumeTotal)} m³` : '待补体积'
    const wt = r.weightTotal != null ? `${fmtNum(r.weightTotal, 1)} kg` : '待补毛重'
    lines.push(
      `${idx + 1}. ${r.productSku} ${r.productName} | ${fmtInt(r.waitLoadQty)} 件 | ${vol} / ${wt} | ${r.supplierName}（${settleLabel(r.settleMethod)}）| ${r.purchaseOrderNo}`
    )
  })
  return lines.join('\n')
}

/** 构造「装柜清单（发供应商 / 整柜）」纯文本 */
export const buildContainerLoadingText = (
  vessel: SimpleVesselDetailRespVO,
  container: SimpleContainerVO,
  onlySupplierId?: number
): string => {
  const items = onlySupplierId
    ? container.loadItems.filter((i) => i.supplierId === onlySupplierId)
    : container.loadItems
  const supplierMap = new Map<number, { name: string; sort: number; items: SimpleLoadItemVO[] }>()
  for (const item of items) {
    if (!supplierMap.has(item.supplierId)) {
      supplierMap.set(item.supplierId, {
        name: item.supplierName || `供应商#${item.supplierId}`,
        sort: item.supplierSort ?? 99,
        items: []
      })
    }
    supplierMap.get(item.supplierId)!.items.push(item)
  }
  const groups = [...supplierMap.values()].sort((a, b) => a.sort - b.sort)
  const titleSuffix = onlySupplierId && groups.length === 1 ? ` · ${groups[0].name}` : ''
  const lines: string[] = [
    `【装柜清单${titleSuffix}】`,
    `船名/航次：${vessel.voyage}（${vessel.destCountryLabel} · ${vessel.pod || '-'}）`,
    `柜型：${container.containerType}  柜号：${container.containerNo || '待补'}  提单号：${container.blNo || '待补'}`,
    vessel.etd ? `预计开船：${fmtDate(vessel.etd)}` : '',
    '----------------------------------------'
  ].filter(Boolean)

  let grandQty = 0
  let grandVol = 0
  let grandWt = 0
  groups.forEach((g, gIdx) => {
    lines.push(`第 ${gIdx + 1} 站 · ${g.name}`)
    g.items.forEach((it) => {
      const qty = it.actualQty != null ? it.actualQty : it.planQty
      const qtyText =
        it.actualQty != null && it.actualQty !== it.planQty
          ? `实装 ${fmtInt(it.actualQty)} 件（计划 ${fmtInt(it.planQty)}）`
          : `${fmtInt(qty)} 件`
      grandQty += qty
      grandVol += Number(it.rowVolume || 0)
      grandWt += Number(it.rowWeight || 0)
      const boxHint =
        it.hasOuterPack && it.packQty && it.packQty > 0
          ? `（约 ${Math.ceil(qty / it.packQty)} 箱，${it.packQty}件/箱）`
          : ''
      lines.push(
        `  - ${it.productSku} ${it.productName} | ${qtyText}${boxHint} | ${fmtNum(it.rowVolume)} m³ / ${fmtNum(it.rowWeight, 1)} kg | ${it.purchaseOrderNo}`
      )
    })
  })
  lines.push('----------------------------------------')
  lines.push(
    `合计：${fmtInt(grandQty)} 件 · ${fmtNum(grandVol)} m³ · ${fmtNum(grandWt, 1)} kg`
  )
  return lines.join('\n')
}
