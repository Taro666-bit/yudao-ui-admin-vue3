<template>
  <!-- 标记到港 / 标记完成小弹窗（小弹窗 480px；03 757 行）：各自日期必填 → 确认 → 节点点亮 -->
  <Dialog v-model="dialogVisible" :title="mode === 'arrived' ? '标记到港' : '标记完成'" width="480px">
    <el-form label-width="100px">
      <el-form-item :label="mode === 'arrived' ? '到港日期' : '入仓日期'" required>
        <el-date-picker
          v-model="date"
          type="date"
          value-format="YYYY-MM-DD"
          :placeholder="mode === 'arrived' ? '预填当天，可改' : '必填'"
          class="!w-240px"
        />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="dialogVisible = false">取 消</el-button>
      <el-button type="primary" :loading="submitting" :disabled="!date" @click="submitForm">确 定</el-button>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import { ElMessageBox } from 'element-plus'
import dayjs from 'dayjs'
import { markVesselArrived, markVesselCompleted } from '@/api/jsc/shipping/vessel'

/**
 * 标记到港（IN_TRANSIT → ARRIVED，到港日期预填当天可改）/ 标记完成（ARRIVED → COMPLETED，入仓日期必填）。
 * 物流线下问到消息后手动点，系统不自动推进；点 → 确认 → 节点点亮，记日期与操作人。
 * 权限在按钮上：mark-arrived / mark-completed（03 1377 行，只有物流负责人能点）。
 */
defineOptions({ name: 'JscMarkVoyageDialog' })

const message = useMessage()
const emit = defineEmits<{ success: [] }>()

const dialogVisible = ref(false)
const submitting = ref(false)
const vesselId = ref<number>()
const mode = ref<'arrived' | 'completed'>('arrived')
const date = ref('')

const open = (payload: { vesselId: number; mode: 'arrived' | 'completed' }) => {
  vesselId.value = payload.vesselId
  mode.value = payload.mode
  date.value = dayjs().format('YYYY-MM-DD')
  dialogVisible.value = true
}

const submitForm = async () => {
  if (!vesselId.value || !date.value) return
  const title = mode.value === 'arrived' ? '标记到港' : '标记完成'
  try {
    await ElMessageBox.confirm(`确定${title}？日期 ${date.value}。`, title, {
      confirmButtonText: '确 定',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch {
    return
  }
  submitting.value = true
  try {
    if (mode.value === 'arrived') {
      await markVesselArrived({ vesselId: vesselId.value, arrivedDate: date.value })
    } else {
      await markVesselCompleted({ vesselId: vesselId.value, completedDate: date.value })
    }
    message.success(`已${title}`)
    dialogVisible.value = false
    emit('success')
  } finally {
    submitting.value = false
  }
}

defineExpose({ open })
</script>
