<template>
  <!-- 财务 > 物流费用付款（03 的 1043～1058 行）：按子付款单（对公/对私各一条）分别回填；物流在这里新建 / 确认费用 -->
  <!-- ① 数字卡：待回填 N 笔 合计 ¥X -->
  <ContentWrap v-if="unpaidTotal > 0">
    <JscNumberCard
      label="待回填"
      :value="unpaidTotal"
      :tip="`合计 ¥${formatAmount(unpaidAmount)}`"
      tone="warning"
      :active="tab === 'unpaid'"
      @click="switchTab('unpaid')"
    />
  </ContentWrap>

  <!-- ② 页签 + ③ 筛选（页头右上角【新建费用】，有 create 权限才显示；§7 取舍 6） -->
  <ContentWrap>
    <div class="flex items-center">
      <el-tabs v-model="tab" class="flex-1 -mb-15px" @tab-change="onTabChange">
        <el-tab-pane label="待回填" name="unpaid" />
        <el-tab-pane label="已付款" name="paid" />
        <el-tab-pane label="全部" name="all" />
      </el-tabs>
      <el-button
        v-if="canCreateFee"
        type="primary"
        plain
        class="mb-10px"
        @click="openCreateFee"
      >
        <Icon icon="ep:plus" class="mr-3px" />新建费用
      </el-button>
    </div>

    <el-form class="mt-12px -mb-15px" :model="queryParams" ref="queryFormRef" :inline="true" label-width="100px">
      <el-form-item label="公司" prop="serviceProviderId">
        <div class="!w-200px">
          <ArchiveSelect archive="serviceProvider" v-model="queryParams.serviceProviderId" />
        </div>
      </el-form-item>
      <el-form-item label="对公 / 对私" prop="payMethod">
        <el-select v-model="queryParams.payMethod" placeholder="全部" clearable class="!w-120px">
          <el-option label="对公" value="PUBLIC" />
          <el-option label="对私" value="PRIVATE" />
        </el-select>
      </el-form-item>
      <!-- 评审 B2：page 契约没有 bizType 筛选 → 删掉“关联类型”筛选器 -->
      <el-form-item v-if="canQueryVessel" label="船讯" prop="vesselId">
        <div class="!w-200px">
          <!-- 船讯下拉（评审 A8 / B13：走共用 loader，没 jsc:vessel:query 权限不加载、筛选器整体隐藏） -->
          <el-select v-model="queryParams.vesselId" filterable clearable placeholder="全部" class="!w-200px">
            <el-option v-for="v in vesselOptions" :key="v.id" :label="v.voyage" :value="v.id" />
          </el-select>
        </div>
      </el-form-item>
      <el-form-item>
        <el-button @click="handleQuery"><Icon icon="ep:search" class="mr-5px" /> 搜索</el-button>
        <el-button @click="resetQuery"><Icon icon="ep:refresh" class="mr-5px" /> 重置</el-button>
      </el-form-item>
    </el-form>
  </ContentWrap>

  <!-- ④ 列表：一行一条子付款单 + ⑤ 分页 -->
  <ContentWrap>
    <el-table v-loading="loading" :data="list">
      <el-table-column label="付款申请单号" width="170">
        <template #default="{ row }">{{ row.requestNo || '—' }}</template>
      </el-table-column>
      <el-table-column label="费用单号" width="170">
        <template #default="{ row }">{{ row.sourceNo || '-' }}</template>
      </el-table-column>
      <el-table-column label="公司（服务商）" min-width="130" show-overflow-tooltip>
        <template #default="{ row }">{{ row.serviceProviderName || '-' }}</template>
      </el-table-column>
      <el-table-column label="关联" min-width="130" show-overflow-tooltip>
        <template #default="{ row }">{{ feeRefText(row) }}</template>
      </el-table-column>
      <el-table-column label="对公 / 对私" width="90" align="center">
        <template #default="{ row }">{{ row.payMethod === 'PUBLIC' ? '对公' : '对私' }}</template>
      </el-table-column>
      <el-table-column label="应付金额（人民币）" width="150" align="right">
        <template #default="{ row }">{{ formatAmount(row.payableAmount) }}</template>
      </el-table-column>
      <!-- 汇率（03 的 1050 行）：费用单确认时的留存汇率；UNPAID 行回填前还没记 → 显示 “—” -->
      <el-table-column label="汇率" width="100" align="right">
        <template #default="{ row }">{{ row.payExchangeRate ?? '—' }}</template>
      </el-table-column>
      <el-table-column label="收款抬头 / 账号" min-width="170" show-overflow-tooltip>
        <template #default="{ row }">
          <template v-if="row.payeeSnapshot">{{ row.payeeSnapshot.payeeTitle }} · {{ row.payeeSnapshot.accountNo }}</template>
          <span v-else>-</span>
        </template>
      </el-table-column>
      <el-table-column label="状态" width="100" align="center">
        <template #default="{ row }"><JscStatusTag domain="subPayment" :value="row.status" /></template>
      </el-table-column>
      <el-table-column label="操作" width="200" align="center" fixed="right">
        <template #default="{ row }">
          <el-button
            v-if="row.status === 'UNPAID'"
            v-hasPermi="['jsc:sub-payment:pay']"
            link
            type="primary"
            @click="openPay(row)"
          >
            回填
          </el-button>
          <!-- 【退回修改】在子付款单行上：待回填 + 所属费用单待付款（sourceStatus，§3.2）；前置校验在后端（§3.4 reject） -->
          <el-button
            v-if="row.status === 'UNPAID' && row.sourceStatus === 'CONFIRMED'"
            v-hasPermi="['jsc:logistics-fee:reject']"
            link
            type="warning"
            @click="openReject(row)"
          >
            退回修改
          </el-button>
          <el-button
            v-if="row.status === 'PAID'"
            v-hasPermi="['jsc:sub-payment:undo-pay']"
            link
            type="danger"
            @click="openUndo(row)"
          >
            撤销回填
          </el-button>
          <!-- 付款明细按子付款单看（2026-12-06 Taro 定）：只显示这一条子付款单对应的收费项目和应付金额 -->
          <el-button v-if="row.sourceId" link type="primary" @click="openFeeDetail(row)">付款明细</el-button>
        </template>
      </el-table-column>
      <template #empty>
        <JscEmptyState :text="JSC_EMPTY_HINT.subPayment" />
      </template>
    </el-table>
    <Pagination :total="total" v-model:page="queryParams.pageNo" v-model:limit="queryParams.pageSize" @pagination="getList" />
  </ContentWrap>

  <!-- 新建 / 补录费用（散货的在这里选关联 = 散货单） -->
  <JscFeeForm ref="feeFormRef" @success="refresh" />
  <!-- 费用单 / 申请单详情 -->
  <JscFeeDetailDialog ref="feeDetailRef" />
  <!-- 子付款单回填 -->
  <JscSubPayDialog ref="subPayDialogRef" @success="refresh" />
  <!-- 退回 / 撤销回填：填原因 -->
  <JscReasonDialog ref="reasonDialogRef" />
