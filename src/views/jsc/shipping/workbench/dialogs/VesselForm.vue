<template>
  <!-- 新建 / 编辑船讯弹窗（表单弹窗 860px；字段 = 03 页签① 船讯信息表） -->
  <Dialog
    v-model="dialogVisible"
    :title="formData.id ? '编辑船讯' : '新建船讯'"
    width="860px"
    :before-close="closeGuard.beforeClose"
  >
    <!-- 2026-12-09 版式修正：日期时间框要放 "YYYY-MM-DD HH:mm:ss"，一行塞 3 列只剩 75px 被截；
         改为一行 2 列；放货方式独占一行（两个单选和截关挤一列会换行重叠）。标签 140px 容下「报关境外收货人」 -->
    <el-form ref="formRef" :model="formData" :rules="rules" label-width="140px">
      <el-row :gutter="16">
        <el-col :span="12">
          <el-form-item label="船名/航次" prop="voyage">
            <el-input v-model="formData.voyage" placeholder="如 COSCO ELA / 003E" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="目的国" prop="destCountry">
            <el-select v-model="formData.destCountry" filterable placeholder="从国家字典选" class="w-1/1">
              <el-option
                v-for="dict in getStrDictOptions(DICT_TYPE.JSC_COUNTRY)"
                :key="dict.value"
                :label="dict.label"
                :value="dict.value"
              />
            </el-select>
            <!-- 放货方式默认、清关资料默认清单都按这个国家带出，可改 -->
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="起运港" prop="pol">
            <el-input v-model="formData.pol" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="目的港" prop="pod">
            <el-input v-model="formData.pod" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="装货日期" prop="loadingDate">
            <el-date-picker v-model="formData.loadingDate" type="date" value-format="YYYY-MM-DD" class="!w-1/1" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="开船日期" prop="etd">
            <el-date-picker v-model="formData.etd" type="date" value-format="YYYY-MM-DD" class="!w-1/1" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="到港日期" prop="eta">
            <el-date-picker v-model="formData.eta" type="date" value-format="YYYY-MM-DD" class="!w-1/1" />
          </el-form-item>
        </el-col>
        <el-col :span="24">
          <!-- 5 个截止时间：可后补；从订舱确认书抄 -->
          <div class="mb-6px mt-4px text-13px text-gray-500">截止时间（可后补，从订舱确认书抄）</div>
        </el-col>
        <el-col :span="12">
          <el-form-item label="开港" prop="openTime">
            <el-date-picker v-model="formData.openTime" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" class="!w-1/1" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="截单" prop="siDeadline">
            <el-date-picker v-model="formData.siDeadline" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" class="!w-1/1" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="截 VGM" prop="vgmDeadline">
            <el-date-picker v-model="formData.vgmDeadline" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" class="!w-1/1" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="截港" prop="cyDeadline">
            <el-date-picker v-model="formData.cyDeadline" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" class="!w-1/1" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="截关" prop="customsDeadline">
            <el-date-picker v-model="formData.customsDeadline" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" class="!w-1/1" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="放货方式" prop="releaseMethod">
            <el-radio-group v-model="formData.releaseMethod">
              <el-radio value="TELEX">电放</el-radio>
              <el-radio value="ORIGINAL">正本提单</el-radio>
            </el-radio-group>
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <!-- 我方抬头：找不到时提示“请联系管理员添加”，下拉旁不放 +新建 -->
          <el-form-item label="我方抬头" prop="ourHeaderId">
            <ArchiveSelect archive="ourHeader" v-model="formData.ourHeaderId" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <!-- 报关境外收货人：只列“境外”的我方抬头；默认带出境外那条 -->
          <el-form-item label="报关境外收货人" prop="overseasConsigneeHeaderId">
            <ArchiveSelect
              archive="ourHeader"
              v-model="formData.overseasConsigneeHeaderId"
              :filter="isOverseas"
            />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <!-- 提单收货人（目的国进口商）：+新建 -->
          <el-form-item label="提单收货人" prop="consigneeId">
            <ArchiveSelect
              archive="consignee"
              v-model="formData.consigneeId"
              plusNew
              :params="consigneeParams"
            />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="船司名称" prop="shippingCompany">
            <el-input v-model="formData.shippingCompany" placeholder="只记名称，不建档案" />
          </el-form-item>
        </el-col>
      </el-row>
    </el-form>
    <template #footer>
      <el-button @click="closeGuard.close(() => (dialogVisible = false))">取 消</el-button>
      <el-button type="primary" :loading="formLoading" @click="submitForm">确 定</el-button>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import { DICT_TYPE, getStrDictOptions } from '@/utils/dict'
import * as VesselApi from '@/api/jsc/shipping/vessel'
import type { JscVesselDetailVO, JscVesselFormVO } from '@/api/jsc/shipping/vessel'
import type { JscArchiveVO } from '@/views/jsc/components/archiveRegistry'
import ArchiveSelect from '@/views/jsc/components/ArchiveSelect.vue'
import { useDirtyClose } from '@/views/jsc/components/useDirtyClose'

