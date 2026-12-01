<template>
  <!-- 费用一览表（03 的 794 行列：申请单号、公司、费用项目数、对公合计、对私合计、原文件、状态、操作） -->
  <el-table v-loading="loading" :data="list" :show-header="true">
    <el-table-column label="付款申请单号" width="170">
      <template #default="{ row }">{{ row.requestNo || '-' }}</template>
    </el-table-column>
    <el-table-column label="公司（服务商）" min-width="130" show-overflow-tooltip>
      <template #default="{ row }">{{ row.serviceProviderName || '-' }}</template>
    </el-table-column>
    <!-- 费用项目数：契约没给 itemCount、page 不带 items（评审 A4）→ 显示“—”，明细看【查看明细】 -->
    <el-table-column label="费用项目数" width="90" align="right">
      <template #default>—</template>
    </el-table-column>
    <el-table-column label="对公合计（人民币）" width="150" align="right">
      <template #default="{ row }">{{ formatAmount(row.publicTotal) || '-' }}</template>
    </el-table-column>
    <el-table-column label="对私合计（人民币）" width="150" align="right">
      <template #default="{ row }">{{ formatAmount(row.privateTotal) || '-' }}</template>
    </el-table-column>
    <el-table-column label="原文件" min-width="160" show-overflow-tooltip>
      <template #default="{ row }">
        <el-link v-if="row.sourceFileUrl" type="primary" :href="row.sourceFileUrl" target="_blank" :underline="false">
          {{ row.sourceFileName || '查看' }}
        </el-link>
        <span v-else>-</span>
      </template>
    </el-table-column>
    <el-table-column label="状态" width="110" align="center">
      <template #default="{ row }">
        <JscStatusTag domain="feeOrder" :value="row.status" />
        <!-- 被退回：状态旁显示财务填的原因（03 的 798 行） -->
        <el-tooltip v-if="row.status === 'REJECTED' && row.rejectReason" :content="row.rejectReason" placement="top">
          <Icon icon="ep:warning" class="ml-4px !text-14px text-warning align-middle" />
        </el-tooltip>
      </template>
    </el-table-column>
    <el-table-column v-if="!readonly" label="操作" width="150" align="center" fixed="right">
      <template #default="{ row }">
        <el-button link type="primary" @click="emit('detail', row)">查看明细</el-button>
        <!-- 补录：录费用中 / 被退回的可再编辑（EDITING / REJECTED） -->
        <el-button
          v-if="row.status === 'EDITING' || row.status === 'REJECTED'"
          v-hasPermi="['jsc:logistics-fee:update']"
          link
          type="primary"
          @click="emit('edit', row)"
        >
          补录
        </el-button>
      </template>
    </el-table-column>
    <template #empty>
      <JscEmptyState :text="emptyText" />
    </template>
  </el-table>
</template>

<script setup lang="ts">
import type { JscLogisticsFeePageRowVO } from '@/api/jsc/finance/logistics-fee'
import JscStatusTag from '@/views/jsc/components/JscStatusTag.vue'
import JscEmptyState from '@/views/jsc/components/JscEmptyState.vue'
import { formatAmount } from '@/views/jsc/components/format'

/** 「费用」页签和「物流费用付款」页共用的费用列表（03 的 1505 行：共用费用列表组件）。
 *  行 = page 行（不带 items）；明细看【查看明细】弹窗。 */
defineOptions({ name: 'JscFeeTable' })

withDefaults(
  defineProps<{
    list: JscLogisticsFeePageRowVO[]
    loading?: boolean
    readonly?: boolean
    emptyText?: string
  }>(),
  { loading: false, readonly: false, emptyText: '这一票还没有费用。拿到费用确认单后点【新建费用】。' }
)

const emit = defineEmits<{
  detail: [row: JscLogisticsFeePageRowVO]
  edit: [row: JscLogisticsFeePageRowVO]
}>()
</script>
