<template>
  <!-- 派柜信息弹窗（表单弹窗 720px；03「派柜信息弹窗」） -->
  <Dialog v-model="dialogVisible" title="派柜信息" width="720px" :before-close="closeGuard.beforeClose">
    <el-form ref="formRef" :model="formData" label-width="110px">
      <el-row :gutter="16">
        <el-col :span="12">
          <el-form-item label="送柜日期" prop="dispatchTime">
            <el-date-picker v-model="formData.dispatchTime" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" class="!w-1/1" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="地点" prop="dispatchPlace">
            <el-input v-model="formData.dispatchPlace" placeholder="工厂或集货点" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="司机电话" prop="driverPhone">
            <el-input v-model="formData.driverPhone" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="车牌" prop="driverPlate">
            <el-input v-model="formData.driverPlate" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="柜号" prop="containerNo">
            <el-input v-model="formData.containerNo" placeholder="和柜子的柜号同步" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <!-- VGM 重量：系统先带预估（皮重 + 柜内货重），过磅后填实际数；截止看船讯的“截 VGM”，快到了黄、过了红 -->
          <el-form-item prop="vgmWeight">
            <template #label>
              VGM 重量（kg）
              <el-tooltip v-if="vgmTip" :content="vgmTip" placement="top">
                <Icon :icon="vgmIcon" class="!text-14px" :class="vgmClass" />
              </el-tooltip>
            </template>
            <el-input-number v-model="formData.vgmWeight" :min="0" :precision="0" :controls="false" class="!w-1/1" placeholder="过磅后填实际数" />
            <div v-if="container?.vgmEstimated != null" class="w-full text-12px text-gray-400">
              预估 {{ formatNumber(container.vgmEstimated) }} kg（皮重 + 柜内货重）
            </div>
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
import * as ContainerApi from '@/api/jsc/shipping/container'
import type { JscContainerDetailVO } from '@/api/jsc/shipping/container'
import { formatNumber } from '@/views/jsc/components/format'
import { useDirtyClose } from '@/views/jsc/components/useDirtyClose'

/** 派柜信息（03）：送柜日期 / 地点 / 司机电话 / 车牌 / 柜号（和柜子同步）/ VGM 重量（带预估） */
defineOptions({ name: 'JscDispatchDialog' })

const message = useMessage()
const emit = defineEmits<{ success: [] }>()

const dialogVisible = ref(false)
const formLoading = ref(false)
const container = ref<JscContainerDetailVO>()
/** 船讯的截 VGM 时间（只给提示用，不进表单） */
const vgmDeadline = ref<string | null>(null)
const formData = ref<ContainerApi.JscDispatchFormVO>(emptyForm())

const closeGuard = useDirtyClose(() => formData.value)

function emptyForm(): ContainerApi.JscDispatchFormVO {
  return { containerId: 0, version: 0, dispatchTime: null, dispatchPlace: null, driverPhone: null, driverPlate: null, containerNo: null, vgmWeight: null }
}

/** 截 VGM 快到了黄、过了红（只提醒） */
const vgmTip = computed(() => {
  if (!vgmDeadline.value) return ''
  const diff = new Date(vgmDeadline.value.replace(' ', 'T')).getTime() - Date.now()
  if (diff < 0) return '截 VGM 时间已过'
  if (diff < 48 * 3600 * 1000) return '截 VGM 时间 48 小时内到期'
  return ''
})
const vgmIcon = computed(() => (vgmTip.value ? 'ep:warning' : ''))
const vgmClass = computed(() => {
  if (!vgmDeadline.value) return ''
  return new Date(vgmDeadline.value.replace(' ', 'T')).getTime() < Date.now() ? 'text-red-500' : 'text-warning'
})

/** 打开：传柜子详情 + 船讯的截 VGM 时间（给提示用） */
const open = (payload: { container: JscContainerDetailVO; vgmDeadline?: string | null }) => {
  const c = payload.container
  container.value = c
  vgmDeadline.value = payload.vgmDeadline ?? null
  formData.value = {
    containerId: c.id,
    version: c.version,
    dispatchTime: c.dispatchTime ?? null,
    dispatchPlace: c.dispatchPlace ?? null,
    driverPhone: c.driverPhone ?? null,
    driverPlate: c.driverPlate ?? null,
    containerNo: c.containerNo ?? null,
    vgmWeight: c.vgmWeight ?? null
  }
  dialogVisible.value = true
  closeGuard.reset()
}

const submitForm = async () => {
  formLoading.value = true
  try {
    await ContainerApi.setContainerDispatch(formData.value)
    message.success('派柜信息已保存')
    dialogVisible.value = false
    emit('success')
  } finally {
    formLoading.value = false
  }
}

defineExpose({ open })
</script>
