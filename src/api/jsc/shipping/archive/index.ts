import request from '@/config/axios'

/** 资料来源：MANUAL 手工上传；AUTO_* 由来源单据联动（不能手动删） */
export type JscArchiveSource = 'MANUAL' | `AUTO_${string}`

/** 档案袋里的资料（§3.8 JscArchiveFileRespVO） */
export interface JscArchiveFileVO {
  id: number
  vesselId: number
  blNo?: string | null
  docType: string
  supplierId?: number | null
  supplierName?: string | null
  inspectionItemId?: number | null
  fileUrl: string
  fileName?: string | null
  source: JscArchiveSource
  bizId?: number | null
  remark?: string | null
  createTime?: string | null
  creatorName?: string | null
}

/** 档案完整度（同 get-progress 的 archive 块） */
export interface JscArchiveCompletenessVO {
  total: number
  uploaded: number
  items: { docType: string; required: number; uploaded: number; missingNames?: string[] }[]
}

/** 上传入参（文件先走芋道 /infra/file/upload 拿 url） */
export interface JscArchiveUploadReqVO {
  vesselId: number
  docType: string
  blNo?: string | null
  supplierId?: number | null
  fileName: string
  fileUrl: string
  remark?: string | null
}

// 上传资料（docType = BL 时 blNo 必填且须是本船讯某柜提单号；INVOICE 时 supplierId 必填且须是装过货的供应商）
export const uploadArchive = (data: JscArchiveUploadReqVO): Promise<number> => {
  return request.post({ url: '/jsc/archive/upload', data })
}

// 删除资料（只能删 source = MANUAL 的）
export const deleteArchive = (id: number) => {
  return request.delete({ url: '/jsc/archive/delete', params: { id } })
}

// 档案袋列表
export const getArchiveList = (vesselId: number): Promise<JscArchiveFileVO[]> => {
  return request.get({ url: '/jsc/archive/list', params: { vesselId } })
}

// 资料完整度
export const getArchiveCompleteness = (vesselId: number): Promise<JscArchiveCompletenessVO> => {
  return request.get({ url: '/jsc/archive/completeness', params: { vesselId } })
}
