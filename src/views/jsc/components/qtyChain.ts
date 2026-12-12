/**
 * 采购单行已关闭时的悬停提示文案（v1.34）：
 * 按实际作废未发数（qty − shippedQty）显示，不再只读关闭前待出数 pendingQtyBefore
 * （否则全出货未装柜后关闭会显示“关闭时未出 0 件”）。
 */
export interface ClosedRowTipInput {
  qty?: number
  shippedQty?: number
  loadedQty?: number
  bulkQty?: number
  closeReason?: string | null
  closeSnapshot?: {
    qty?: number
    shippedQtyBefore?: number
    loadedQty?: number
    bulkQty?: number
    pendingQtyBefore?: number
  } | null
}

export const formatClosedTip = (row: ClosedRowTipInput): string => {
  const snap = row.closeSnapshot
  const qty = row.qty ?? snap?.qty
  const shipped = row.shippedQty ?? 0
  const voidedQty = qty != null ? Math.max(qty - shipped, 0) : null
  const cancelShipQty =
    snap != null
      ? Math.max((snap.shippedQtyBefore ?? 0) - (snap.loadedQty ?? 0) - (snap.bulkQty ?? 0), 0)
      : 0

  let base: string
  if (voidedQty == null) {
    base = '已关闭'
  } else if (cancelShipQty > 0) {
    base = `关闭作废 ${voidedQty} 件（含取消出货登记 ${cancelShipQty} 件）`
  } else {
    base = `关闭作废 ${voidedQty} 件`
  }

  const reason = row.closeReason?.trim()
  return reason ? `${base}；原因：${reason}` : base
}
