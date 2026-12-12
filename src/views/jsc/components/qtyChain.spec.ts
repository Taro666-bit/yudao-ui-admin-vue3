// vitest 没装在项目 node_modules 里（npx 临时拉），类型用这份声明兜底，ts:check 才过
/// <reference types="@types/node" />
declare const describe: (name: string, fn: () => void) => void
declare const it: (name: string, fn: () => void) => void
declare const expect: (value: any) => any

import { formatClosedTip } from './qtyChain'

describe('formatClosedTip (v1.34)', () => {
  it('全出货未装柜后关闭：显示实际作废数与取消出货登记数，不再显示“关闭时未出 0 件”', () => {
    const tip = formatClosedTip({
      qty: 100,
      shippedQty: 0,
      loadedQty: 0,
      bulkQty: 0,
      closeReason: '客户取消订单',
      closeSnapshot: { qty: 100, shippedQtyBefore: 100, loadedQty: 0, bulkQty: 0, pendingQtyBefore: 0 }
    })
    expect(tip).toBe('关闭作废 100 件（含取消出货登记 100 件）；原因：客户取消订单')
  })

  it('部分出货未装柜、未填关闭原因：不带原因后缀', () => {
    const tip = formatClosedTip({
      qty: 1000,
      shippedQty: 0,
      loadedQty: 0,
      bulkQty: 0,
      closeSnapshot: { qty: 1000, shippedQtyBefore: 600, loadedQty: 0, bulkQty: 0, pendingQtyBefore: 400 }
    })
    expect(tip).toBe('关闭作废 1000 件（含取消出货登记 600 件）')
  })

  it('部分装柜 + 部分未装柜后关闭：同时体现实际作废数和取消登记数', () => {
    const tip = formatClosedTip({
      qty: 1000,
      shippedQty: 400,
      loadedQty: 400,
      bulkQty: 0,
      closeReason: '尾数不补了',
      closeSnapshot: { qty: 1000, shippedQtyBefore: 600, loadedQty: 400, bulkQty: 0, pendingQtyBefore: 400 }
    })
    expect(tip).toBe('关闭作废 600 件（含取消出货登记 200 件）；原因：尾数不补了')
  })

  it('部分装柜且无未装柜出货数：不显示取消出货登记括号', () => {
    const tip = formatClosedTip({
      qty: 1000,
      shippedQty: 400,
      loadedQty: 400,
      bulkQty: 0,
      closeSnapshot: { qty: 1000, shippedQtyBefore: 400, loadedQty: 400, bulkQty: 0, pendingQtyBefore: 600 }
    })
    expect(tip).toBe('关闭作废 600 件')
  })

  it('从未出货直接关闭：只显示作废件数', () => {
    const tip = formatClosedTip({
      qty: 500,
      shippedQty: 0,
      loadedQty: 0,
      bulkQty: 0,
      closeSnapshot: { qty: 500, shippedQtyBefore: 0, loadedQty: 0, bulkQty: 0, pendingQtyBefore: 500 }
    })
    expect(tip).toBe('关闭作废 500 件')
  })
})
