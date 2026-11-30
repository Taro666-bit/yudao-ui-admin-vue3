<template>
  <!-- 三单核对内联表单（03 G 区；不是弹窗）：核对结果单选 + 差异原因（有差异时必填）+ 核对人 / 时间 -->
  <div>
    <div class="mb-8px flex items-center gap-12px text-14px">
      <b>三单核对</b>
      <span class="text-12px text-gray-400">报关单、装箱单、发票；不做自动核对，只记结果</span>
      <span v-if="checkUserName" class="ml-auto text-12px text-gray-400">
        核对人 {{ checkUserName }} · {{ checkTime || '-' }}
      </span>
    </div>
    <el-form inline label-width="90px" @submit.prevent>
      <el-form-item label="核对结果">
        <el-radio-group v-model="form.result" :disabled="!editable">
          <el-radio value="CONSISTENT">已核对一致</el-radio>
          <el-radio value="DIFF">有差异</el-radio>
          <el-radio value="NONE">未核对</el-radio>
        </el-radio-group>
      </el-form-item>
      <el-form-item v-if="form.result === 'DIFF'" label="差异原因" required>
        <el-input v-model="form.reason" type="textarea" :rows="2" placeholder="有差异时必填" class="!w-420px" />
      </el-form-item>
      <el-form-item>
        <el-button
          type="primary"
          size="small"
          :loading="submitting"
          :disabled="!canSubmit"
          @click="submitForm"
          v-hasPermi="['jsc:customs:record-doc-check']"
        >
          提交核对
        </el-button>
      </el-form-item>
    </el-form>
  </div>
</template>

<script setup lang="ts">
import * as DeclarationApi from '@/api/jsc/shipping/declaration'
import type { JscDocCheckVO } from '@/api/jsc/shipping/declaration'

/**
 * 三单核对（03 G 区）：已核对一致（绿）/ 有差异（红）/ 未核对（灰，默认）；有差异时原因必填。
 * 核对人 / 核对时间系统记，每次改记日志。三单核对不影响页签完成度圆点（03 729 行）。
 */
defineOptions({ name: 'JscDocCheckForm' })

const message = useMessage()
const emit = defineEmits<{ success: [] }>()

const props = defineProps<{
  vesselId: number
  docCheck: JscDocCheckVO
  /** editable = 船讯 NOT_DEPARTED（§3.5；三单核对不在上锁例外里） */
  editable: boolean
}>()

const submitting = ref(false)
const form = ref<{ result: 'NONE' | 'CONSISTENT' | 'DIFF'; reason: string }>({
  result: props.docCheck?.result || 'NONE',
  reason: props.docCheck?.reason || ''
})
const checkUserName = computed(() => props.docCheck?.checkUserName || '')
const checkTime = computed(() => props.docCheck?.checkTime || '')

watch(
  () => props.docCheck,
  (v) => {
    form.value = { result: v?.result || 'NONE', reason: v?.reason || '' }
  }
)

const canSubmit = computed(() => form.value.result !== 'DIFF' || !!form.value.reason.trim())

const submitForm = async () => {
  if (!canSubmit.value) return
  submitting.value = true
  try {
    await DeclarationApi.recordDocCheck({
      vesselId: props.vesselId,
      result: form.value.result,
      reason: form.value.result === 'DIFF' ? form.value.reason.trim() : null
    })
    message.success('核对结果已保存')
    emit('success')
  } finally {
    submitting.value = false
  }
}
</script>
