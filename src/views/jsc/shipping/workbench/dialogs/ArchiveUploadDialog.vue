<template>
  <!-- 上传资料弹窗（表单弹窗 720px；03 页签④ 档案袋【上传资料】）：选类型、选提单号（可选）、拖拽 PDF/图片 → 上传 -->
  <Dialog v-model="dialogVisible" title="上传资料" width="720px" :before-close="closeGuard.beforeClose">
    <el-form ref="formRef" :model="formData" :rules="rules" label-width="100px">
      <el-form-item label="资料类型" prop="docType">
        <el-select v-model="formData.docType" class="w-1/1" @change="onDocTypeChange">
          <el-option v-for="d in docTypeOptions" :key="d.value" :label="d.label" :value="d.value" />
        </el-select>
      </el-form-item>
      <!-- 选类型 = 提单 → 提单号必选（本船讯某柜的提单号） -->
      <el-form-item v-if="formData.docType === 'BL'" label="提单号" prop="blNo">
        <el-select v-model="formData.blNo" filterable class="w-1/1" placeholder="选本船讯柜子上填的提单号">
          <el-option v-for="no in blNos" :key="no" :label="no" :value="no" />
        </el-select>
      </el-form-item>
      <!-- 选类型 = 发票 → 供应商必选（这条船讯装过货的供应商） -->
      <el-form-item v-if="formData.docType === 'INVOICE'" label="供应商" prop="supplierId">
        <el-select v-model="formData.supplierId" filterable class="w-1/1" placeholder="选这条船讯装过货的供应商">
          <el-option v-for="s in suppliers" :key="s.id" :label="s.name" :value="s.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="文件" prop="fileUrl">
        <UploadFile
          v-model="formData.fileUrl"
          :limit="1"
          :file-type="['pdf', 'png', 'jpg', 'jpeg']"
          :file-size="20"
          :is-show-tip="true"
          @update:model-value="onFileChange"
        />
        <div class="w-full text-12px text-gray-400">PDF / 图片；文件先上传到文件服务，拿到地址后再进档案袋</div>
      </el-form-item>
      <el-form-item label="文件名" prop="fileName">
        <el-input v-model="formData.fileName" placeholder="默认取上传文件的名字，可改" />
      </el-form-item>
      <el-form-item label="备注" prop="remark">
        <el-input v-model="formData.remark" type="textarea" :rows="2" placeholder="如“纸质正本在谁手里”" />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="closeGuard.close(() => (dialogVisible = false))">取 消</el-button>
      <el-button type="primary" :loading="formLoading" @click="submitForm">确 定</el-button>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import * as ArchiveApi from '@/api/jsc/shipping/archive'
import type { JscArchiveUploadReqVO } from '@/api/jsc/shipping/archive'
import type { JscContainerVO, JscVesselProviderVO } from '@/api/jsc/shipping/vessel'
import type { JscLoadItemVO } from '@/api/jsc/shipping/container'
import { useDirtyClose } from '@/views/jsc/components/useDirtyClose'

/** 上传资料（03 页签④ 区块 2）：type = BL 提单号必填、INVOICE 供应商必填，后端校验是否匹配本船讯 */
defineOptions({ name: 'JscArchiveUploadDialog' })

/** 本步能手工上传的类型（03 档案袋表：提单、报关单、清关放行单、电放保函、采购合同、发票；商检报告 / 费用确认通知书走自动归档） */
const DOC_TYPES = [
  { value: 'BL', label: '提单（B/L）' },
  { value: 'DECLARATION', label: '报关单（海关正式单）' },
  { value: 'RELEASE', label: '清关放行单' },
  { value: 'GUARANTEE', label: '电放保函（船司盖章版）' },
  { value: 'PURCHASE_CONTRACT', label: '采购合同' },
  { value: 'INVOICE', label: '发票（按供应商）' }
]

const message = useMessage()
const emit = defineEmits<{ success: [] }>()

const dialogVisible = ref(false)
const formLoading = ref(false)
const formRef = ref()
const vesselId = ref<number>()
const blNos = ref<string[]>([])
const suppliers = ref<{ id: number; name: string }[]>([])
/** 放货方式 = 正本时不列电放保函（巴西不生成保函数据） */
const releaseMethod = ref<string | null>(null)
const docTypeOptions = computed(() =>
  releaseMethod.value === 'TELEX' ? DOC_TYPES : DOC_TYPES.filter((d) => d.value !== 'GUARANTEE')
)

const formData = ref<State>(emptyForm())
type State = JscArchiveUploadReqVO & { docType: string; fileName: string; fileUrl: string }

const rules = computed(() => ({
  docType: [{ required: true, message: '资料类型不能为空', trigger: 'change' }],
  blNo: formData.value.docType === 'BL' ? [{ required: true, message: '提单资料的提单号必填', trigger: 'change' }] : [],
  supplierId: formData.value.docType === 'INVOICE' ? [{ required: true, message: '发票的供应商必填', trigger: 'change' }] : [],
  fileUrl: [{ required: true, message: '请上传文件', trigger: 'change' }],
  fileName: [{ required: true, message: '文件名不能为空', trigger: 'blur' }]
}))

const closeGuard = useDirtyClose(() => formData.value)

function emptyForm(): State {
  return { vesselId: 0, docType: 'BL', fileName: '', fileUrl: '', blNo: null, supplierId: null, remark: null }
}

/** 打开：传船讯 id、柜子（取提单号）、装柜明细（取供应商）、放货方式 */
const open = (payload: {
  vesselId: number
  containers: JscContainerVO[]
  loadItems: JscLoadItemVO[]
  releaseMethod?: string | null
  providers?: JscVesselProviderVO[]
}) => {
  vesselId.value = payload.vesselId
  blNos.value = [...new Set(payload.containers.map((c) => c.blNo || '').filter(Boolean))]
  suppliers.value = [
    ...new Map(payload.loadItems.map((i) => [i.supplierId, { id: i.supplierId, name: i.supplierName || String(i.supplierId) }])).values()
  ]
  releaseMethod.value = payload.releaseMethod ?? null
  dialogVisible.value = true
  nextTick(() => {
    formRef.value?.resetFields()
    formData.value = emptyForm()
    formData.value.vesselId = payload.vesselId
    closeGuard.reset()
  })
}

const onDocTypeChange = () => {
  formData.value.blNo = null
  formData.value.supplierId = null
}

/** UploadFile limit=1 → modelValue 是 url 字符串；文件名默认取 url 末段 */
const onFileChange = (url: string | string[] | undefined) => {
  const u = Array.isArray(url) ? url[0] : url
  if (u && !formData.value.fileName) {
    try {
      formData.value.fileName = decodeURIComponent(u.split('/').pop() || '') || '资料'
    } catch {
      formData.value.fileName = '资料'
    }
  }
}

const submitForm = async () => {
  await formRef.value?.validate()
  formLoading.value = true
  try {
    await ArchiveApi.uploadArchive({
      vesselId: vesselId.value!,
      docType: formData.value.docType,
      blNo: formData.value.docType === 'BL' ? formData.value.blNo : null,
      supplierId: formData.value.docType === 'INVOICE' ? formData.value.supplierId : null,
      fileName: formData.value.fileName,
      fileUrl: formData.value.fileUrl,
      remark: formData.value.remark || null
    })
    message.success('已上传')
    dialogVisible.value = false
    emit('success')
  } finally {
    formLoading.value = false
  }
}

defineExpose({ open })
</script>
