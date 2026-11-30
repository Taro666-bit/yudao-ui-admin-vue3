import request from '@/config/axios'

/** 清关资料来源：SYSTEM 系统默认 / USER 物流加的 */
export type JscClearanceChecklistSource = 'SYSTEM' | 'USER'

/** 清关资料清单行（§3.9） */
export interface JscClearanceChecklistItemVO {
  id?: number
  vesselId?: number
  itemName: string
  checked: boolean
  fileUrl?: string | null
  sort: number
  source?: JscClearanceChecklistSource | null
  /** 本地用的临时 key（新增行没有 id，列表 v-for 用） */
  _key?: number
}

/** 整体替换保存（库里有效行不在请求里 → 逻辑删） */
export interface JscClearanceChecklistSaveReqVO {
  vesselId: number
  items: { id?: number; itemName: string; checked: boolean; fileUrl?: string | null; sort: number }[]
}

// 读清单（按 sort, id；权限 jsc:vessel:query）
export const getClearanceChecklist = (vesselId: number): Promise<JscClearanceChecklistItemVO[]> => {
  return request.get({ url: '/jsc/clearance-checklist/get', params: { vesselId } })
}

// 整体替换保存（权限 jsc:clearance-checklist:update；无状态限制）
export const saveClearanceChecklist = (data: JscClearanceChecklistSaveReqVO) => {
  return request.put({ url: '/jsc/clearance-checklist/save', data })
}
