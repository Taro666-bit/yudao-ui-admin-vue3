/**
 * 档案下拉（ArchiveSelect / ArchiveQuickCreate）用到的各类档案的取数、显示名、+新建权限。
 * 四类下拉旁才放 +新建：供应商、服务商、收货人抬头、商品分类（03 〇节表 + 第 2 批 B-1）。
 * 项目、店铺、海外仓、我方抬头归超管维护，下拉旁不放 +新建，找不到时提示“请联系管理员添加”；
 * 商品下拉旁也不放（正式商品只能从选品审批通过产生）。
 */
import * as ProjectApi from '@/api/jsc/basedata/project'
import * as ShopApi from '@/api/jsc/basedata/shop'
import * as WarehouseApi from '@/api/jsc/basedata/warehouse'
import * as OurHeaderApi from '@/api/jsc/basedata/our-header'
import * as SupplierApi from '@/api/jsc/basedata/supplier'
import * as ServiceProviderApi from '@/api/jsc/basedata/service-provider'
import * as ConsigneeApi from '@/api/jsc/basedata/consignee'
import * as CategoryApi from '@/api/jsc/basedata/category'
import * as ProductApi from '@/api/jsc/basedata/product'

export type JscArchive =
  | 'project'
  | 'shop'
  | 'warehouse'
  | 'ourHeader'
  | 'supplier'
  | 'serviceProvider'
  | 'consignee'
  | 'category'
  | 'product'

export type JscArchiveVO = { id?: number; children?: JscArchiveVO[] } & Record<string, any>

/** 放 +新建 的四类档案 → 用它自己的 create 标识 */
export const JSC_ARCHIVE_PLUS_PERMISSION: Partial<Record<JscArchive, string>> = {
  supplier: 'jsc:supplier:create',
  serviceProvider: 'jsc:service-provider:create',
  consignee: 'jsc:consignee:create',
  category: 'jsc:category:create'
}

export const JSC_ARCHIVE_TITLE: Record<JscArchive, string> = {
  project: '项目',
  shop: '店铺',
  warehouse: '海外仓',
  ourHeader: '我方抬头',
  supplier: '供应商',
  serviceProvider: '服务商',
  consignee: '收货人抬头',
  category: '商品分类',
  product: '商品'
}

/** 下拉里怎么显示一条档案 */
export const JSC_ARCHIVE_LABEL: Record<JscArchive, (item: JscArchiveVO) => string> = {
  project: (item) => item.name,
  shop: (item) => item.name,
  warehouse: (item) => item.name,
  ourHeader: (item) => item.nameCn,
  supplier: (item) => item.name,
  serviceProvider: (item) => item.name,
  consignee: (item) => item.nameEn,
  category: (item) => item.name,
  product: (item) => `${item.sku}（${item.name}）`
}

/** 下拉用的精简列表（各档案的 list-simple 接口；启用/停用等过滤由后端做，params 透传给后端） */
export const getArchiveSimpleList = (
  archive: JscArchive,
  params?: Record<string, any>
): Promise<JscArchiveVO[]> => {
  switch (archive) {
    case 'project':
      return ProjectApi.getSimpleProjectList(params)
    case 'shop':
      return ShopApi.getSimpleShopList(params)
    case 'warehouse':
      return WarehouseApi.getSimpleWarehouseList(params)
    case 'ourHeader':
      return OurHeaderApi.getSimpleOurHeaderList(params)
    case 'supplier':
      return SupplierApi.getSimpleSupplierList(params)
    case 'serviceProvider':
      return ServiceProviderApi.getSimpleServiceProviderList(params)
    case 'consignee':
      return ConsigneeApi.getSimpleConsigneeList(params)
    case 'category':
      return CategoryApi.getSimpleCategoryList(params)
    case 'product':
      return ProductApi.getSimpleProductList(params)
  }
}
