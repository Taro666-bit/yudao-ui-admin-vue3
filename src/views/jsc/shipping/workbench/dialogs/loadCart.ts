/**
 * 装柜弹窗的购物车状态逻辑（左右两栏先选后装，2026-12-06）：
 * 左栏「候选货」点【加入】进右栏「本次装柜」（本次装柜数 = 待装柜数）；右栏可改数 / 移出退回左栏。
 *
 * 纯函数、只依赖类型（不引 axios 运行时），抽出来是给 LoadDialog.spec.ts 直接测的（同 progress.ts / loadCalc.ts 范式）；
 * LoadDialog.vue 的 <script setup> 复用同一份。
 *
 * 「已装进本柜」的判定 = row.loadItemId 有值（来自 container.loadItems，id 是装柜明细 id）；
 * 本次点过【加入】的行用 added = true 标记；移出已装行 = planQty 归零 + 标 removed（提交进 removedLoadItemIds）。
 */
import type { JscContainerDetailVO, JscLoadItemVO, JscPackParams, JscSaveLoadReqVO, JscWaitingCargoRowVO } from '@/api/jsc/shipping/container'

/** 弹窗里的一行 = 候选行 / 已装行 + 可改的 planQty；包装参数来自 JscPackParams（按外箱实时算行体积 / 重量） */
export type LoadRow = JscPackParams & {
  loadItemId?: number
  poItemId: number
  purchaseOrderNo: string
  supplierName?: string | null
  projectName?: string | null
  productSku?: string | null
  productName?: string | null
  paymentDays?: number | null
  settleMethod?: string | null
  qty: number
  shippedQty: number
  loadedQty: number
  bulkQty: number
  readyDate?: string | null
  /** 整行待装柜数（不含本柜原本次装柜数） */
  waitLoadQty: number
  /** 本柜原本次装柜数（已在本柜的行才有；新行 0） */
  originPlanQty: number
  planQty: number
  /** 本次点过【加入】→ 在右栏；移出 / 没加过 → 不在 */
  added?: boolean
  /** 已装行被【移出】→ 退回左栏（loadItemId 保留，提交后端才真删明细）；重新【加入】时清除 */
  removed?: boolean
  /** 已装行【移出】时暂存的本次装柜数；重新【加入】时恢复（不能存 originPlanQty，它被行上限 limitOf 用着） */
  removedPlanQty?: number
}

/** 右栏判定：之前已装进本柜（loadItemId 有值）或本次点过【加入】，且没被移出 */
export const inCartRow = (row: Pick<LoadRow, 'loadItemId' | 'added' | 'removed'>): boolean =>
  !row.removed && (row.loadItemId != null || row.added === true)

/** 【加入】：该行进右栏；移出过的行恢复移出前的数（原装 4 回来还是 4，不是回填待装柜数 10） */
export const addToCartRow = (row: LoadRow): void => {
  row.added = true
  row.removed = undefined
  const restore = row.removedPlanQty ?? 0
  row.planQty = restore > 0 ? restore : (row.planQty ?? 0) > 0 ? row.planQty : row.waitLoadQty
  row.removedPlanQty = undefined
}

/**
 * 【移出】：把该行退回左栏。之前已装进本柜（loadItemId 有值）→ 不删行，planQty 归零 + 标 removed，
 * 原数暂存 removedPlanQty（提交时进 removedLoadItemIds，后端才真删明细）；本次才加进来的 → 直接从数据里删掉。
 */
export const removeCartRow = (rows: LoadRow[], removedLoadItemIds: number[], row: LoadRow): void => {
  if (row.loadItemId != null) {
    if (!removedLoadItemIds.includes(row.loadItemId)) removedLoadItemIds.push(row.loadItemId)
    row.removedPlanQty = row.planQty ?? 0
    row.planQty = 0
    row.added = undefined
    row.removed = true
    return
  }
  const i = rows.indexOf(row)
  if (i >= 0) rows.splice(i, 1)
}

/** 右栏行数量无效（清空 / 0 / 负数）：输入框标红 + 禁【确定】；不会被当成移出、不进 items */
export const isInvalidQty = (row: LoadRow): boolean =>
  inCartRow(row) && (row.planQty == null || row.planQty <= 0)

