<template>
  <!-- 财务 > 采购付款（03 的 1016～1042 行）：按到期日先后给供应商打款，打完回填 -->
  <!-- ① 数字卡：待付款 N 笔 合计 ¥X、已逾期 N 笔（红） -->
  <ContentWrap v-if="unpaidTotal > 0">
    <JscNumberCard
      label="待付款"
      :value="unpaidTotal"
      :tip="`合计 ¥${formatAmount(unpaidAmount)}`"
      tone="warning"
      :active="tab === 'unpaid'"
      @click="switchTab('unpaid')"
    />
    <JscNumberCard
      label="已逾期"
      :value="overdueCount"
      tone="danger"
      tip="到期日已过还没付款"
      :active="tab === 'unpaid' && overdueOnly"
      @click="onCardOverdue"
    />
  </ContentWrap>

  <!-- ② 页签 + ③ 筛选 -->
  <ContentWrap>
    <el-tabs v-model="tab" class="-mb-15px" @tab-change="onTabChange">
      <el-tab-pane label="待付款" name="unpaid" />
      <el-tab-pane label="已付款" name="paid" />
      <el-tab-pane label="全部" name="all" />
    </el-tabs>

    <el-form class="mt-12px -mb-15px" :model="queryParams" ref="queryFormRef" :inline="true" label-width="90px">
      <el-form-item label="供应商" prop="supplierId">
        <div class="!w-200px">
          <ArchiveSelect archive="supplier" v-model="queryParams.supplierId" />
        </div>
      </el-form-item>
      <el-form-item label="付款方式" prop="payMethod">
        <el-select v-model="queryParams.payMethod" placeholder="全部" clearable class="!w-120px">
          <el-option label="对公" value="PUBLIC" />
          <el-option label="对私" value="PRIVATE" />
        </el-select>
      </el-form-item>
      <el-form-item label="到期日" prop="dueDate">
        <el-date-picker
          v-model="queryParams.dueDate"
          type="daterange"
          value-format="YYYY-MM-DD"
          start-placeholder="开始日期"
          end-placeholder="结束日期"
          class="!w-240px"
        />
      </el-form-item>
      <el-form-item>
        <el-checkbox v-if="tab === 'unpaid'" v-model="overdueOnly">只看已逾期</el-checkbox>
        <el-button @click="handleQuery"><Icon icon="ep:search" class="mr-5px" /> 搜索</el-button>
        <el-button @click="resetQuery"><Icon icon="ep:refresh" class="mr-5px" /> 重置</el-button>
      </el-form-item>
    </el-form>
  </ContentWrap>

  <!-- ④ 列表（到期日已过的待付款行整行标红字提示）+ ⑤ 分页 -->
  <ContentWrap>
    <el-table v-loading="loading" :data="list" :row-class-name="rowClassName">
      <el-table-column label="付款单号" prop="no" width="170" />
      <el-table-column label="来源" width="110" align="center">
        <template #default="{ row }">{{ paymentSourceText(row.billType ?? null, row.sourceType) }}</template>
      </el-table-column>
      <el-table-column label="供应商" prop="supplierName" min-width="130" show-overflow-tooltip />
      <el-table-column label="合同号" prop="sourceNo" width="170" show-overflow-tooltip>
        <template #default="{ row }">
          <!-- 跳转（03 的 1041 行）：点合同号 → 只读查看采购结算页的合同（弹窗） -->
          <el-link type="primary" :underline="false" @click="openContract(row)">{{ row.sourceNo }}</el-link>
        </template>
      </el-table-column>
      <el-table-column label="关联船讯" min-width="130" show-overflow-tooltip>
        <template #default="{ row }">{{ row.sourceType === 'BULK' ? row.bulkOrderNo || '-' : row.vesselName || '-' }}</template>
      </el-table-column>
      <el-table-column label="应付金额" width="110" align="right">
        <template #default="{ row }">{{ formatAmount(row.payableAmount) }}</template>
      </el-table-column>
      <el-table-column label="本次抵扣定金" width="110" align="right">
        <template #default="{ row }">{{ formatAmount(row.depositDeduct) || '0' }}</template>
      </el-table-column>
      <el-table-column label="实际应付" width="110" align="right">
        <template #default="{ row }">{{ formatAmount(row.actualPayable) }}</template>
      </el-table-column>
      <el-table-column label="付款方式" width="90" align="center">
        <template #default="{ row }">{{ payMethodText(row.payMethod) }}</template>
      </el-table-column>
      <el-table-column label="收款抬头 / 账号" min-width="170" show-overflow-tooltip>
        <template #default="{ row }">
          <template v-if="row.payeeSnapshot">{{ row.payeeSnapshot.payeeTitle }} · {{ row.payeeSnapshot.accountNo }}</template>
          <span v-else>-</span>
        </template>
      </el-table-column>
      <el-table-column label="账期" width="80" align="right">
        <template #default="{ row }">{{ row.paymentDays != null ? `${row.paymentDays}天` : '-' }}</template>
      </el-table-column>
      <el-table-column label="账期起算日" width="110">
        <template #default="{ row }">{{ row.startDate || '-' }}</template>
      </el-table-column>
      <el-table-column label="到期日" width="110">
        <template #default="{ row }">
          <span :class="{ 'text-red-500': isOverdue(row.dueDate, row.status) }">{{ row.dueDate || '-' }}</span>
        </template>
      </el-table-column>
      <el-table-column label="状态" width="100" align="center">
        <template #default="{ row }">
          <JscStatusTag v-if="!isOverdue(row.dueDate, row.status)" domain="payment" :value="row.status" />
          <JscStatusTag v-else domain="overdue" :value="true" />
        </template>
      </el-table-column>
      <el-table-column label="操作" width="150" align="center" fixed="right">
        <template #default="{ row }">
          <el-button
            v-if="row.status === 'UNPAID'"
            v-hasPermi="['jsc:purchase-payment:pay']"
            link
            type="primary"
            @click="openPay(row)"
          >
            回填
          </el-button>
          <el-button
            v-if="row.status === 'PAID'"
            v-hasPermi="['jsc:purchase-payment:undo-pay']"
            link
            type="danger"
            @click="openUndo(row)"
          >
            撤销回填
          </el-button>
        </template>
      </el-table-column>
      <template #empty>
        <JscEmptyState :text="JSC_EMPTY_HINT.purchasePayment" />
      </template>
    </el-table>
    <Pagination :total="total" v-model:page="queryParams.pageNo" v-model:limit="queryParams.pageSize" @pagination="getList" />
  </ContentWrap>

  <!-- 回填弹窗（含抵扣定金） -->
  <JscPayDialog ref="payDialogRef" @success="refresh" />
  <!-- 撤销回填：填原因 -->
  <JscReasonDialog ref="reasonDialogRef" />
  <!-- 点合同号 → 只读查看合同 -->
  <JscContractDialog ref="contractDialogRef" />
