import type { JscVesselFormVO } from '@/api/jsc/shipping/vessel'

/** 放货方式（去掉 null：单选组不吃 null，表单里只用 undefined） */
export type ReleaseMethod = NonNullable<JscVesselFormVO['releaseMethod']>

/** 船讯弹窗的表单状态：必填项在表单里允许先空着（el-form 校验），提交时已保证有值 */
export type VesselFormState = Omit<
  JscVesselFormVO,
  'ourHeaderId' | 'consigneeId' | 'releaseMethod' | 'overseasConsigneeHeaderId'
> & {
  ourHeaderId?: number
  consigneeId?: number
  releaseMethod?: ReleaseMethod | undefined
  overseasConsigneeHeaderId?: number | null
}

/**
 * 表单值 → 新建 / 编辑入参。必填两项（我方抬头 / 提单收货人）调用前已通过 el-form 校验，这里只是把类型收紧。
 *
 * v1.29：报关境外收货人（overseasConsigneeHeaderId）新建和编辑都照传——弹窗里选了哪条就存哪条。
 * 原来（v1.28 及之前）新建时不传这个字段、后端一律取"境外"第一条，编辑时才真传，那个格子选了白选。
 * 留空（undefined / null）也照传，由后端兜底：新建取"境外"第一条，编辑沿用原来的。
 */
export function buildVesselPayload(form: VesselFormState): JscVesselFormVO {
  return {
    ...form,
    ourHeaderId: form.ourHeaderId!,
    consigneeId: form.consigneeId!
  }
}
