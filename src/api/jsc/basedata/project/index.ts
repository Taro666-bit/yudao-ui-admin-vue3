import request from '@/config/axios'

/** 项目档案（04 表 1 jsc_project） */
export interface JscProjectVO {
  id?: number
  name: string
  ownerUserId?: number // 项目负责人（只是称呼，不决定数据范围）
  ownerUserName?: string // 负责人昵称（列表显示用，后端带出）
  countryCodes?: string[] // 涉及国家/地区，字典 jsc_country 的值
  sort?: number
  status?: number // CommonStatusEnum 0 启用 / 1 停用
  remark?: string
  createTime?: Date
}

/** 项目成员（04 表 2 jsc_project_member） */
export interface JscProjectMemberVO {
  id: number
  projectId: number
  userId: number
}

/** 项目负责人候选人（第 14 批 #3：只返回有运营角色——运营主管、运营员工——的启用用户） */
export interface JscProjectOwnerVO {
  userId: number
  nickname: string
}

// 查询项目负责人候选人
export const getProjectOwnerList = (): Promise<JscProjectOwnerVO[]> => {
  return request.get({ url: '/jsc/project/owner-list' })
}

// 查询项目分页：默认 启用在前、按排序号排
export const getProjectPage = (params: PageParam & Record<string, any>) => {
  return request.get<PageResult<JscProjectVO[]>>({ url: '/jsc/project/page', params })
}

// 查询项目详情
export const getProject = (id: number): Promise<JscProjectVO> => {
  return request.get({ url: '/jsc/project/get', params: { id } })
}

// 查询项目精简列表（下拉用，只返回启用的；params 透传给后端）
export const getSimpleProjectList = (params?: Record<string, any>): Promise<JscProjectVO[]> => {
  return request.get({ url: '/jsc/project/list-simple', params })
}

/**
 * 取某个项目的「涉及国家」（v1.33 采购单 / 补货申请的国家下拉按它收窄）。
 * 走 list-simple 而不是 getProject：getProject 要 jsc:project:query 权限，采购主管 / 运营员工没有，
 * 芋道对无权限的查询不报错、返回 200 + data:null，会让下拉静默退化成「列全部国家」。
 * list-simple 登录即可调、返回里带 countryCodes。接口失败或找不到项目 → 返回 null，由调用方决定怎么处理。
 */
export const getProjectCountryCodes = async (projectId: number): Promise<string[] | null> => {
  const list = (await getSimpleProjectList().catch(() => null)) || []
  return list.find((project) => project.id === projectId)?.countryCodes ?? null
}

// 新增项目
export const createProject = (data: JscProjectVO): Promise<number> => {
  return request.post({ url: '/jsc/project/create', data })
}

// 修改项目（保存负责人时后端自动把负责人并进成员）
export const updateProject = (data: JscProjectVO) => {
  return request.put({ url: '/jsc/project/update', data })
}

// 删除项目（已被单据引用时后端拦住并返回在用的单据）
export const deleteProject = (id: number) => {
  return request.delete({ url: '/jsc/project/delete', params: { id } })
}

// 查询项目的成员列表
export const getProjectMemberList = (projectId: number): Promise<JscProjectMemberVO[]> => {
  return request.get({ url: '/jsc/project/member-list', params: { projectId } })
}

// 给项目分配成员（整体替换）
export const assignProjectMember = (data: { projectId: number; userIds: number[] }) => {
  return request.post({ url: '/jsc/project/assign-member', data })
}
