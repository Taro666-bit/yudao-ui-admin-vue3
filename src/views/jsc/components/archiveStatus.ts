import { CommonStatusEnum } from '@/utils/constants'

/** 有启用 / 停用的档案在列表里的最小形状 */
export interface JscStatusRow {
  id?: number
  status?: number
}

/** 这一行现在是不是启用；没返回 status 的按启用算 */
export const isArchiveEnabled = (row: JscStatusRow) => row.status !== CommonStatusEnum.DISABLE

/**
 * 列表行上的【启用】【停用】（第 14 批 #4）。
 * 只改状态走各档案的 update-status 接口（第 16 批 #4）：不取详情、不整条提交，不会覆盖别人刚改的子表。
 */
export const toggleArchiveStatus = async <T extends JscStatusRow>(
  row: T,
  api: { updateStatus: (data: { id: number; status: number }) => Promise<unknown> }
) => {
  await api.updateStatus({
    id: row.id!,
    status: isArchiveEnabled(row) ? CommonStatusEnum.DISABLE : CommonStatusEnum.ENABLE
  })
}