</template>

<script setup lang="ts">
import * as PaymentApi from '@/api/jsc/finance/payment'
import type { JscPaymentVO } from '@/api/jsc/finance/payment'
import { JSC_PAGE_SIZE } from '@/api/jsc/common/constants'
import { checkPermi } from '@/utils/permission'
import ArchiveSelect from '@/views/jsc/components/ArchiveSelect.vue'
import JscNumberCard from '@/views/jsc/components/JscNumberCard.vue'
import JscStatusTag from '@/views/jsc/components/JscStatusTag.vue'
import JscEmptyState from '@/views/jsc/components/JscEmptyState.vue'
import JscPayDialog from '@/views/jsc/components/JscPayDialog.vue'
import JscReasonDialog from '@/views/jsc/components/JscReasonDialog.vue'
import JscContractDialog from '@/views/jsc/components/JscContractDialog.vue'
import { JSC_EMPTY_HINT } from '@/views/jsc/components/list'
import { formatAmount } from '@/views/jsc/components/format'
import { isOverdue, paymentSourceText } from '@/views/jsc/components/financeShared'

/** 财务 > 采购付款（03 的 1016～1042 行）。paymentType 固定 PURCHASE；页面不显示已作废（后端 page 已滤） */
defineOptions({ name: 'JscFinancePurchasePayment' })

const message = useMessage()

// ======================== 数字卡（调 /jsc/payment/get-summary，§3.2；不再用 page 首页自己数） ========================
const unpaidTotal = ref(0)
const unpaidAmount = ref(0)
const overdueCount = ref(0)

const getSummary = async () => {
  if (!checkPermi(['jsc:purchase-payment:query'])) return
  try {
    const data = await PaymentApi.getPaymentSummary('PURCHASE')
    unpaidTotal.value = Number(data?.unpaidCount ?? 0)
    unpaidAmount.value = Number(data?.unpaidTotal ?? 0)
    overdueCount.value = Number(data?.overdueCount ?? 0)
  } catch {
    unpaidTotal.value = 0
    unpaidAmount.value = 0
    overdueCount.value = 0
  }
}

