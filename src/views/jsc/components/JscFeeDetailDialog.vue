<template>
  <!-- 费用单明细弹窗（960px；03 的 794 行“点行展开明细”：哪家、哪项、对公/对私、币种、原币金额、汇率、人民币金额、子付款单状态） -->
  <Dialog v-model="dialogVisible" title="费用明细" width="960px">
    <el-descriptions v-if="detail" :column="3" border size="small" class="mb-12px">
      <el-descriptions-item label="费用单号">{{ detail.no }}</el-descriptions-item>
      <el-descriptions-item label="付款申请单号">{{ detail.requestNo || '-' }}</el-descriptions-item>
      <el-descriptions-item label="状态">
        <JscStatusTag domain="feeOrder" :value="detail.status" />
        <span v-if="detail.status === 'REJECTED' && detail.rejectReason" class="ml-6px text-12px text-warning">
          {{ detail.rejectReason }}
        </span>
      </el-descriptions-item>
      <el-descriptions-item label="公司">{{ detail.serviceProviderName || '-' }}</el-descriptions-item>
      <el-descriptions-item label="关联">
        {{ detail.bizType === 'BULK' ? detail.bulkOrderNo || '-' : detail.vesselName || '-' }}
      </el-descriptions-item>
      <el-descriptions-item label="原文件">
        <el-link v-if="detail.sourceFileUrl" type="primary" :href="detail.sourceFileUrl" target="_blank" :underline="false">
          {{ detail.sourceFileName || '查看' }}
        </el-link>
        <span v-else>-</span>
      </el-descriptions-item>
    </el-descriptions>

    <el-table v-loading="loading" :data="detail?.items || []" border size="small">
      <el-table-column label="收费项目" prop="itemName" min-width="150" show-overflow-tooltip />
      <el-table-column label="对公 / 对私" width="90" align="center">
        <template #default="{ row }">
          <el-tag :type="row.payMethod === 'PUBLIC' ? 'primary' : 'warning'" size="small" :disable-transitions="true">
            {{ row.payMethod === 'PUBLIC' ? '对公' : '对私' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="币种" width="80" align="center">
        <template #default="{ row }">{{ currencyText(row.currency) }}</template>
      </el-table-column>
      <el-table-column label="原币金额" width="120" align="right">
        <template #default="{ row }">{{ formatAmount(row.originalAmount) }}</template>
      </el-table-column>
      <el-table-column label="汇率" width="100" align="right">
        <template #default="{ row }">{{ row.exchangeRate ?? '-' }}</template>
      </el-table-column>
      <el-table-column label="人民币金额" width="120" align="right">
        <template #default="{ row }">{{ formatAmount(row.rmbAmount) }}</template>
      </el-table-column>
      <el-table-column label="备注" prop="remark" min-width="120" show-overflow-tooltip>
        <template #default="{ row }">{{ row.remark || '-' }}</template>
      </el-table-column>
    </el-table>

    <!-- 子付款单（对公 / 对私各一条；确认后才生成） -->
    <div class="mt-12px mb-6px font-bold text-14px">子付款单</div>
    <el-table :data="detail?.subPayments || []" border size="small">
      <el-table-column label="子付款单号" prop="no" width="170" />
      <el-table-column label="对公 / 对私" width="90" align="center">
        <template #default="{ row }">{{ row.payMethod === 'PUBLIC' ? '对公' : '对私' }}</template>
      </el-table-column>
      <el-table-column label="应付金额（人民币）" width="150" align="right">
        <template #default="{ row }">{{ formatAmount(row.payableAmount) }}</template>
      </el-table-column>
      <el-table-column label="收款抬头 / 账号" min-width="180" show-overflow-tooltip>
        <template #default="{ row }">
          <template v-if="row.payeeSnapshot">
            {{ row.payeeSnapshot.payeeTitle }} · {{ row.payeeSnapshot.accountNo }}
          </template>
          <span v-else>-</span>
        </template>
      </el-table-column>
      <el-table-column label="付款状态" width="100" align="center">
        <template #default="{ row }"><JscStatusTag domain="subPayment" :value="row.status" /></template>
      </el-table-column>
      <el-table-column label="付款时间" width="160">
        <template #default="{ row }">{{ row.payTime || '-' }}</template>
      </el-table-column>
      <template #empty>
        <span class="text-13px text-gray-500">还没有子付款单（费用单确认后生成）。</span>
      </template>
    </el-table>

    <template #footer>
      <el-button @click="dialogVisible = false">关 闭</el-button>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import * as FeeApi from '@/api/jsc/finance/logistics-fee'
import type { JscLogisticsFeeVO } from '@/api/jsc/finance/logistics-fee'
import JscStatusTag from '@/views/jsc/components/JscStatusTag.vue'
import { formatAmount } from '@/views/jsc/components/format'
import { currencyText } from '@/views/jsc/components/financeShared'

/** 费用一览点【查看明细】/ 点行展开（03 的 794 行）；「物流费用付款」页也用它看申请单详情（03 的 1057 行：申请单详情在本页弹窗看） */
defineOptions({ name: 'JscFeeDetailDialog' })

const dialogVisible = ref(false)
const loading = ref(false)
const detail = ref<JscLogisticsFeeVO | null>(null)

const open = async (feeOrId: JscLogisticsFeeVO | number) => {
  dialogVisible.value = true
  loading.value = true
  detail.value = null
  try {
    const id = typeof feeOrId === 'number' ? feeOrId : feeOrId.id
    detail.value = await FeeApi.getLogisticsFee(id)
  } finally {
    loading.value = false
  }
}

defineExpose({ open })
</script>
