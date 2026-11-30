<template>
  <!-- 差异原因弹窗（表单弹窗 720px；03 698 行）：差异原因必填（少装 / 多装 / 其他），可补备注 -->
  <Dialog v-model="dialogVisible" title="填差异原因" width="720px">
    <div class="mb-12px text-13px text-gray-500">
      {{ row?.sku || '-' }} · {{ row?.supplierName || '-' }} · 柜 {{ row?.containerNo || '-' }} · 报关数
      {{ row?.declareQty ?? '-' }} / 实装数 {{ row?.actualQty ?? '-' }}（差 {{ row?.diffQty ?? '-' }}）
    </div>
    <el-form ref="formRef" :model="formData" :rules="rules" label-width="100px">
      <el-form-item label="差异原因" prop="reasonType">
        <el-radio-group v-model="formData.reasonType">
          <el-radio value="SHORT">少装</el-radio>
          <el-radio value="OVER">多装</el-radio>
          <el-radio value="OTHER">其他</el-radio>
        </el-radio-group>
      </el-form-item>
      <el-form-item label="备注" prop="remark">
        <el-input v-model="formData.remark" type="textarea" :rows="3" placeholder="可空" />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="dialogVisible = false">取 消</el-button>
      <el-button type="primary" :loading="submitting" @click="submitForm" v-hasPermi="['jsc:customs:record-diff']">确 定</el-button>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import * as DeclarationApi from '@/api/jsc/shipping/declaration'
import type { JscDiffItemVO } from '@/api/jsc/shipping/declaration'
import { useDirtyClose } from '@/views/jsc/components/useDirtyClose'

/**
 * 填差异原因（03 D 区）：截单后实装数又变了 → 差异行必填原因（少装 / 多装 / 其他）。
 * 不查船讯状态（§3.4 上锁例外：差异原因出运后也可能要补）；全部记日志。
 */
defineOptions({ name: 'JscDiffReasonDialog' })

const message = useMessage()
const emit = defineEmits<{ success: [] }>()

const dialogVisible = ref(false)
const submitting = ref(false)
const formRef = ref()
const row = ref<JscDiffItemVO>()
const formData = ref<{ loadItemId: number; reasonType: 'SHORT' | 'OVER' | 'OTHER'; remark: string }>(emptyForm())

const rules = {
  reasonType: [{ required: true, message: '差异原因必填', trigger: 'change' }]
}

const closeGuard = useDirtyClose(() => formData.value)

function emptyForm() {
  return { loadItemId: 0, reasonType: 'SHORT' as const, remark: '' }
}

const open = (diffRow: JscDiffItemVO) => {
  row.value = diffRow
  formData.value = {
    loadItemId: diffRow.loadItemId,
    reasonType: (diffRow.reasonType as 'SHORT' | 'OVER' | 'OTHER') || 'SHORT',
    remark: diffRow.reasonRemark || ''
  }
  dialogVisible.value = true
  closeGuard.reset()
}

const submitForm = async () => {
  await formRef.value?.validate()
  submitting.value = true
  try {
    await DeclarationApi.recordCustomsDiff({
      loadItemId: formData.value.loadItemId,
      reasonType: formData.value.reasonType,
      remark: formData.value.remark || null
    })
    message.success('差异原因已保存')
    dialogVisible.value = false
    emit('success')
  } finally {
    submitting.value = false
  }
}

defineExpose({ open })
</script>
