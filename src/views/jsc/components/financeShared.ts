import { toMillis } from '@/views/jsc/shipping/workbench/progress'
import type { JscVesselVO } from '@/api/jsc/shipping/vessel'

/**
 * 第 6 步（合同与付款）的纯函数：逾期判断、缺项标签、付款申请文案、来源文案、船讯下拉。
 * 渲染函数必须容错（第 4 步教训）：日期一律走 progress.ts 的 toMillis，解析不了返回 false / 空。
 * 本文件必须保持“纯”（spec 在 node 里裸跑）：有副作用的依赖（权限、axios）只能在函数内动态 import。
 */

/** 已逾期：UNPAID 且到期日 < 今天 0 点（dateStr 是 yyyy-MM-dd 字符串，也可能是数字兜底） */
export const isOverdue = (dueDate?: string | number | null, status?: string | null, now = Date.now()): boolean => {
  if (status !== 'UNPAID') return false
  const ms = toMillis(dueDate)
  if (Number.isNaN(ms)) return false
  // 到期日当天不算逾期，过了当天 24 点才算：比“今天 0 点”早
  const todayStart = new Date(new Date(now).toLocaleDateString('en-CA') + 'T00:00:00').getTime()
  return ms < todayStart
}

/** 缺项代码 → 标签（03 的 425 行“缺开票抬头 / 缺中文品名”） */
export const MISSING_FIELD_LABEL: Record<string, string> = {
  INVOICE_TITLE: '缺开票抬头',
  CN_NAME: '缺中文品名'
}

export const missingFieldLabel = (code?: string | null): string =>
  (code && MISSING_FIELD_LABEL[code]) || ''

/** 行上的缺项标签列表（两样都缺就都显示，顺序固定） */
export const missingLabelsOf = (missingFields?: string[] | null): string[] =>
  (missingFields || []).map(missingFieldLabel).filter(Boolean)

/** 缺项筛选项（03 的 431 行“全部 / 缺开票抬头 / 缺中文品名”；'' = 全部） */
export const MISSING_TYPE_OPTIONS = [
  { label: '全部', value: '' },
  { label: '缺开票抬头', value: 'INVOICE_TITLE' },
  { label: '缺中文品名', value: 'CN_NAME' }
]

/** 日期 “yyyy-MM-dd” → “Y 月 M 月 D 日”（不带前导零；解析不了原样返回，空返回 “-”） */
export const cnDateText = (value?: string | null): string => {
  if (!value) return '-'
  const parts = String(value).split('-')
  if (parts.length < 3) return String(value)
  return `${Number(parts[0])} 年 ${Number(parts[1])} 月 ${Number(parts[2])} 日`
}

/** 合同【确认】框文案（03 的 447 行：“起算日 X 月 X 日，到期日 Y 月 Y 日”） */
export const contractConfirmText = (startDate?: string | null, dueDate?: string | null): string =>
  `起算日 ${cnDateText(startDate)}，到期日 ${cnDateText(dueDate)}`

/** 付款单来源文案（03 的 1025 行：正报合同 / 买单结算单 / 直发结算单；v1.32 前叫“散货结算单”） */
export const paymentSourceText = (billType?: string | null, sourceType?: string | null): string => {
  if (sourceType === 'BULK') return '直发结算单'
  return billType === 'BUYOUT' ? '买单结算单' : '正报合同'
}

/** 报关单号列（03 的 424～427 行）：HKC 开头 = 还没回填海关单号，显示灰字，悬停提示 */
export const declNoDisplay = (
  declNos?: string | null
): { text: string; gray: boolean; tip?: string } => {
  const text = (declNos || '').trim()
  if (!text) return { text: '-', gray: true }
  if (text.startsWith('HKC')) return { text, gray: true, tip: '海关报关单号未回填' }
  return { text, gray: false }
}

/** 币种 → 显示名（CNY 人民币优先；其它原样） */
export const currencyText = (currency?: string | null): string => {
  if (!currency) return '-'
  return currency === 'CNY' ? '人民币' : currency
}

/** 船讯下拉（采购结算 / 物流费用付款 / 费用弹窗三处共用；§3.1 没有专门下拉接口）。
 *  不筛 status（评审 B13：到港后的费用单 / 结算单也要能选）；没 jsc:vessel:query 权限直接不调（评审 A8，
 *  axios 拦截器对 403 会先弹红通知）。返回 []，调用方兜底。
 *  权限 / 接口走函数内动态 import（模块级 import 会把 user store 拖进 node 里的 spec）。 */
export const loadVesselOptions = async (pageSize = 100): Promise<JscVesselVO[]> => {
  const { checkPermi } = await import('@/utils/permission')
  const map = new Map<number, JscVesselVO>()
  if (checkPermi(['jsc:vessel:query'])) {
    try {
      const { getVesselPage } = await import('@/api/jsc/shipping/vessel')
      const data = await getVesselPage({ pageNo: 1, pageSize })
      for (const item of data.list || []) {
        if (item.id) map.set(item.id, item)
      }
    } catch {
      // 忽略单路失败，继续尝试另一路
    }
  }
  if (checkPermi(['jsc:simple-shipping:query'])) {
    try {
      const { getSimpleVesselPage } = await import('@/api/jsc/shipping/simple')
      const data = await getSimpleVesselPage({ pageNo: 1, pageSize, tab: 'all' })
      for (const item of data.list || []) {
        if (item.id && !map.has(item.id)) {
          map.set(item.id, { id: item.id, voyage: item.voyage } as JscVesselVO)
        }
      }
    } catch {
      // 忽略
    }
  }
  return [...map.values()]
}
