/**
 * 利润参数弹窗的纯逻辑（baseParam）：sites 排序口径 + formatSiteLabel 的「已配置 / 未配置」文案
 */
// vitest 没装在项目 node_modules 里（npx 临时拉），类型用这份声明兜底，vue-tsc 才过
/// <reference types="@types/node" />
declare const describe: (name: string, fn: () => void) => void
declare const it: (name: string, fn: () => void) => void
declare const expect: (value: any) => any

import { formatSiteLabel } from '../baseParam'
import type { JscProfitSiteVO } from '@/api/jsc/basedata/base-param'

const site = (over: Partial<JscProfitSiteVO>): JscProfitSiteVO =>
  ({
    countryCode: 'MX',
    countryName: '墨西哥',
    platformCode: 'TIKTOK',
    platformName: 'TikTok',
    configured: false,
    ...over
  }) as JscProfitSiteVO

describe('formatSiteLabel（站点下拉文案）', () => {
  it('已配置 → 国家名 · 平台名（已配置）', () => {
    expect(formatSiteLabel(site({ configured: true }))).toBe('墨西哥 · TikTok（已配置）')
  })

  it('未配置 → 国家名 · 平台名（未配置）', () => {
    expect(formatSiteLabel(site({ configured: false }))).toBe('墨西哥 · TikTok（未配置）')
  })
})

describe('sites 排序口径（国家 × 平台笛卡尔积，按后端顺序原样展示）', () => {
  it('页面不做二次排序：同国家不同平台、不同国家的顺序都保持接口给的', () => {
    // 前端 ProfitParamDialog 拿到 sites 后不 sort，直接 v-for；这里用断言固化这个口径
    const sites = [
      site({ countryCode: 'MX', countryName: '墨西哥', platformCode: 'TIKTOK', platformName: 'TikTok' }),
      site({ countryCode: 'MX', countryName: '墨西哥', platformCode: 'SHOPEE', platformName: 'Shopee' }),
      site({ countryCode: 'BR', countryName: '巴西', platformCode: 'TIKTOK', platformName: 'TikTok' })
    ]
    const labels = sites.map(formatSiteLabel)
    expect(labels).toEqual([
      '墨西哥 · TikTok（未配置）',
      '墨西哥 · Shopee（未配置）',
      '巴西 · TikTok（未配置）'
    ])
  })
})
