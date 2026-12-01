<template>
  <!-- 合同确认框（480px 小弹窗；03 的 447 行：“起算日 X 月 X 日，到期日 Y 月 Y 日”；数据来自列表行，不再要接口） -->
  <Dialog v-model="dialogVisible" title="确认合同" width="480px">
    <div v-if="row" class="text-14px leading-24px">
      <div class="mb-8px">
        确认 <b>{{ row.no }}</b>（{{ row.supplierName || '-' }}）？
      </div>
      <div class="mb-8px text-gray-700">{{ confirmText }}</div>
      <div v-if="Number(row.totalAmount || 0) > 0" class="mb-8px">
        应付金额：<b>{{ formatAmount(row.totalAmount) }}</b>
      </div>
      <div class="text-13px text-gray-500">确认后生成付款单进「采购付款」页，合同不能再改。</div>
      <el-alert
        v-if="missingLabels.length"
        type="warning"
        :closable="false"
        show-icon
        class="mt-8px"
        title="还有缺项没补齐，确认会被拦（提示缺哪项）"
      />
    </div>
    <template #footer>
      <el-button @click="dialogVisible = false">取 消</el-button>
      <el-button type="primary" :loading="formLoading" @click="submitForm">确 定</el-button>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import * as ContractApi from '@/api/jsc/purchase/contract'
import type { JscPurchaseContractVO } from '@/api/jsc/purchase/contract'
import { formatAmount } from '@/views/jsc/components/format'
import { contractConfirmText, missingLabelsOf } from '@/views/jsc/components/financeShared'

/** 【确认】/【结算确认】的二次确认弹窗：文案照 03 的 447 行；缺项只是提醒，真拦在后端 */
defineOptions({ name: 'JscContractConfirm' })

const message = useMessage()
const emit = defineEmits<{ success: [] }>()

const dialogVisible = ref(false)
const formLoading = ref(false)
const row = ref<JscPurchaseContractVO | null>(null)

const confirmText = computed(() => contractConfirmText(row.value?.startDate, row.value?.dueDate))
const missingLabels = computed(() => missingLabelsOf(row.value?.missingFields))

const open = (contract: JscPurchaseContractVO) => {
  row.value = contract
  dialogVisible.value = true
}

const submitForm = async () => {
  if (!row.value) return
  formLoading.value = true
  try {
    await ContractApi.confirmPurchaseContract({ id: row.value.id, version: row.value.version })
    message.success('已确认，付款单已生成')
    dialogVisible.value = false
    emit('success')
  } finally {
    formLoading.value = false
  }
}

defineExpose({ open })
</script>
