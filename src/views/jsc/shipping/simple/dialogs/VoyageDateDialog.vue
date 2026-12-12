<template>
  <Dialog
    v-model="visible"
    :title="mode === 'arrived' ? `标记已到港 · ${voyage}` : `标记已到仓 · ${voyage}`"
    width="420px"
  >
    <el-form ref="formRef" :model="formData" :rules="rules" label-width="96px">
      <el-form-item :label="mode === 'arrived' ? '实际到港日' : '实际到仓日'" prop="date">
        <el-date-picker
          v-model="formData.date"
          type="date"
          value-format="YYYY-MM-DD"
          class="!w-1/1"
        />
      </el-form-item>
    </el-form>
    <div class="text-12px text-gray-500">
      {{
        mode === 'arrived'
          ? '标记后本出运单航程转为「已到港」，并自动消除逾期未到港提醒。'
          : '标记后本出运单航程转为「已到仓（已完成）」，航程闭环完成。'
      }}
    </div>
    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="primary" :loading="submitting" @click="handleSubmit">确认</el-button>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import * as SimpleApi from '@/api/jsc/shipping/simple'

defineOptions({ name: 'JscSimpleVoyageDateDialog' })

const message = useMessage()
const emit = defineEmits<{ success: [] }>()

const visible = ref(false)
const submitting = ref(false)
const formRef = ref()
const mode = ref<'arrived' | 'completed'>('arrived')
const vesselId = ref(0)
const voyage = ref('')

const formData = reactive({
  date: ''
})

const rules = {
  date: [{ required: true, message: '日期不能为空', trigger: 'change' }]
}

const todayStr = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const open = (m: 'arrived' | 'completed', vId: number, vName: string) => {
  mode.value = m
  vesselId.value = vId
  voyage.value = vName
  formData.date = todayStr()
  visible.value = true
  nextTick(() => formRef.value?.clearValidate())
}

const handleSubmit = async () => {
  await formRef.value?.validate()
  submitting.value = true
  try {
    if (mode.value === 'arrived') {
      await SimpleApi.markSimpleArrived({ vesselId: vesselId.value, arrivedDate: formData.date })
      message.success('已标记到港')
    } else {
      await SimpleApi.markSimpleCompleted({ vesselId: vesselId.value, completedDate: formData.date })
      message.success('已标记到仓（已完成）')
    }
    visible.value = false
    emit('success')
  } finally {
    submitting.value = false
  }
}

defineExpose({ open })
</script>
