// vitest 没装在项目 node_modules 里（npx 临时拉，跑法见项目记忆：npx --yes vitest@3 run <file> --globals），
// 类型照 progress.spec.ts 的约定在文件里声明兜底，vue-tsc 才过
declare const describe: (name: string, fn: () => void) => void
declare const it: (name: string, fn: () => void) => void
declare const expect: (value: any) => any
import {
  countSuppliedProducts,
  fillRowProductSuppliers,
  filterProductOptions,
  isSuppliedBy,
  rowSupplierMismatch,
  type ProductOption
} from './supplierFilter'

const product = (id: number, sku: string, supplierIds: number[], defaultIdx = 0): ProductOption => ({
  id,
  sku,
  name: sku,
  suppliers: supplierIds.map((supplierId, idx) => ({ supplierId, isDefault: idx === defaultIdx }))
})

// 对应开发库的实物：宁波甲(10401) 只供 SF00001；SF00002 是广州丁(10405) 的；TY00001 是上饶丙(10403) 的
const sku1 = product(11270, 'SF00001', [10401])
const sku2 = product(11272, 'SF00002', [10405])
const sku3 = product(11271, 'TY00001', [10403])
const all = [sku1, sku2, sku3]

describe('v1.31 采购单 SKU 下拉按单头供应商过滤', () => {
  it('Taro 的截图场景：选了宁波甲 → 只出 SF00001', () => {
    expect(filterProductOptions(all, 10401).map((p) => p.sku)).toEqual(['SF00001'])
  })

  it('没选供应商 → 列全部（先加行、默认供应商带到单头的老路保留）', () => {
    expect(filterProductOptions(all, undefined)).toHaveLength(3)
    expect(filterProductOptions(all, null)).toHaveLength(3)
  })

  it('不看是不是默认：这家不是默认供应商，但登记了就列', () => {
    const multi = product(1, 'SF00009', [10401, 10405], 0)
    // 默认是 10401；向 10405 下单也要能选到
    expect(filterProductOptions([multi], 10405)).toHaveLength(1)
    expect(isSuppliedBy(multi, 10405)).toBe(true)
    expect(isSuppliedBy(multi, 10403)).toBe(false)
  })

  it('这家一个 SKU 都没登记 → 下拉为空（count = 0，页面给提示）', () => {
    expect(filterProductOptions(all, 99999)).toEqual([])
    expect(countSuppliedProducts(all, 99999)).toBe(0)
    expect(countSuppliedProducts(all, 10401)).toBe(1)
  })

  it('换了供应商：行上已选的 SKU 留在选项里（能显示出名字），但 mismatch 标出来', () => {
    // 行上已经选了 SF00002（广州丁的），现在单头换成宁波甲
    const options = filterProductOptions(all, 10401, [11272])
    expect(options.map((p) => p.sku)).toEqual(['SF00001', 'SF00002'])
    expect(rowSupplierMismatch({ productId: 11272, productSuppliers: sku2.suppliers }, 10401)).toBe(true)
    // 宁波甲供的那行不标
    expect(rowSupplierMismatch({ productId: 11270, productSuppliers: sku1.suppliers }, 10401)).toBe(false)
  })

  it('没选供应商、或行没选 SKU → 不算 mismatch（不标红）', () => {
    expect(rowSupplierMismatch({ productId: 11272, productSuppliers: sku2.suppliers }, undefined)).toBe(false)
    expect(rowSupplierMismatch({ productId: undefined, productSuppliers: [] }, 10401)).toBe(false)
  })

  it('商品的供货子表为空 / undefined → 当作谁都不供', () => {
    const bare = { id: 5, sku: 'SF00010' } as ProductOption
    expect(isSuppliedBy(bare, 10401)).toBe(false)
    expect(filterProductOptions([bare], 10401)).toEqual([])
  })
})

describe('2026-12-11 修 v1.31 的 bug：打开【编辑】已有单，行上要补供货清单', () => {
  // 订单接口的行（21 个字段，实测没有 productSuppliers）→ 这里只造判定用得到的部分
  type OrderRow = Parameters<typeof fillRowProductSuppliers>[0][number]
  const orderRow = (productId: number | undefined): OrderRow => ({ productId })

  // Taro 12-11 报的场景：编辑 PO-20261211-001，供应商宁波甲，行 SF00001
  it('bug 复现：订单接口的行不带供货清单 → 没补之前，宁波甲供的 SF00001 也被误判成"不供"', () => {
    expect(rowSupplierMismatch(orderRow(11270), 10401)).toBe(true)
  })

  it('修法：用商品精简列表补上清单后 → 不误判', () => {
    const row = orderRow(11270)
    const filled = fillRowProductSuppliers([row], all)
    expect(filled).toBe(1)
    expect(rowSupplierMismatch(row, 10401)).toBe(false)
  })

  it('只认登记的那家：补了清单，换成没登记的供应商照样标红（硬拦不能被这次修复放掉）', () => {
    const row = orderRow(11270)
    fillRowProductSuppliers([row], all)
    expect(rowSupplierMismatch(row, 10405)).toBe(true)
  })

  it('多行各自补各自的，不串', () => {
    const rows = [orderRow(11270), orderRow(11272), orderRow(11271)]
    expect(fillRowProductSuppliers(rows, all)).toBe(3)
    expect(rows.map((r) => rowSupplierMismatch(r, 10401))).toEqual([false, true, true])
    expect(rows[1].productSuppliers?.map((s) => s.supplierId)).toEqual([10405])
  })

  it('行没选 SKU / 商品不在列表里（停用了）→ 不动它，清单留空', () => {
    const rows = [orderRow(undefined), orderRow(99999)]
    expect(fillRowProductSuppliers(rows, all)).toBe(0)
    expect(rows[0].productSuppliers).toBeUndefined()
    // 停用了的不在 list-simple 里 → 清单补不上 → 保存时照常拦（不能因为"找不到"就放行）
    expect(rowSupplierMismatch(rows[1], 10401)).toBe(true)
  })

  it('手选过 SKU 的行（清单已有）→ 用列表里的覆盖，保持最新', () => {
    const row = { productId: 11270, productSuppliers: [{ supplierId: 10405, isDefault: true }] }
    fillRowProductSuppliers([row], all)
    expect(rowSupplierMismatch(row, 10401)).toBe(false)
    expect(rowSupplierMismatch(row, 10405)).toBe(true)
  })
})
