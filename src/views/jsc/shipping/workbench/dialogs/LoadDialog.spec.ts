// vitest 没装在项目 node_modules 里（npx 临时拉），类型用这份声明兜底，ts:check 才过
/// <reference types="@types/node" />
declare const describe: (name: string, fn: () => void) => void
declare const it: (name: string, fn: () => void) => void
declare const expect: (value: any) => any

import type { JscContainerDetailVO, JscLoadItemVO, JscWaitingCargoRowVO } from '@/api/jsc/shipping/container'
import { addToCartRow, buildCartRows, buildLoadPayload, inCartRow, isInvalidQty, removeCartRow, type LoadRow } from './loadCart'

// ======================== 夹具 ========================
/** 候选行（waiting-list 返回，没装过） */
const waitRow = (id: number, waitLoadQty = 10): JscWaitingCargoRowVO => ({
  id,
  purchaseOrderNo: `PO-${id}`,
  supplierId: 1,
  supplierName: `供应商${id}`,
  productId: id,
  productSku: `SKU-${id}`,
  productName: `品名${id}`,
  waitLoadQty,
  unitVolume: 0.05,
  unitGrossWeight: 15,
  packQty: 2
})

/** 已装明细（loadItems 返回，已装进本柜） */
const loadItem = (id: number, poItemId: number, planQty: number): JscLoadItemVO => ({
  id,
  containerId: 1,
  poItemId,
  purchaseOrderNo: `PO-${poItemId}`,
  supplierId: 1,
  supplierName: `供应商${poItemId}`,
  productId: poItemId,
  productSku: `SKU-${poItemId}`,
  productName: `品名${poItemId}`,
  supplierSort: 1,
  planQty,
  confirmed: false,
  needInspection: false,
  ledgerQty: null,
  qty: 30,
  shippedQty: 20,
  loadedQty: 10,
  waitLoadQty: 10,
  bulkQty: 0,
  unitVolume: 0.05,
  unitGrossWeight: 15,
  packQty: 2
})

const container = (loadItems: JscLoadItemVO[]): JscContainerDetailVO => ({
  id: 1,
  vesselId: 1,
  containerNo: 'TEST123',
  containerType: '40HQ',
  warehouseId: 1,
  warehouseName: 'US仓',
  status: 'WAIT_LOAD',
  frozen: false,
  blSiStatus: null,
  capacityVolume: 76.3,
  weightLimit: 26000,
  tareWeight: 4000,
  version: 0,
  volumeUsed: 0,
  weightUsed: 0,
  volumeOver: false,
  weightOver: false,
  supplierCount: 0,
  skuCount: 0,
  planQtyTotal: 0,
  lastDiffQty: 0,
  loadItems
})

/** 推一个最小 LoadRow（只放判定 / 加减车用到的字段） */
const row = (over: Partial<LoadRow> = {}): LoadRow => ({
  poItemId: 1,
  purchaseOrderNo: 'PO',
  qty: 20,
  shippedQty: 10,
  loadedQty: 0,
  bulkQty: 0,
  waitLoadQty: 10,
  originPlanQty: 0,
  planQty: 0,
  ...over
})

const ADJUST: { poItemId: number; newShippedQty: number }[] = []