</template>

<script setup lang="ts">
import * as PaymentApi from '@/api/jsc/finance/payment'
import type { JscPaymentVO } from '@/api/jsc/finance/payment'
import * as FeeApi from '@/api/jsc/finance/logistics-fee'
import { checkPermi } from '@/utils/permission'
import ArchiveSelect from '@/views/jsc/components/ArchiveSelect.vue'
import JscNumberCard from '@/views/jsc/components/JscNumberCard.vue'
import JscStatusTag from '@/views/jsc/components/JscStatusTag.vue'
import JscEmptyState from '@/views/jsc/components/JscEmptyState.vue'
import JscFeeForm from '@/views/jsc/components/JscFeeForm.vue'
import JscFeeDetailDialog from '@/views/jsc/components/JscFeeDetailDialog.vue'
import JscSubPayDialog from '@/views/jsc/components/JscSubPayDialog.vue'
import JscReasonDialog from '@/views/jsc/components/JscReasonDialog.vue'
import { JSC_EMPTY_HINT } from '@/views/jsc/components/list'
import { formatAmount } from '@/views/jsc/components/format'
import { loadVesselOptions } from '@/views/jsc/components/financeShared'
import type { JscVesselVO } from '@/api/jsc/shipping/vessel'
import { JSC_PAGE_SIZE } from '@/api/jsc/common/constants'

/** 财务 > 物流费用付款（03 的 1043～1058 行）。行 = 子付款单（paymentType = LOGISTICS）；
 *  物流负责人的【新建费用】【确认】也在这页（按钮按权限显示）。 */
defineOptions({ name: 'JscFinanceLogisticsFeePayment' })

const message = useMessage()
const canCreateFee = checkPermi(['jsc:logistics-fee:create'])
/** 船讯筛选器显隐（评审 A8：没有 jsc:vessel:query 不加载下拉也不显示筛选器，避免 403 红通知） */
const canQueryVessel = checkPermi(['jsc:vessel:query'])

// ======================== 数字卡（调 /jsc/payment/get-summary，§3.2；不再用 page 首页自己数） ========================
const unpaidTotal = ref(0)
const unpaidAmount = ref(0)

const getSummary = async () => {
  if (!checkPermi(['jsc:sub-payment:query'])) return
  try {
    const data = await PaymentApi.getPaymentSummary('LOGISTICS')
    unpaidTotal.value = Number(data?.unpaidCount ?? 0)
    unpaidAmount.value = Number(data?.unpaidTotal ?? 0)
  } catch {
    unpaidTotal.value = 0
    unpaidAmount.value = 0
  }
}

