/**
 * 采购单 SKU 下拉按单头供应商过滤（2026-12-10 v1.31，Taro 定）。
 *
 * 规则：一个 SKU 可以多家供应商供货，登记在商品页的「供货供应商」子表里。
 *  - 单头选了供应商 → SKU 下拉只列这家登记供货的 SKU，**不看是不是默认那家**（哪家登记了哪家就能下单）。
 *  - 单头没选供应商 → 列全部正式商品（"先加行、由商品的默认供应商带到单头"的老路保留）。
 *  - 行上已经选了的 SKU 要留在选项里：否则换供应商后 el-select 只显示一个数字 id、红提示也写不出 SKU 名。
 *    留在选项里 ≠ 能保存：不是这家供的行会被标红，保存 / 提交前必须删掉或换掉（后端同口径硬拦）。
 */
import type { JscArchiveVO } from '@/views/jsc/components/archiveRegistry'
import type { JscProductSupplierVO } from '@/api/jsc/basedata/product'

/** 商品精简列表里的一项（list-simple 带 suppliers 子表） */
export type ProductOption = JscArchiveVO & { suppliers?: JscProductSupplierVO[] }

/** 这个 SKU 有没有登记由这家供应商供货（子表里有行就算，不看 isDefault） */
export const isSuppliedBy = (product: ProductOption | undefined, supplierId: number | undefined | null): boolean => {
  if (!product || supplierId == null) return false
  return (product.suppliers || []).some((rel) => rel.supplierId === supplierId)
}

/**
 * 下拉该显示哪些 SKU。
 * @param products      list-simple 取回来的全部商品
 * @param supplierId    单头供应商；空 = 不过滤
 * @param selectedIds   各行当前已选的 productId（换供应商后这些行要先留着显示，再由页面标红提示用户处理）
 */
export const filterProductOptions = (
  products: ProductOption[],
  supplierId: number | undefined | null,
  selectedIds: (number | undefined | null)[] = []
): ProductOption[] => {
  if (supplierId == null) return products
  const keep = new Set<number>()
  selectedIds.forEach((id) => {
    if (id != null) keep.add(id)
  })
  return products.filter((product) => isSuppliedBy(product, supplierId) || (product.id != null && keep.has(product.id)))
}

/** 这家供应商登记供货的 SKU 有几个（= 0 时下拉要给一句更贴切的话） */
export const countSuppliedProducts = (products: ProductOption[], supplierId: number | undefined | null): number =>
  supplierId == null ? 0 : products.filter((product) => isSuppliedBy(product, supplierId)).length

/** 行上的 SKU 不是单头供应商登记供的 → true（页面标红、保存前拦） */
export const rowSupplierMismatch = (
  row: { productId?: number | null; productSuppliers?: JscProductSupplierVO[] | null },
  supplierId: number | undefined | null
): boolean => {
  if (supplierId == null || row.productId == null) return false
  return !(row.productSuppliers || []).some((rel) => rel.supplierId === supplierId)
}
