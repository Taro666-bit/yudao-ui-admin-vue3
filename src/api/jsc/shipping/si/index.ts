import request from '@/config/axios'
import type { JscMissingFieldVO } from '@/api/jsc/shipping/container'

/** 截单表头（§3.7.1；船司信息可改） */
export interface JscSiHeaderVO {
  voyage: string
  shipperName: string
  consigneeName: string
  consigneeAddress?: string | null
  consigneeTaxNo?: string | null
  destPort: string
  marks?: string | null
}

/** 截单明细行（数量只读） */
export interface JscSiItemVO {
  loadItemId: number
  containerId: number
  containerNo?: string | null
  sku?: string | null
  name?: string | null
  englishName?: string | null
  qty: number
  boxes?: number | null
  gw?: number | null
  nw?: number | null
  volume?: number | null
  /** 体积是不是估算的（2026-12-03 v1.1：商品没填外箱尺寸，按单件体积 × 件数估的） */
  volumeEstimated?: boolean | null
  confirmed: boolean
}

/** 截单预填（§3.7 preview；只读不写库） */
export interface JscSiPreviewVO {
  vesselId: number
  blNo: string
  /** = 当前最大版本 + 1，首次 1 */
  nextVersion: number
  submitted: boolean
  /** 该提单号下未核对且有装货数据的柜子数（弹窗顶部黄条 N） */
  uncheckedContainerCount: number
  header: JscSiHeaderVO
  items: JscSiItemVO[]
  totals: { qty: number; boxes?: number | null; gw?: number | null; nw?: number | null; volume?: number | null }
  missingFields: JscMissingFieldVO[]
}

/** 提交入参（§3.7.1） */
export interface JscSiSubmitReqVO {
  vesselId: number
  blNo: string
  header: JscSiHeaderVO
}

/** 版本列表行（§3.7 list-versions；按 version 降序） */
export interface JscSiVersionVO {
  siId: number
  version: number
  isLatest: boolean
  needResubmit: boolean
  submitTime?: string | null
  submitterName?: string | null
  totalQty?: number | null
  voyage?: string | null
}

// 截单预填（未出运 + blNo 非空 + 该提单号下有装货数据；否则后端拦）
export const getSiPreview = (params: { vesselId: number; blNo: string }): Promise<JscSiPreviewVO> => {
  return request.get({ url: '/jsc/si/preview', params })
}

// 提交截单（返回新截单版本 id）
export const submitSi = (data: JscSiSubmitReqVO): Promise<number> => {
  return request.put({ url: '/jsc/si/submit', data })
}

// 导出截单（Excel 流；文件名由响应头带 截单-{voyage}-V{version}.xlsx）
export const exportSi = (siId: number) => {
  return request.download({ url: '/jsc/si/export', params: { siId } })
}

// 版本列表（按 version 降序；船讯转出运后后端拦）
export const getSiVersionList = (params: { vesselId: number; blNo: string }): Promise<JscSiVersionVO[]> => {
  return request.get({ url: '/jsc/si/list-versions', params })
}