// ======================== 页签 / 筛选 ========================
const tab = ref<'unpaid' | 'paid' | 'all'>('unpaid')
const loading = ref(false)
const list = ref<JscPaymentVO[]>([])
const total = ref(0)
const queryFormRef = ref()
const queryParams = reactive({
  pageNo: 1,
  pageSize: JSC_PAGE_SIZE,
  serviceProviderId: undefined as number | undefined,
  payMethod: undefined as 'PUBLIC' | 'PRIVATE' | undefined,
  vesselId: undefined as number | undefined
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
  if (!checkPermi(['jsc:sub-payment:query'])) return
  loading.value = true
  try {
    // 评审 A12 写法（显式列字段）
    const data = await PaymentApi.getPaymentPage({
      pageNo: queryParams.pageNo,
      pageSize: queryParams.pageSize,
      paymentType: 'LOGISTICS',
      status: tab.value === 'all' ? undefined : tab.value === 'unpaid' ? 'UNPAID' : 'PAID',
      serviceProviderId: queryParams.serviceProviderId,
      payMethod: queryParams.payMethod,
      vesselId: queryParams.vesselId
    })
    list.value = data.list || []
    total.value = data.total
  } finally {
    loading.value = false
  }
}

/** 船讯下拉（评审 A8 / B13：走共用 loader，自带 checkPermi、不筛 status） */
const vesselOptions = ref<JscVesselVO[]>([])
const loadVesselOptionsIfNeeded = async () => {
  if (!canQueryVessel || vesselOptions.value.length) return
  vesselOptions.value = await loadVesselOptions()
}

const handleQuery = () => {
  queryParams.pageNo = 1
  getList()
}

const resetQuery = () => {
  queryFormRef.value?.resetFields()
  handleQuery()
}

const refresh = () => {
  getSummary()
  getList()
}

// ======================== 行渲染 ========================
const feeRefText = (row: JscPaymentVO) =>
  row.bulkOrderId ? row.bulkOrderNo || '-' : row.vesselName || '-'

// ======================== 操作 ========================
const feeFormRef = ref<InstanceType<typeof JscFeeForm>>()
const feeDetailRef = ref<InstanceType<typeof JscFeeDetailDialog>>()
const subPayDialogRef = ref<InstanceType<typeof JscSubPayDialog>>()
const reasonDialogRef = ref<InstanceType<typeof JscReasonDialog>>()

const openCreateFee = () => {
  feeFormRef.value?.open()
}

/** 付款明细按子付款单看（2026-12-06 Taro 定）：只显示这一条子付款单对应的收费项目和应付金额 */
const openFeeDetail = (row: JscPaymentVO) => {
  if (!row.sourceId) return
  const pm = row.payMethod
  feeDetailRef.value?.open(
    row.sourceId,
    pm === 'PUBLIC' || pm === 'PRIVATE' ? { id: row.id, payMethod: pm } : undefined
  )
}

const openPay = (row: JscPaymentVO) => {
  subPayDialogRef.value?.open(row)
}

/** 【退回修改】：退的是它所属的费用单（03 的 1052 行）→ 填原因 + 二次确认 → 子付款单全部作废、费用单转“被退回”。
 *  费用单 id = sourceId（payment.sourceType = FEE）；行上没有费用单状态，退回前置（费用单 CONFIRMED、无已付子单）由后端拦。 */
const openReject = async (row: JscPaymentVO) => {
  if (!row.sourceId) return
  const reason = await reasonDialogRef.value?.open({
    title: '退回修改',
    tip: `退回后费用单（${row.sourceNo || row.sourceId}）转“被退回”，它的付款申请单和子付款单作废，物流改完重新确认。`,
    placeholder: '请填退回原因'
  })
  if (!reason) return
  await message.confirm('确定退回这张费用单？')
  await FeeApi.rejectLogisticsFee({ id: row.sourceId, reason })
  message.success('已退回')
  // 评审 B1：退回后数字卡（待回填）一起刷
  refresh()
}

const openUndo = async (row: JscPaymentVO) => {
  const reason = await reasonDialogRef.value?.open({
    title: '撤销回填',
    tip: `撤销后 ${row.no} 回到“待回填”。`,
    placeholder: '请填撤销回填的原因'
  })
  if (!reason) return
  await message.confirm(`确定撤销 ${row.no} 的回填？`)
  await PaymentApi.undoPayPayment({ id: row.id, version: row.version, reason })
  message.success('已撤销回填')
  // 评审 B1：撤销回填后数字卡（待回填）一起刷
  refresh()
}

onMounted(() => {
  loadVesselOptionsIfNeeded()
  refresh()
})
</script>
