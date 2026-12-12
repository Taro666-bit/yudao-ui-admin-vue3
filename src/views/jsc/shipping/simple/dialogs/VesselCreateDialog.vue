<template>
  <Dialog
    v-model="visible"
    :title="formData.id ? '编辑简版出运' : '新建出运（简版）'"
    width="640px"
  >
    <el-alert
      v-if="isDeparted"
      type="info"
      :closable="false"
      class="!mb-14px"
      title="出运后仅可修改预计到港日、截单时间、船司、清关公司与备注"
    />
    <el-form ref="formRef" :model="formData" :rules="rules" label-width="100px">
      <el-row :gutter="16">
        <el-col :span="12">
          <el-form-item label="船名/航次" prop="voyage">
            <el-input
              v-model="formData.voyage"
              :disabled="isDeparted"
              placeholder="如 XIN QUAN ZHOU/160W"
            />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="目的国" prop="destCountry">
            <el-select
              v-model="formData.destCountry"
              :disabled="isDeparted || countryLocked"
              filterable
              placeholder="请选择目的国"
              class="w-1/1"
            >
              <el-option
                v-for="d in countryOptions"
                :key="d.value"
                :label="d.label"
                :value="d.value"
              />
            </el-select>
            <div v-if="countryLocked && !isDeparted" class="text-12px text-gray-400">
              柜内已装货，如需换目的国请先移出货物
            </div>
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="起运港" prop="pol">
            <el-input v-model="formData.pol" :disabled="isDeparted" placeholder="如 宁波（选填）" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="目的港" prop="pod">
            <el-input v-model="formData.pod" :disabled="isDeparted" placeholder="如 吉达" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="截单日期" prop="siDeadline">
            <el-date-picker
              v-model="formData.siDeadline"
              type="datetime"
              value-format="YYYY-MM-DD HH:mm:ss"
              :default-time="defaultSiTime"
              placeholder="选填 · 提前 3 天提醒"
              class="!w-1/1"
            />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="清关公司" prop="clearanceProviderId">
            <el-select
              v-model="formData.clearanceProviderId"
              filterable
              clearable
              placeholder="暂不选（到港前可后补）"
              class="w-1/1"
            >
              <el-option
                v-for="sp in providerOptions"
                :key="sp.id"
                :label="sp.servicePort ? `${sp.name}（${sp.servicePort}）` : sp.name"
                :value="sp.id!"
              />
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="预计开船日" prop="etd">
            <el-date-picker
              v-model="formData.etd"
              type="date"
              :disabled="isDeparted"
              value-format="YYYY-MM-DD"
              placeholder="选填"
              class="!w-1/1"
            />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="预计到港日" prop="eta">
            <el-date-picker
              v-model="formData.eta"
              type="date"
              value-format="YYYY-MM-DD"
              placeholder="选填 · 出运时必补"
              class="!w-1/1"
            />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="船司" prop="shippingCompany">
            <el-input v-model="formData.shippingCompany" placeholder="如 COSCO（选填）" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="放货方式" prop="releaseMethod">
            <el-radio-group v-model="formData.releaseMethod" :disabled="isDeparted">
              <el-radio value="TELEX">电放</el-radio>
              <el-radio value="ORIGINAL">正本提单</el-radio>
            </el-radio-group>
          </el-form-item>
        </el-col>
        <el-col :span="24">
          <el-form-item label="备注" prop="remark">
            <el-input v-model="formData.remark" placeholder="选填" maxlength="500" />
          </el-form-item>
        </el-col>
      </el-row>
      <div class="text-12px text-gray-400">
        必填仅船名/航次、目的国、目的港；截关/VGM/抬头/收货人/成交方式等细节简版不录。
      </div>
    </el-form>
    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="primary" :loading="submitting" @click="handleSubmit">
        {{ formData.id ? '保存修改' : '确定并进入详情' }}
      </el-button>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import { DICT_TYPE, getStrDictOptions } from '@/utils/dict'
import * as SimpleApi from '@/api/jsc/shipping/simple'
import type { SimpleVesselDetailRespVO } from '@/api/jsc/shipping/simple'
import { getSimpleServiceProviderList, type JscServiceProviderVO } from '@/api/jsc/basedata/service-provider'
import { fmtDate } from '../simpleHelpers'