/** 已装行（loadItems 里的）→ 弹窗行：初始只在右栏（added = true） */
export const fromLoadItem = (i: JscLoadItemVO): LoadRow => ({
  loadItemId: i.id,
  poItemId: i.poItemId,
  purchaseOrderNo: i.purchaseOrderNo,
  supplierName: i.supplierName,
  projectName: i.projectName,
  productSku: i.productSku,
  productName: i.productName,
  paymentDays: i.paymentDays,
  settleMethod: i.settleMethod,
  qty: i.qty,
  shippedQty: i.shippedQty,
  loadedQty: i.loadedQty,
  bulkQty: i.bulkQty,
  unitVolume: i.unitVolume,
  unitGrossWeight: i.unitGrossWeight,
  packQty: i.packQty,
  hasOuterPack: i.hasOuterPack,
  boxLength: i.boxLength,
  boxWidth: i.boxWidth,
  boxHeight: i.boxHeight,
  boxGrossWeight: i.boxGrossWeight,
  readyDate: i.readyDate ?? null,
  waitLoadQty: i.waitLoadQty,
  originPlanQty: i.planQty,
  planQty: i.planQty,
  added: true
})

/**
 * 打开时的初始化（原 open() 的合并逻辑 + 先选后装）：
 * - 已装进本柜的行（waiting 行能在 loadItems 里按 poItemId 配上的 + 只有 loadItems 才有的行）：
 *   planQty = 上次装的数（loadItems.planQty），added = true → 初始只在右栏；
 * - 其他候选行：planQty = 0、不加 added → 留在左栏（新建柜右栏为空）。
 */
export const buildCartRows = (container: JscContainerDetailVO, waiting: JscWaitingCargoRowVO[]): LoadRow[] => {
  const inContainer = new Map(container.loadItems.map((i) => [i.poItemId, i]))
  const merged: LoadRow[] = waiting.map((w) => {
    const hit = inContainer.get(w.id)
    if (hit) inContainer.delete(w.id)
    // 数量链：已在本柜的行用 loadItems 里的四格；新行 waiting-list 没返回 qty / shippedQty，按 待装柜数 + 已装柜数 推
    const loadedQty = hit?.loadedQty ?? 0
    const bulkQty = hit?.bulkQty ?? 0
    return {
      loadItemId: hit?.id,
      poItemId: w.id,
      purchaseOrderNo: w.purchaseOrderNo,
      supplierName: w.supplierName,
      projectName: w.projectName,
      productSku: w.productSku,
      productName: w.productName,
      paymentDays: w.paymentDays,
      settleMethod: w.settleMethod,
      qty: hit?.qty ?? w.waitLoadQty + loadedQty + bulkQty,
      shippedQty: hit?.shippedQty ?? w.waitLoadQty + loadedQty,
      loadedQty,
      bulkQty,
      unitVolume: w.unitVolume,
      unitGrossWeight: w.unitGrossWeight,
      packQty: w.packQty,
      hasOuterPack: w.hasOuterPack,
      boxLength: w.boxLength,
      boxWidth: w.boxWidth,
      boxHeight: w.boxHeight,
      boxGrossWeight: w.boxGrossWeight,
      readyDate: hit?.readyDate ?? w.readyDate ?? null,
      waitLoadQty: w.waitLoadQty,
      originPlanQty: hit ? hit.planQty : 0,
      planQty: hit ? hit.planQty : 0,
      added: hit ? true : undefined
    }
  })
  // 已在本柜、但整行待装柜数 = 0 的行（候选列表里不出现）也要列出来，才能改本次装柜数 / 移出
  container.loadItems.forEach((i) => {
    if (!inContainer.has(i.poItemId)) return
    merged.push(fromLoadItem(inContainer.get(i.poItemId)!))
  })
  return merged
}

/** 提交参数：items 只含右栏里本次装柜数 > 0 的行（左栏候选不进）；removedLoadItemIds 只收显式点【移出】登记的 —— 右栏行清空 / 改成 0 是无效数量，由 hasOver 拦【确定】，不再兜底成移出（避免清空就悄悄删明细） */
export const buildLoadPayload = (
  container: JscContainerDetailVO,
  rows: LoadRow[],
  removedLoadItemIds: number[],
  adjustRows: { poItemId: number; newShippedQty: number; readyDate?: string | null }[],
  force: boolean
): JscSaveLoadReqVO => ({
  containerId: container.id,
  items: rows
    .filter((r) => inCartRow(r) && (r.planQty ?? 0) > 0)
    .map((r) => ({ loadItemId: r.loadItemId, poItemId: r.poItemId, planQty: r.planQty })),
  removedLoadItemIds: [...new Set(removedLoadItemIds)],
  adjustRows: adjustRows.map(({ poItemId, newShippedQty, readyDate }) => ({
    poItemId,
    newShippedQty,
    readyDate: readyDate ?? undefined
  })),
  force
})