const onCardOverdue = () => {
  tab.value = 'unpaid'
  overdueOnly.value = true
  onTabChange()
}

// ======================== 页签 / 筛选 ========================
const tab = ref<'unpaid' | 'paid' | 'all'>('unpaid')
const overdueOnly = ref(false)
const loading = ref(false)
const list = ref<JscPaymentVO[]>([])
const total = ref(0)
const queryFormRef = ref()
const queryParams = reactive({
  pageNo: 1,
  pageSize: JSC_PAGE_SIZE,
  supplierId: undefined as number | undefined,
  payMethod: undefined as 'PUBLIC' | 'PRIVATE' | undefined,
  dueDate: undefined as string[] | undefined
})

const onTabChange = () => {
  queryParams.pageNo = 1
  getList()
}

const switchTab = (name: 'unpaid' | 'paid' | 'all') => {
  tab.value = name
  onTabChange()
}

const getList = async () => {
  if (!checkPermi(['jsc:purchase-payment:query'])) return
  loading.value = true
  try {
    // 评审 A12：显式列字段（不 spread queryParams，日期数组原样 spread 会把数组发给后端）
    const data = await PaymentApi.getPaymentPage({
      pageNo: queryParams.pageNo,
      pageSize: queryParams.pageSize,
      paymentType: 'PURCHASE',
      status: tab.value === 'all' ? undefined : tab.value === 'unpaid' ? 'UNPAID' : 'PAID',
      supplierId: queryParams.supplierId,
      payMethod: queryParams.payMethod,
      dueDateStart: queryParams.dueDate?.[0],
      dueDateEnd: queryParams.dueDate?.[1],
      // 评审 A11：只看已逾期 → 传后端筛（契约 §3.2 overdue），不许前端过滤当页
      overdue: tab.value === 'unpaid' && overdueOnly.value ? true : undefined
    })
    list.value = data.list || []
    total.value = data.total
  } finally {
    loading.value = false
  }
}

const handleQuery = () => {
  queryParams.pageNo = 1
  getList()
}

const resetQuery = () => {
  queryFormRef.value?.resetFields()
  overdueOnly.value = false
  handleQuery()
}

const refresh = () => {
  getSummary()
  getList()
}

// ======================== 行渲染 ========================
const payMethodText = (method?: string | null) =>
  method === 'PUBLIC' ? '对公' : method === 'PRIVATE' ? '对私' : '-'

/** 到期日已过的待付款行：整行淡黄提醒（状态列已显示红“已逾期”） */
const rowClassName = ({ row }: { row: JscPaymentVO }) =>
  row.status === 'UNPAID' && isOverdue(row.dueDate, row.status) ? 'jsc-row-warn' : ''

// ======================== 操作 ========================
const payDialogRef = ref<InstanceType<typeof JscPayDialog>>()
const reasonDialogRef = ref<InstanceType<typeof JscReasonDialog>>()
const contractDialogRef = ref<InstanceType<typeof JscContractDialog>>()

const openPay = (row: JscPaymentVO) => {
  payDialogRef.value?.open(row)
}

/** 【撤销回填】→ 填原因（必填）+ 二次确认 → undo-pay（03 的 1036 行） */
const openUndo = async (row: JscPaymentVO) => {
  const reason = await reasonDialogRef.value?.open({
    title: '撤销回填',
    tip: `撤销后 ${row.no} 回到“待付款”，抵扣的定金流水一起作废、余额加回。`,
    placeholder: '请填撤销回填的原因'
  })
  if (!reason) return
  await message.confirm(`确定撤销 ${row.no} 的回填？`)
  await PaymentApi.undoPayPayment({ id: row.id, version: row.version, reason })
  message.success('已撤销回填')
  // 评审 B1：撤销回填后数字卡（待付款 / 已逾期）一起刷
  refresh()
}

/** 点合同号 → 只读查看合同弹窗（03 的 1041 行；权限复用采购结算的读标识，没有就不调） */
const openContract = (row: JscPaymentVO) => {
  if (!row.sourceId || !checkPermi(['jsc:purchase-contract:query', 'jsc:settlement:query'])) return
  contractDialogRef.value?.open({ id: row.sourceId, mode: 'view' })
}

onMounted(() => {
  getSummary()
  getList()
})
</script>