defineOptions({ name: 'JscSimpleVesselCreateDialog' })

const message = useMessage()
const emit = defineEmits<{ success: [vesselId: number] }>()

const visible = ref(false)
const submitting = ref(false)
const formRef = ref()
const isDeparted = ref(false)
const countryLocked = ref(false)
const providerOptions = ref<JscServiceProviderVO[]>([])
const countryOptions = computed(() => getStrDictOptions(DICT_TYPE.JSC_COUNTRY))
const defaultSiTime = new Date(2000, 0, 1, 18, 0, 0)

const emptyForm = () => ({
  id: undefined as number | undefined,
  voyage: '',
  destCountry: '',
  pol: '',
  pod: '',
  etd: '' as string | undefined,
  eta: '' as string | undefined,
  siDeadline: '' as string | undefined,
  shippingCompany: '',
  releaseMethod: 'TELEX',
  clearanceProviderId: undefined as number | undefined,
  remark: ''
})

const formData = reactive(emptyForm())

const rules = {
  voyage: [{ required: true, message: '船名/航次不能为空', trigger: 'blur' }],
  destCountry: [{ required: true, message: '目的国不能为空', trigger: 'change' }],
  pod: [{ required: true, message: '目的港不能为空', trigger: 'blur' }]
}

const loadProviders = async () => {
  try {
    providerOptions.value = await getSimpleServiceProviderList()
  } catch {
    providerOptions.value = []
  }
}

const normalizeDateTime = (val?: string | number | number[] | null): string => {
  if (!val) return ''
  if (Array.isArray(val) && val.length >= 5) {
    const [y, m, d, hh, mm, ss = 0] = val
    return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')} ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`
  }
  const s = String(val).replace('T', ' ')
  return s.length === 16 ? `${s}:00` : s.slice(0, 19)
}

const openCreate = (presetCountry?: string) => {
  Object.assign(formData, emptyForm())
  if (presetCountry) formData.destCountry = presetCountry
  isDeparted.value = false
  countryLocked.value = false
  visible.value = true
  loadProviders()
  nextTick(() => formRef.value?.clearValidate())
}

const openEdit = (detail: SimpleVesselDetailRespVO) => {
  Object.assign(formData, {
    id: detail.id,
    voyage: detail.voyage || '',
    destCountry: detail.destCountry || '',
    pol: detail.pol || '',
    pod: detail.pod || '',
    etd: fmtDate(detail.etd) || '',
    eta: fmtDate(detail.eta) || '',
    siDeadline: normalizeDateTime(detail.siDeadline) || '',
    shippingCompany: detail.shippingCompany || '',
    releaseMethod: detail.releaseMethod || 'TELEX',
    clearanceProviderId: detail.clearanceProviderId ?? undefined,
    remark: detail.remark || ''
  })
  isDeparted.value = detail.status !== 'NOT_DEPARTED'
  countryLocked.value = detail.containers.some((c) => c.loadItems.length > 0)
  visible.value = true
  loadProviders()
  nextTick(() => formRef.value?.clearValidate())
}

const handleSubmit = async () => {
  await formRef.value?.validate()
  submitting.value = true
  try {
    const payload = {
      voyage: formData.voyage.trim(),
      destCountry: formData.destCountry,
      pol: formData.pol?.trim() || undefined,
      pod: formData.pod.trim(),
      etd: formData.etd || undefined,
      eta: formData.eta || undefined,
      siDeadline: formData.siDeadline || undefined,
      shippingCompany: formData.shippingCompany?.trim() || undefined,
      releaseMethod: formData.releaseMethod || 'TELEX',
      clearanceProviderId: formData.clearanceProviderId ?? null,
      remark: formData.remark?.trim() || undefined
    }
    if (formData.id) {
      await SimpleApi.updateSimpleVessel({ id: formData.id, ...payload })
      message.success('已保存出运单信息')
      visible.value = false
      emit('success', formData.id)
    } else {
      const id = await SimpleApi.createSimpleVessel(payload)
      message.success('已新建简版出运单')
      visible.value = false
      emit('success', id)
    }
  } finally {
    submitting.value = false
  }
}

defineExpose({ openCreate, openEdit })
</script>
