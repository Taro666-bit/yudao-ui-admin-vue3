<template>
  <!-- 费用单明细弹窗（960px；03 的 794 行“点行展开明细”：哪家、哪项、对公/对私、币种、原币金额、汇率、人民币金额、子付款单状态） -->
  <!-- 两种入口（2026-12-06 Taro 定）：物流入口（FeePanel【查看明细】）只传一个参数 → 看整张费用单，标题「费用明细」；
       财务入口（物流费用付款页【付款明细】）第二参传行上的子付款单 { id, payMethod } → 只看这一条子付款单，标题「付款明细」，
       收费项目只显示该类（payMethod）的行，头部加子付款单号 / 对公对私 / 应付金额 / 收款抬头账号 / 子付款单状态，底部子付款单表格不渲染 -->
  <Dialog v-model="dialogVisible" :title="subMode ? '付款明细' : '费用明细'" width="960px">
    <el-descriptions v-if="detail" :column="3" border size="small" class="mb-12px">
      <el-descriptions-item label="费用单号">{{ detail.no }}</el-descriptions-item>
      <el-descriptions-item label="付款申请单号">{{ detail.requestNo || '-' }}</el-descriptions-item>
      <!-- 按子付款单看时补充这几项（紧跟费用单号 / 付款申请单号之后） -->
      <el-descriptions-item v-if="subMode" label="子付款单号">{{ sub?.no || '-' }}</el-descriptions-item>
      <el-descriptions-item v-if="subMode" label="对公 / 对私">
        <el-tag :type="subMode.payMethod === 'PUBLIC' ? 'primary' : 'warning'" size="small" :disable-transitions="true">
          {{ subMode.payMethod === 'PUBLIC' ? '对公' : '对私' }}
        </el-tag>
      </el-descriptions-item>
      <el-descriptions-item v-if="subMode" label="应付金额（人民币）">{{
        sub ? formatAmount(sub.payableAmount) : '-'
      }}</el-descriptions-item>
      <el-descriptions-item v-if="subMode" label="收款抬头 / 账号">
        <template v-if="sub?.payeeSnapshot">{{ sub.payeeSnapshot.payeeTitle }} · {{ sub.payeeSnapshot.accountNo }}</template>
        <span v-else>-</span>
      </el-descriptions-item>
      <el-descriptions-item v-if="subMode" label="子付款单状态">
        <JscStatusTag v-if="sub" domain="subPayment" :value="sub.status" />
        <span v-else>-</span>
      </el-descriptions-item>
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

    <!-- 收费项目：按子付款单看时只显示该类（payMethod）的行，不显示另一类 -->
    <el-table v-loading="loading" :data="visibleItems" border size="small">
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

    <!-- 子付款单（对公 / 对私各一条；确认后才生成）——按子付款单看时不渲染（头部已有这几项，不重复列两条） -->
    <template v-if="!subMode">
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
    </template>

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

/** 费用一览点【查看明细】/ 点行展开（03 的 794 行）→ 看整张费用单；「物流费用付款」页【付款明细】按子付款单看（2026-12-06 Taro 定） */
defineOptions({ name: 'JscFeeDetailDialog' })

const dialogVisible = ref(false)
const loading = ref(false)
const detail = ref<JscLogisticsFeeVO | null>(null)

/** 按子付款单看的模式：财务从「物流费用付款」某行点进来，传该行的子付款单 { id, payMethod }；物流入口不传 = 看整张 */
const subMode = ref<{ id: number; payMethod: 'PUBLIC' | 'PRIVATE' } | null>(null)
/** 当前的子付款单：先按 id 配，配不上（理论不该发生）再按 payMethod 兜底 */
const sub = computed(
  () =>
    detail.value?.subPayments?.find((s) => s.id === subMode.value?.id) ??
    detail.value?.subPayments?.find((s) => s.payMethod === subMode.value?.payMethod) ??
    null
)
/** 收费项目：按子付款单看时只显示该类的行 */
const visibleItems = computed(() =>
  subMode.value ? (detail.value?.items || []).filter((i) => i.payMethod === subMode.value!.payMethod) : detail.value?.items || []
)

const open = async (feeOrId: JscLogisticsFeeVO | number, sub?: { id: number; payMethod: 'PUBLIC' | 'PRIVATE' }) => {
  dialogVisible.value = true
  loading.value = true
  detail.value = null
  subMode.value = sub ?? null
  try {
    const id = typeof feeOrId === 'number' ? feeOrId : feeOrId.id
    detail.value = await FeeApi.getLogisticsFee(id)
  } finally {
    loading.value = false
  }
}

defineExpose({ open })
</script>