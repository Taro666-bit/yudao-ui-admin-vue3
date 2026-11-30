<template>
  <!-- 强制撤销出运弹窗（表单弹窗 720px；03 747～751 行，仅超管）：必填原因 + 二次确认 -->
  <Dialog v-model="dialogVisible" title="强制撤销出运" width="720px">
    <el-alert
      type="warning"
      :closable="false"
      show-icon
      class="mb-12px"
      title="超管纠错工具：合同（含已确认的）标“已作废（超管强制撤销）”、船讯回未出运。付款单已回填的先由财务撤销回填。"
    />
    <el-form label-width="80px">
      <el-form-item label="撤销原因" required>
        <el-input v-model="reason" type="textarea" :rows="3" placeholder="必填，记进操作日志" />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="dialogVisible = false">取 消</el-button>
      <el-button type="danger" :loading="submitting" :disabled="!reason.trim()" @click="submitForm" v-hasPermi="['jsc:vessel:force-revoke']">
        确 定
      </el-button>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import { ElMessageBox } from 'element-plus'
import * as DeclarationApi from '@/api/jsc/shipping/declaration'

/**
 * 强制撤销出运（03，只超管 jsc:vessel:force-revoke）：必填原因 + 二次确认；
 * 合同（DRAFT + CONFIRMED）→ REVOKED、船讯 → 未出运、force_revoked = 1。付款单校验第 6 步补。
 */
defineOptions({ name: 'JscForceRevokeDialog' })

const message = useMessage()
const emit = defineEmits<{ success: [] }>()

const dialogVisible = ref(false)
const submitting = ref(false)
const vesselId = ref<number>()
const reason = ref('')

const open = (vesselIdValue: number) => {
  vesselId.value = vesselIdValue
  reason.value = ''
  dialogVisible.value = true
}

const submitForm = async () => {
  const text = reason.value.trim()
  if (!vesselId.value || !text) return
  try {
    await ElMessageBox.confirm(
      '确定强制撤销出运？合同（含已确认的）将标“已作废（超管强制撤销）”，船讯回到未出运。',
      '强制撤销出运',
      { confirmButtonText: '确定强制撤销', cancelButtonText: '取消', type: 'warning' }
    )
  } catch {
    return
  }
  submitting.value = true
  try {
    const ids = await DeclarationApi.forceRevokeVessel({ vesselId: vesselId.value, reason: text })
    message.success(`已强制撤销出运，作废 ${ids?.length || 0} 张合同`)
    dialogVisible.value = false
    emit('success')
  } finally {
    submitting.value = false
  }
}

defineExpose({ open })
</script>
