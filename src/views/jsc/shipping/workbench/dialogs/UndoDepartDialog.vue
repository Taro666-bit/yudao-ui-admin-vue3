<template>
  <!-- 撤销出运弹窗（表单弹窗 720px；03 744～746 行）：打开即调 pre-check-undo-depart；不可撤只显示 reason + 关闭 -->
  <Dialog v-model="dialogVisible" title="撤销出运" width="720px">
    <div v-loading="loading">
      <el-alert v-if="pre && !pre.canUndo" type="error" :closable="false" show-icon :title="pre.reason || '不能撤销出运'" />
      <el-form v-else-if="pre?.canUndo" label-width="80px">
        <el-form-item label="撤销原因" required>
          <el-input v-model="reason" type="textarea" :rows="3" placeholder="必填，记进操作日志" />
        </el-form-item>
      </el-form>
    </div>
    <template #footer>
      <el-button @click="dialogVisible = false">{{ pre && !pre.canUndo ? '关 闭' : '取 消' }}</el-button>
      <el-button
        v-if="pre?.canUndo"
        type="primary"
        :loading="submitting"
        :disabled="!reason.trim()"
        @click="submitForm"
        v-hasPermi="['jsc:vessel:undo-depart']"
      >
        确 定
      </el-button>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import { ElMessageBox } from 'element-plus'
import * as DeclarationApi from '@/api/jsc/shipping/declaration'
import type { JscUndoPreCheckRespVO } from '@/api/jsc/shipping/declaration'

/**
 * 撤销出运（03）：合同还是草稿、没有付款已回填才可撤；必填原因 + 二次确认 → 船讯回未出运、草稿作废。
 * 不可撤（合同已确认）时只显示后端给的提示语 +【关闭】。
 */
defineOptions({ name: 'JscUndoDepartDialog' })

const message = useMessage()
const emit = defineEmits<{ success: [] }>()

const dialogVisible = ref(false)
const loading = ref(false)
const submitting = ref(false)
const vesselId = ref<number>()
const pre = ref<JscUndoPreCheckRespVO>()
const reason = ref('')

const open = async (vesselIdValue: number) => {
  vesselId.value = vesselIdValue
  pre.value = undefined
  reason.value = ''
  dialogVisible.value = true
  loading.value = true
  try {
    pre.value = await DeclarationApi.preCheckUndoDepart({ vesselId: vesselIdValue })
  } finally {
    loading.value = false
  }
}

const submitForm = async () => {
  const text = reason.value.trim()
  if (!vesselId.value || !text) return
  try {
    await ElMessageBox.confirm('确定撤销出运？船讯回到未出运、合同草稿一起作废。', '撤销出运', {
      confirmButtonText: '确定撤销',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch {
    return
  }
  submitting.value = true
  try {
    const ids = await DeclarationApi.undoDepartVessel({ vesselId: vesselId.value, reason: text })
    message.success(`已撤销出运，作废 ${ids?.length || 0} 张合同草稿`)
    dialogVisible.value = false
    emit('success')
  } finally {
    submitting.value = false
  }
}

defineExpose({ open })
</script>