/** 新建 / 编辑船讯（03 页签① 区块 1）：保存后左列表多一条并选中 */
defineOptions({ name: 'JscVesselForm' })

const message = useMessage()
const emit = defineEmits<{ success: [id?: number] }>()

const dialogVisible = ref(false)
const formLoading = ref(false)
const formRef = ref()
/** 表单状态：必填项在表单里允许先空着（el-form 校验），提交时已保证有值 */
type VesselFormState = Omit<JscVesselFormVO, 'ourHeaderId' | 'consigneeId' | 'releaseMethod'> & {
  ourHeaderId?: number
  consigneeId?: number
  /** 单选组不吃 null，表单里只用 undefined */
  releaseMethod?: ReleaseMethod | undefined
  overseasConsigneeHeaderId?: number | null
}
type ReleaseMethod = NonNullable<JscVesselFormVO['releaseMethod']>
const formData = ref<VesselFormState>(emptyForm())

/** 收货人下拉按目的国过滤（选了目的国才过滤，没选就全列） */
const consigneeParams = computed(() =>
  formData.value.destCountry ? { countryCode: formData.value.destCountry } : undefined
)

const isOverseas = (item: JscArchiveVO) => item.regionType === 'OVERSEAS'

const rules = {
  voyage: [{ required: true, message: '船名/航次不能为空', trigger: 'blur' }],
  pol: [{ required: true, message: '起运港不能为空', trigger: 'blur' }],
  pod: [{ required: true, message: '目的港不能为空', trigger: 'blur' }],
  destCountry: [{ required: true, message: '目的国不能为空', trigger: 'change' }],
  ourHeaderId: [{ required: true, message: '我方抬头不能为空', trigger: 'change' }],
  consigneeId: [{ required: true, message: '提单收货人不能为空', trigger: 'change' }],
  releaseMethod: [{ required: true, message: '放货方式不能为空', trigger: 'change' }]
}

const closeGuard = useDirtyClose(() => formData.value)

function emptyForm(): VesselFormState {
  return {
    voyage: '',
    pol: '',
    pod: '',
    destCountry: '',
    ourHeaderId: undefined,
    consigneeId: undefined,
    releaseMethod: undefined
  }
}

/** 打开：create 不传；update 传船讯详情 */
const open = (vessel?: JscVesselDetailVO) => {
  dialogVisible.value = true
  nextTick(() => {
    formRef.value?.resetFields()
    if (vessel) {
      const { id, version, ...rest } = vessel
      formData.value = { id, version, ...pickForm(rest) }
    } else {
      formData.value = emptyForm()
    }
    closeGuard.reset()
  })
}

/** 只带入参里的字段（不把 containers / providers / progress 等塞进表单） */
const pickForm = (v: Partial<JscVesselDetailVO>): VesselFormState => ({
  voyage: v.voyage ?? '',
  pol: v.pol ?? '',
  pod: v.pod ?? '',
  destCountry: v.destCountry ?? '',
  loadingDate: v.loadingDate ?? null,
  etd: v.etd ?? null,
  eta: v.eta ?? null,
  openTime: v.openTime ?? null,
  siDeadline: v.siDeadline ?? null,
  vgmDeadline: v.vgmDeadline ?? null,
  cyDeadline: v.cyDeadline ?? null,
  customsDeadline: v.customsDeadline ?? null,
  releaseMethod: (v.releaseMethod ?? undefined) as ReleaseMethod | undefined,
  ourHeaderId: v.ourHeaderId,
  overseasConsigneeHeaderId: v.overseasConsigneeHeaderId ?? null,
  consigneeId: v.consigneeId,
  shippingCompany: v.shippingCompany ?? null,
  incoterm: v.incoterm ?? null,
  packType: v.packType ?? null
})

const submitForm = async () => {
  await formRef.value?.validate()
  formLoading.value = true
  try {
    const { overseasConsigneeHeaderId, ...rest } = formData.value
    // 境外收货人：新建不传（后端取 OVERSEAS 那条）；编辑允许改成档案里其它境外的抬头
    const base = { ...rest, ourHeaderId: rest.ourHeaderId!, consigneeId: rest.consigneeId! } as JscVesselFormVO
    const data: JscVesselFormVO =
      rest.id && overseasConsigneeHeaderId ? { ...base, overseasConsigneeHeaderId } : base
    const newId = rest.id ? undefined : await VesselApi.createVessel(data)
    if (rest.id) await VesselApi.updateVessel(data)
    message.success(rest.id ? '编辑成功' : '新建成功')
    dialogVisible.value = false
    emit('success', newId)
  } finally {
    formLoading.value = false
  }
}

defineExpose({ open })
</script>
