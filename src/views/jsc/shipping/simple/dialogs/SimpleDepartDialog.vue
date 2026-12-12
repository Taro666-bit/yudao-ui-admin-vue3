<template>
  <Dialog v-model="visible" :title="`确认出运 · ${vessel?.voyage || ''}`" width="520px">
    <template v-if="vessel">
      <div class="check-line ok mb-8px">
        <span class="text-green-600 font-600">✓</span>
        <span>全部 {{ vessel.containerCount }} 个柜子已完成实装核对（共实装 {{ fmtInt(vessel.actualQtyTotal) }} 件）</span>
      </div>
      <div class="check-line mb-14px">
        <span class="text-blue-500 font-600">i</span>
        <span>
          {{
            vessel.decls.length > 0
              ? `当前已登记 ${vessel.decls.length} 份出口报关单；出运后仍可随时补传或调整。`
              : '当前尚未上传出口报关单（不卡出运，出运后可随时回本单补传）。'
          }}
        </span>
      </div>

      <el-form ref="formRef" :model="formData" :rules="rules" label-width="100px">
        <el-form-item label="实际开船日" prop="actualEtd">
          <el-date-picker
            v-model="formData.actualEtd"
            type="date"
            value-format="YYYY-MM-DD"
            class="!w-1/1"
          />
        </el-form-item>
        <el-form-item label="预计到港日" prop="eta">
          <el-date-picker
            v-model="formData.eta"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="必填 · 用于计算到港前 15 天清关提醒"
            class="!w-1/1"
          />
        </el-form-item>
      </el-form>

      <el-alert type="warning" :closable="false">
        <template #title>
          <b>请确认无误：</b>简版确认出运后<b>不支持撤销出运</b>，将按「实装数」自动生成采购合同草稿；出口报关单出运后仍可随时回本出运单补传。
        </template>
      </el-alert>
    </template>

    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="primary" :loading="submitting" @click="handleSubmit">确认出运</el-button>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import * as SimpleApi from '@/api/jsc/shipping/simple'
import type { SimpleVesselDetailRespVO } from '@/api/jsc/shipping/simple'
import { fmtDate, fmtInt } from '../simpleHelpers'

defineOptions({ name: 'JscSimpleDepartDialog' })

const message = useMessage()
const emit = defineEmits<{ success: [] }>()

const visible = ref(false)
const submitting = ref(false)
const formRef = ref()
const vessel = ref<SimpleVesselDetailRespVO | null>(null)

const formData = reactive({
  actualEtd: '',
  eta: ''
})

const rules = {
  actualEtd: [{ required: true, message: '实际开船日不能为空', trigger: 'change' }],
  eta: [{ required: true, message: '预计到港日不能为空', trigger: 'change' }]
}

const todayStr = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const open = (detail: SimpleVesselDetailRespVO) => {
  vessel.value = detail
  formData.actualEtd = fmtDate(detail.etd) || todayStr()
  formData.eta = fmtDate(detail.eta) || ''
  visible.value = true
  nextTick(() => formRef.value?.clearValidate())
}

const handleSubmit = async () => {
  if (!vessel.value) return
  await formRef.value?.validate()
  submitting.value = true
  try {
    const contractIds = await SimpleApi.departSimpleVessel({
      vesselId: vessel.value.id,
      actualEtd: formData.actualEtd,
      eta: formData.eta
    })
    message.success(
      contractIds?.length
        ? `已确认出运，并自动生成 ${contractIds.length} 份采购合同草稿`
        : '已确认出运'
    )
    visible.value = false
    emit('success')
  } finally {
    submitting.value = false
  }
}

defineExpose({ open })
</script>

<style scoped lang="scss">
.check-line {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-radius: 6px;
  border: 1px solid var(--el-border-color-light);
  background: var(--el-fill-color-lighter);
  font-size: 13px;

  &.ok {
    border-color: var(--el-color-success-light-5);
    background: var(--el-color-success-light-9);
  }
}
</style>
