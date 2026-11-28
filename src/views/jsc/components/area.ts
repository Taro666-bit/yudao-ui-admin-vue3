import { getAreaTree } from '@/api/system/area'

export interface JscAreaNode {
  id: number // 芋道区划码
  name: string
  children?: JscAreaNode[]
}

/**
 * 省 / 市两级级联用的树（04 4.4：行政区划直接用芋道自带的区划数据；供应商存 provinceId、city_id = 区划码）。
 * 芋道的树有省 / 市 / 区三级，这里砍到市级。
 */
export const getCityTree = async (): Promise<JscAreaNode[]> => {
  const tree = (await getAreaTree()) as JscAreaNode[]
  return tree.map((province) => ({
    id: province.id,
    name: province.name,
    children: (province.children || []).map((city) => ({ id: city.id, name: city.name }))
  }))
}

export const JSC_AREA_CASCADER_PROPS = { value: 'id', label: 'name', children: 'children' }