// ======================== 打开初始化（①） ========================
describe('buildCartRows：打开时只有已装行在右栏', () => {
  it('未装过的候选行 planQty = 0、不在右栏（留在左栏候选）', () => {
    const rows = buildCartRows(container([]), [waitRow(101), waitRow(102)])
    expect(rows.length).toBe(2)
    expect(rows.every((r) => r.planQty === 0)).toBe(true)
    expect(rows.every((r) => !inCartRow(r))).toBe(true)
  })

  it('已装进本柜的行（waiting 行能按 poItemId 配上 loadItems）→ planQty = 上次装的数（loadItems.planQty）、在右栏', () => {
    const rows = buildCartRows(container([loadItem(7, 101, 4)]), [waitRow(101), waitRow(102)])
    const loaded = rows.find((r) => r.poItemId === 101)!
    const fresh = rows.find((r) => r.poItemId === 102)!
    expect(loaded.loadItemId).toBe(7)
    expect(loaded.planQty).toBe(4)
    expect(loaded.originPlanQty).toBe(4)
    expect(inCartRow(loaded)).toBe(true)
    expect(fresh.planQty).toBe(0)
    expect(inCartRow(fresh)).toBe(false)
  })

  it('只有 loadItems 才有的行（整行待装柜数 = 0）也进右栏，planQty = 上次装的数', () => {
    const rows = buildCartRows(container([loadItem(7, 201, 5)]), [waitRow(101)])
    const only = rows.find((r) => r.poItemId === 201)!
    expect(only.loadItemId).toBe(7)
    expect(only.planQty).toBe(5)
    expect(inCartRow(only)).toBe(true)
  })

  it('新建柜（没装过任何行）→ 右栏为空，全部候选在左栏', () => {
    const rows = buildCartRows(container([]), [waitRow(101, 10), waitRow(102, 6)])
    expect(rows.filter(inCartRow).length).toBe(0)
    expect(rows.filter((r) => !inCartRow(r)).length).toBe(2)
  })
})

// ======================== 加入 / 移出（②③） ========================
describe('addToCartRow / removeCartRow：加入进右栏、移出退回左栏', () => {
  it('② addToCartRow 后 added = true → 在右栏，本次装柜数 = 待装柜数', () => {
    const r = row()
    addToCartRow(r)
    expect(r.added).toBe(true)
    expect(inCartRow(r)).toBe(true)
    expect(r.planQty).toBe(10)
  })

  it('已有 > 0 的本次装柜数时【加入】不覆盖（移出已装行再反悔加回来，数量保得住）', () => {
    const r = row({ planQty: 3 })
    addToCartRow(r)
    expect(r.planQty).toBe(3)
  })

  it('真实链路：已装 4 件 → 移出 → 再加入 → 还是 4 件（不是回填待装柜数 10）', () => {
    const r = row({ loadItemId: 7, originPlanQty: 4, planQty: 4, waitLoadQty: 10 })
    const removed: number[] = []
    removeCartRow(removed, r)
    expect(r.planQty).toBe(0)
    expect(inCartRow(r)).toBe(false)
    addToCartRow(r)
    expect(inCartRow(r)).toBe(true)
    expect(r.planQty).toBe(4)
    // 移出名单同步撤回（addToCart 的 .vue 侧逻辑）
    removed.splice(removed.indexOf(7), 1)
    expect(removed).toEqual([])
  })

  it('③ 移出没有 loadItemId 的行 → 不删数据，退回左栏：row 仍在 rows 里、inCartRow false、planQty = 0、不进 removedLoadItemIds', () => {
    const rows = [row({ poItemId: 1 }), row({ poItemId: 2 })]
    const removed: number[] = []
    addToCartRow(rows[0])
    removeCartRow(removed, rows[0])
    expect(rows.length).toBe(2)
    expect(rows[0].poItemId).toBe(1)
    expect(inCartRow(rows[0])).toBe(false)
    expect(rows[0].planQty).toBe(0)
    expect(removed.length).toBe(0)
  })

  it('完整往返：新加行 add → remove → add，每次都在预期的栏、数量正确', () => {
    const r = row({ poItemId: 5, waitLoadQty: 10 })
    // 1) 加入 → 右栏、10
    addToCartRow(r)
    expect(inCartRow(r)).toBe(true)
    expect(r.planQty).toBe(10)
    // 2) 移出 → 左栏（不删行）、0、不进移出名单
    const removed: number[] = []
    removeCartRow(removed, r)
    expect(inCartRow(r)).toBe(false)
    expect(r.planQty).toBe(0)
    expect(removed).toEqual([])
    // 3) 再加入 → 右栏、恢复移出前的 10
    addToCartRow(r)
    expect(inCartRow(r)).toBe(true)
    expect(r.planQty).toBe(10)
  })

  it('移出已装行（loadItemId 有值）→ 不删行、planQty 归零退回左栏、登记 removedLoadItemIds', () => {
    const r = row({ loadItemId: 7, originPlanQty: 4, planQty: 4 })
    const removed: number[] = []
    removeCartRow(removed, r)
    expect(r.planQty).toBe(0)
    expect(r.added).toBe(false)
    expect(inCartRow(r)).toBe(false)
    expect(removed).toEqual([7])
  })

  it('重复移出同一已装行不重复登记', () => {
    const r = row({ loadItemId: 7 })
    const removed: number[] = []
    removeCartRow(removed, r)
    removeCartRow(removed, r)
    expect(removed).toEqual([7])
  })
})

