import request from '@/config/axios'

/** 我方抬头档案（04 表 5 jsc_our_header） */
export interface JscOurHeaderVO {
  id?: number
  nameCn: string // 中文公司名
  nameEn: string // 英文公司名
  regionType?: string // JscRegionTypeEnum：DOMESTIC 境内 / OVERSEAS 境外
  address?: string
  addressEn?: string
  creditCode?: string // 统一社会信用代码
  customsCode?: string // 海关注册编码
  phone?: string
  /** 开户行（第 6 步追加：合同导出“我方开户行”印真值，后端正在加字段） */
  bankName?: string
  /** 银行账号（同上） */
  accountNo?: string
  remark?: string
  /** 行标黄的提示：缺英文名或信用代码（报关时会用到）；空 = 不标黄。由后端判定 */
  warnTip?: string
  createTime?: Date
}

// 查询我方抬头分页：默认按创建顺序
export const getOurHeaderPage = (params: PageParam & Record<string, any>) => {
  return request.get<PageResult<JscOurHeaderVO[]>>({ url: '/jsc/our-header/page', params })
}

// 查询我方抬头详情
export const getOurHeader = (id: number): Promise<JscOurHeaderVO> => {
  return request.get({ url: '/jsc/our-header/get', params: { id } })
}

// 查询我方抬头精简列表（下拉用）
export const getSimpleOurHeaderList = (params?: Record<string, any>): Promise<JscOurHeaderVO[]> => {
  return request.get({ url: '/jsc/our-header/list-simple', params })
}

// 新增我方抬头
export const createOurHeader = (data: JscOurHeaderVO): Promise<number> => {
  return request.post({ url: '/jsc/our-header/create', data })
}

// 修改我方抬头
export const updateOurHeader = (data: JscOurHeaderVO) => {
  return request.put({ url: '/jsc/our-header/update', data })
}

// 删除我方抬头
export const deleteOurHeader = (id: number) => {
  return request.delete({ url: '/jsc/our-header/delete', params: { id } })
}
