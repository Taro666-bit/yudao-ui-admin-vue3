import request from '@/config/axios'

/** 商品分类（04 表 12 jsc_category；SKU 必须挂在叶子节点上） */
export interface JscCategoryVO {
  id?: number
  name: string // 分类名称
  parentId?: number // 上级分类，0 = 一级
  code?: string // 分类编码：2–4 位大写字母或数字，叶子分类必填
  sort?: number
  productCount?: number // 叶子节点上的商品数（页面显示用，后端带出）
  children?: JscCategoryVO[]
}

// 查询分类全量扁平列表（已按排序；页面自己拼成树）。默认按 sort 升序、id 升序
export const getCategoryList = (): Promise<JscCategoryVO[]> => {
  return request.get({ url: '/jsc/category/list' })
}

// 查询分类详情
export const getCategory = (id: number): Promise<JscCategoryVO> => {
  return request.get({ url: '/jsc/category/get', params: { id } })
}

// 查询分类精简扁平列表（下拉用；字段：id、name、parentId、code、sort）
export const getSimpleCategoryList = (params?: Record<string, any>): Promise<JscCategoryVO[]> => {
  return request.get({ url: '/jsc/category/list-simple', params })
}

// 新增分类
export const createCategory = (data: JscCategoryVO): Promise<number> => {
  return request.post({ url: '/jsc/category/create', data })
}

// 修改分类
export const updateCategory = (data: JscCategoryVO) => {
  return request.put({ url: '/jsc/category/update', data })
}

// 批量重排排序号（第 14 批 #5：【上移】【下移】后，把这一组兄弟按新顺序一次提交；ids 的下标就是新的 sort）
export const updateCategorySortBatch = (data: { parentId: number; ids: number[] }) => {
  return request.put({ url: '/jsc/category/update-sort-batch', data })
}

// 删除分类（有子节点或挂着商品 → 后端拦住并提示先挪走）
export const deleteCategory = (id: number) => {
  return request.delete({ url: '/jsc/category/delete', params: { id } })
}
