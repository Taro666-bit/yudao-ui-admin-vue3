// vitest 没装在项目 node_modules 里（npx 临时拉），类型用这份声明兜底，ts:check 才过
/// <reference types="@types/node" />
declare const describe: (name: string, fn: () => void) => void
declare const it: (name: string, fn: () => void) => void
declare const expect: (value: any) => any

import { buildVesselPayload, type VesselFormState } from './vesselFormPayload'

// ======================== 夹具 ========================

/** 一份填好的新建表单（没有 id）；必填两项已通过 el-form 校验 */
const filled = (over?: number | null): VesselFormState => ({
  voyage: 'COSCO ELA / 003E',
  pol: '宁波',
  pod: '桑托斯',
  destCountry: 'BR',
  ourHeaderId: 11,
  consigneeId: 21,
  releaseMethod: 'TELEX',
  overseasConsigneeHeaderId: over
})

// ======================== v1.29：报关境外收货人新建也传 ========================

describe('buildVesselPayload · 报关境外收货人', () => {
  it('新建（没有 id）选了第二条境外抬头 → 入参原样带出去，不能像以前那样被剔除', () => {
    const payload = buildVesselPayload(filled(10302))
    expect(payload.id).toBeUndefined()
    expect('overseasConsigneeHeaderId' in payload).toBe(true)
    expect(payload.overseasConsigneeHeaderId).toBe(10302)
  })

  it('编辑（有 id）选了哪条也照传', () => {
    const payload = buildVesselPayload({ ...filled(10303), id: 5, version: 2 })
    expect(payload.id).toBe(5)
    expect(payload.version).toBe(2)
    expect(payload.overseasConsigneeHeaderId).toBe(10303)
  })

  it('没选（undefined）→ 字段照样在、值是 undefined，交给后端兜底取"境外"第一条', () => {
    const payload = buildVesselPayload(filled(undefined))
    expect('overseasConsigneeHeaderId' in payload).toBe(true)
    expect(payload.overseasConsigneeHeaderId).toBeUndefined()
  })

  it('没选（null）→ 原样带 null，不剔除、不替换成别的 id', () => {
    const payload = buildVesselPayload(filled(null))
    expect('overseasConsigneeHeaderId' in payload).toBe(true)
    expect(payload.overseasConsigneeHeaderId).toBeNull()
  })
})

// ======================== 基线：其余字段不丢不改 ========================

describe('buildVesselPayload · 基线', () => {
  it('必填两项原样带出，其余表单字段一个不少', () => {
    const form: VesselFormState = {
      ...filled(10302),
      loadingDate: '2026-12-08',
      etd: '2026-12-09',
      siDeadline: '2026-12-01 18:00:00',
      shippingCompany: 'COSCO',
      incoterm: null,
      packType: null
    }
    const payload = buildVesselPayload(form)
    expect(payload.ourHeaderId).toBe(11)
    expect(payload.consigneeId).toBe(21)
    expect(payload.voyage).toBe('COSCO ELA / 003E')
    expect(payload.destCountry).toBe('BR')
    expect(payload.releaseMethod).toBe('TELEX')
    expect(payload.loadingDate).toBe('2026-12-08')
    expect(payload.siDeadline).toBe('2026-12-01 18:00:00')
    expect(payload.shippingCompany).toBe('COSCO')
    expect(payload.incoterm).toBeNull()
    expect(payload.packType).toBeNull()
    // 不能把表单外的字段塞进来
    expect(Object.keys(payload).sort()).toEqual(
      [
        'voyage', 'pol', 'pod', 'destCountry', 'ourHeaderId', 'consigneeId', 'releaseMethod',
        'overseasConsigneeHeaderId', 'loadingDate', 'etd', 'siDeadline', 'shippingCompany', 'incoterm', 'packType'
      ].sort()
    )
  })

  it('不改动传入的表单对象（展开成新对象）', () => {
    const form = filled(10302)
    const payload = buildVesselPayload(form)
    expect(payload).not.toBe(form)
    expect(form.ourHeaderId).toBe(11)
  })
})
