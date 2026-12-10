// vitest 没装在项目 node_modules 里（npx 临时拉，跑法见项目记忆：npx --yes vitest@3 run <file> --globals），
// 类型照 progress.spec.ts 的约定在文件里声明兜底，vue-tsc 才过
declare const describe: (name: string, fn: () => void) => void
declare const it: (name: string, fn: () => void) => void
declare const expect: (value: any) => any
import {
  countSuppliedProducts,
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
