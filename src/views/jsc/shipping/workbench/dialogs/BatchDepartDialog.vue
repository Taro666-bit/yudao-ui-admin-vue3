<template>
  <!-- 批量出运弹窗（带明细表 960px；03 939～942 行）：每行一条船讯 + 两组清单 + 实际开船日；单独成功或失败 -->
  <Dialog v-model="dialogVisible" title="批量出运" width="960px">
    <div v-loading="loading">
      <div v-for="(row, i) in rows" :key="row.vesselId" class="mb-16px" :class="{ 'jsc-batch-failed': row.failed }">
        <div class="mb-6px flex items-center gap-8px text-14px">
          <span class="text-gray-400">{{ i + 1 }}</span>
          <b>{{ row.voyage || `船讯 ${row.vesselId}` }}</b>
          <!-- 失败的那条标红并提示缺什么 -->
          <span v-if="row.failed" class="text-red-500">出运失败：{{ row.error }}</span>
        </div>
        <JscPreCheckList compact :checks="row.pre?.checks || []" :draft-missing="row.pre?.draftMissing || []" />
        <el-form v-if="row.pre?.allPassed" class="mt-8px" inline>
          <el-form-item label="实际开船日" required>
            <el-date-picker
              v-model="row.actualEtd"
              type="date"
              value-format="YYYY-MM-DD"
              placeholder="必填，默认今天"
              class="!w-200px"
            />
          </el-form-item>
        </el-form>
      </div>
    </div>
    <template #footer>
      <el-button @click="dialogVisible = false">取 消</el-button>
      <el-button type="primary" :loading="submitting" :disabled="!canSubmit" @click="submitForm" v-hasPermi="['jsc:vessel:batch-depart']">
        确 定
      </el-button>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import { ElMessageBox } from 'element-plus'
import dayjs from 'dayjs'
import * as DeclarationApi from '@/api/jsc/shipping/declaration'
import type { JscPreCheckDepartRespVO } from '@/api/jsc/shipping/declaration'
import JscPreCheckList from '@/views/jsc/components/JscPreCheckList.vue'

/**
 * 批量出运弹窗（03）：打开即调 pre-check-batch-deport（后端复用 preCheckDepart 逐条跑，顺序同入参）；
 * 每条船讯单独做检查、单独成功或失败；失败的那条标红提示 error，不影响其它条。
 */
defineOptions({ name: 'JscBatchDepartDialog' })

const message = useMessage()
const emit = defineEmits<{ success: [] }>()

const dialogVisible = ref(false)
const loading = ref(false)
const submitting = ref(false)

type BatchRow = {
  vesselId: number
  voyage?: string | null
  pre?: JscPreCheckDepartRespVO
  actualEtd: string
  failed: boolean
  error?: string | null
}
const rows = ref<BatchRow[]>([])

const open = async (payload: { vesselIds: number[]; voyages: Record<number, string> }) => {
  rows.value = payload.vesselIds.map((id) => ({
    vesselId: id,
    voyage: payload.voyages[id],
    actualEtd: dayjs().format('YYYY-MM-DD'),
    failed: false,
    error: null
  }))
  dialogVisible.value = true
  loading.value = true
  try {
    const list = await DeclarationApi.preCheckBatchDepart({ vesselIds: payload.vesselIds })
    // 后端顺序同入参；万一错位按 vesselId 兜底对齐
    list?.forEach((pre) => {
      const hit = rows.value.find((r) => r.vesselId === pre.vesselId) || rows.value[list.indexOf(pre)]
      if (hit) {
        hit.pre = pre
        hit.voyage = hit.voyage || pre.voyage
      }
    })
  } finally {
    loading.value = false
  }
}

/** 能提交 = 至少一条全过且有开船日（不全过的照常提交，失败的后端逐条回 error） */
const canSubmit = computed(
  () => rows.value.some((r) => r.pre?.allPassed && !!r.actualEtd) && rows.value.every((r) => !r.failed)
)

const submitForm = async () => {
  const willGo = rows.value.filter((r) => r.pre?.allPassed && !!r.actualEtd)
  if (!willGo.length) return
  try {
    await ElMessageBox.confirm(`确定批量出运 ${willGo.length} 条船讯？出运后柜子上锁、按供应商生成合同草稿。`, '批量出运', {
      confirmButtonText: '确定出运',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch {
    return
  }
  submitting.value = true
  try {
    const results = await DeclarationApi.batchDepartVessel(
      willGo.map((r) => ({ vesselId: r.vesselId, actualEtd: r.actualEtd }))
    )
    const failIds = new Set((results || []).filter((r) => !r.success).map((r) => r.vesselId))
    rows.value.forEach((r) => {
      const result = results?.find((x) => x.vesselId === r.vesselId)
      if (result && !result.success) {
        r.failed = true
        r.error = result.error || '失败'
      }
    })
    const okCount = (results || []).filter((r) => r.success).length
    if (okCount) message.success(`已出运 ${okCount} 条`)
    if (!failIds.size) {
      dialogVisible.value = false
      emit('success')
    }
  } finally {
    submitting.value = false
  }
}

defineExpose({ open })
</script>

<style lang="scss" scoped>
/* 失败的那条标红（03 942 行） */
.jsc-batch-failed {
  color: var(--el-color-danger);
}
</style>
