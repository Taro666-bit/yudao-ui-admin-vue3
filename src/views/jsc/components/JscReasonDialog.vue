<template>
  <!-- 原因弹窗（480px 小弹窗）：撤销回填 / 费用退回修改共用（03 〇节：填原因 + 这一个弹窗内不二次确认，二次确认由调用方做） -->
  <Dialog v-model="dialogVisible" :title="title" width="480px">
    <el-form ref="formRef" :model="formData" :rules="rules" label-width="70px">
      <el-form-item v-if="tip" label-width="0">
        <div class="text-13px text-gray-500">{{ tip }}</div>
      </el-form-item>
      <el-form-item label="原因" prop="reason">
        <el-input
          v-model="formData.reason"
          type="textarea"
          :rows="3"
          maxlength="200"
          show-word-limit
          :placeholder="placeholder"
        />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="dialogVisible = false">取 消</el-button>
      <el-button type="primary" :loading="formLoading" @click="submitForm">确 定</el-button>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
/** 撤销回填 / 退回修改共用：填原因（必填）→ 确定 → 调用方拿 reason 发请求 + 二次确认 */
defineOptions({ name: 'JscReasonDialog' })

const message = useMessage()

const dialogVisible = ref(false)
const formLoading = ref(false)
const formRef = ref()
const title = ref('')
const tip = ref('')
const placeholder = ref('')
const formData = reactive({ reason: '' })
const rules = {
  reason: [{ required: true, message: '原因不能为空', trigger: 'blur' }]
}

let resolver: ((reason: string | null) => void) | null = null

const open = (payload: { title: string; tip?: string; placeholder?: string }) => {
  title.value = payload.title
  tip.value = payload.tip || ''
  placeholder.value = payload.placeholder || '请填原因'
  formData.reason = ''
  dialogVisible.value = true
  resolver = null
  nextTick(() => formRef.value?.resetFields())
  return new Promise<string | null>((resolve) => {
    resolver = resolve
  })
}

const submitForm = async () => {
  await formRef.value?.validate()
  formLoading.value = true
  try {
    dialogVisible.value = false
    resolver?.(formData.reason.trim())
    resolver = null
  } finally {
    formLoading.value = false
  }
}

// 关闭（取消 / ×）→ 返回 null
watch(dialogVisible, (visible) => {
  if (!visible && resolver) {
    resolver(null)
    resolver = null
    message.info('已取消')
  }
})

defineExpose({ open })
</script>