// ======================== 数量无效（清空 / 0） ========================
describe('isInvalidQty：右栏行清空 / 0 = 无效数量，拦【确定】不当移出', () => {
  it('右栏行 planQty 为 0 / null → 无效；左栏行（没加入）不算', () => {
    expect(isInvalidQty(row({ poItemId: 101, loadItemId: 7, planQty: 0 }))).toBe(true)
    expect(isInvalidQty(row({ poItemId: 101, loadItemId: 7 }))).toBe(true)
    expect(isInvalidQty(row({ poItemId: 101, planQty: 0 }))).toBe(false)
    expect(isInvalidQty(row({ poItemId: 101, loadItemId: 7, planQty: 4 }))).toBe(false)
  })

  it('移出退回左栏的已装行 planQty = 0 不算无效（不能永远禁【确定】）', () => {
    const r = row({ poItemId: 101, loadItemId: 7, originPlanQty: 4, planQty: 4 })
    const removed: number[] = []
    removeCartRow(removed, r)
    expect(isInvalidQty(r)).toBe(false)
  })
})

// ======================== 提交（④） ========================
describe('buildLoadPayload：items 只含右栏里本次装柜数 > 0 的行', () => {
  const cont = container([])

  it('④ 左栏候选（没加入 / 移出退回的）不进 items；右栏 planQty > 0 的进', () => {
    const inCart = row({ poItemId: 101, loadItemId: 7, planQty: 4 })
    const added = row({ poItemId: 102 })
    addToCartRow(added)
    const left = row({ poItemId: 103 })
    // added 加了又移出（退回左栏）→ 不占 items；left 从没加入过 → 也不占
    const rows = [inCart, added, left]
    const removed = [7]
    removeCartRow(removed, added)
    const payload = buildLoadPayload(cont, rows, removed, ADJUST, false)
    expect(rows.map((r) => r.poItemId)).toEqual([101, 102, 103])
    expect(payload.containerId).toBe(1)
    expect(payload.items).toEqual([{ loadItemId: 7, poItemId: 101, planQty: 4 }])
    expect(payload.removedLoadItemIds).toEqual([7])
    expect(payload.adjustRows).toEqual([])
    expect(payload.force).toBe(false)
  })

  it('已装行把本次装柜数改成 0 / 清空 → 不进 items 也不进 removedLoadItemIds（由 hasOver 拦【确定】，要移出请点【移出】）', () => {
    const zero = row({ poItemId: 101, loadItemId: 7, planQty: 0 })
    const empty = row({ poItemId: 102, loadItemId: 8 })
    const payload = buildLoadPayload(cont, [zero, empty], [], ADJUST, false)
    expect(payload.items).toEqual([])
    expect(payload.removedLoadItemIds).toEqual([])
    expect(isInvalidQty(zero)).toBe(true)
    expect(isInvalidQty(empty)).toBe(true)
  })

  it('force / adjustRows 透传，readyDate null → undefined', () => {
    const r = row({ poItemId: 101, planQty: 6 })
    addToCartRow(r)
    const payload = buildLoadPayload(cont, [r], [], [{ poItemId: 101, newShippedQty: 22, readyDate: null }], true)
    expect(payload.force).toBe(true)
    expect(payload.adjustRows).toEqual([{ poItemId: 101, newShippedQty: 22, readyDate: undefined }])
    expect(payload.items).toEqual([{ loadItemId: undefined, poItemId: 101, planQty: 6 }])
  })

  it('removedLoadItemIds 去重（移出重复登记只提交一次）', () => {
    const payload = buildLoadPayload(cont, [], [7, 7, 8], ADJUST, false)
    expect(payload.removedLoadItemIds).toEqual([7, 8])
  })
})
