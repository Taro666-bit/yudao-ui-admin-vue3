<template>
  <Dialog v-model="visible" :title="formData.id ? '编辑柜子' : '添加柜子'" width="480px">
    <el-form ref="formRef" :model="formData" :rules="rules" label-width="84px">
      <el-form-item label="柜型" prop="containerType">
        <el-select v-model="formData.containerType" class="w-1/1" placeholder="请选择柜型">
          <el-option
            v-for="opt in CONTAINER_TYPE_OPTIONS"
            :key="opt.value"
            :label="`${opt.label}（${opt.hint}）`"
            :value="opt.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="柜号" prop="containerNo">
        <el-input v-model="formData.containerNo" placeholder="选填，提柜后补，如 CSNU7788990" />
      </el-form-item>
      <el-form-item label="提单号" prop="blNo">
        <el-select
          v-model="formData.blNo"
          filterable
          allow-create
          default-first-option
          clearable
          placeholder="选填，可从本船已有提单号选或手输入"
          class="w-1/1"
        >
          <el-option v-for="no in existingBlNos" :key="no" :label="no" :value="no" />
        </el-select>
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="primary" :loading="submitting" @click="handleSubmit">
        {{ formData.id ? '保存' : '添加' }}
      </el-button>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import * as SimpleApi from '@/api/jsc/shipping/simple'
import type { SimpleContainerVO } from '@/api/jsc/shipping/simple'
import { CONTAINER_TYPE_OPTIONS } from '../simpleHelpers'

defineOptions({ name: 'JscSimpleContainerFormDialog' })

const message = useMessage()
const emit = defineEmits<{ success: [] }>()

const visible = ref(false)
const submitting = ref(false)
const formRef = ref()
const vesselId = ref<number>(0)
const existingBlNos = ref<string[]>([])

const formData = reactive({
  id: undefined as number | undefined,
  containerType: '40HQ',
  containerNo: '',
  blNo: ''
})

const rules = {
  containerType: [{ required: true, message: '柜型不能为空', trigger: 'change' }]
}

const openCreate = (vId: number, blNos: string[]) => {
  vesselId.value = vId
  existingBlNos.value = [...new Set(blNos.filter(Boolean))]
  formData.id = undefined
  formData.containerType = '40HQ'
  formData.containerNo = ''
  formData.blNo = ''
  visible.value = true
  nextTick(() => formRef.value?.clearValidate())
}

const openEdit = (vId: number, container: SimpleContainerVO, blNos: string[]) => {
  vesselId.value = vId
  existingBlNos.value = [...new Set(blNos.filter(Boolean))]
  formData.id = container.id
  formData.containerType = container.containerType || '40HQ'
  formData.containerNo = container.containerNo || ''
  formData.blNo = container.blNo || ''
  visible.value = true
  nextTick(() => formRef.value?.clearValidate())
}

const handleSubmit = async () => {
  await formRef.value?.validate()
  submitting.value = true
  try {
    if (formData.id) {
      await SimpleApi.updateSimpleContainer({
        id: formData.id,
        containerType: formData.containerType,
        containerNo: formData.containerNo.trim() || undefined,
        blNo: formData.blNo.trim() || undefined
      })
      message.success('已更新柜子信息')
    } else {
      await SimpleApi.createSimpleContainer({
        vesselId: vesselId.value,
        containerType: formData.containerType,
        containerNo: formData.containerNo.trim() || undefined,
        blNo: formData.blNo.trim() || undefined
      })
      message.success('已添加柜子')
    }
    visible.value = false
    emit('success')
  } finally {
    submitting.value = false
  }
}

defineExpose({ openCreate, openEdit })
</script>
