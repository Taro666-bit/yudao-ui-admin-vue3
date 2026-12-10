<template>
  <!-- ① 数字卡（03 的 419 行：数字卡 → 页签 → 子页签 → 筛选 → 列表；有待办才显示，点击即筛选） -->
  <ContentWrap v-if="summary.toConfirmCount > 0 || summary.missingCount > 0">
    <JscNumberCard
      label="待我确认"
      :value="summary.toConfirmCount"
      tone="warning"
      :active="activeTab === 'NORMAL' && subTab === 'draft' && queryParams.missingType === ''"
      @click="onCardToConfirm"
    />
    <JscNumberCard
      label="缺项"
      :value="summary.missingCount"
      tone="warning"
      tip="缺开票抬头 / 缺中文品名的草稿，不计入“待我确认”"
      :active="activeTab === 'NORMAL' && subTab === 'draft' && queryParams.missingType === 'ANY'"
      @click="onCardMissing"
    />
  </ContentWrap>

  <!-- ② 页签 + 子页签 + ③ 筛选 -->
  <ContentWrap>
    <el-tabs v-model="activeTab" class="-mb-15px" @tab-change="onTabChange">
      <el-tab-pane label="正报合同" name="NORMAL" />
      <el-tab-pane label="买单结算" name="BUYOUT" />
    </el-tabs>

    <!-- 子页签：正报 = 草稿 / 已确认；买单 = 待确认（草稿）/ 未付款 / 已付款（03 的 421 行） -->
    <el-radio-group v-model="subTab" class="mt-12px" @change="onSubTabChange">
      <el-radio-button value="draft">草稿</el-radio-button>
      <template v-if="activeTab === 'NORMAL'">
        <el-radio-button value="confirmed">已确认</el-radio-button>
      </template>
      <template v-else>
        <el-radio-button value="unpaid">未付款</el-radio-button>
        <el-radio-button value="paid">已付款</el-radio-button>
      </template>
    </el-radio-group>

    <el-form class="mt-12px -mb-15px" :model="queryParams" ref="queryFormRef" :inline="true" label-width="100px">
      <el-form-item label="单号" prop="no">
        <el-input v-model="queryParams.no" placeholder="合同号 / 结算单号" clearable @keyup.enter="handleQuery" class="!w-200px" />
      </el-form-item>
      <el-form-item label="供应商" prop="supplierId">
        <div class="!w-200px">
          <ArchiveSelect archive="supplier" v-model="queryParams.supplierId" />
        </div>
      </el-form-item>
      <el-form-item v-if="canQueryVessel" label="船讯" prop="vesselId">
        <div class="!w-200px">
          <!-- 船讯下拉（评审 A8：没 jsc:vessel:query 权限不加载不显示，避免 403 红通知；共用 loader） -->
          <el-select v-model="queryParams.vesselId" filterable clearable placeholder="全部" class="!w-200px">
            <el-option v-for="v in vesselOptions" :key="v.id" :label="v.voyage" :value="v.id" />
          </el-select>
        </div>
      </el-form-item>
      <el-form-item label="来源" prop="sourceType">
        <el-select v-model="queryParams.sourceType" placeholder="全部" clearable class="!w-140px">
          <el-option label="转出运" value="DEPART" />
          <el-option label="货代直发" value="BULK" />
        </el-select>
      </el-form-item>
      <el-form-item label="缺项" prop="missingType">
        <el-select v-model="queryParams.missingType" placeholder="全部" clearable class="!w-140px">
          <el-option v-for="opt in MISSING_TYPE_OPTIONS.slice(1)" :key="opt.value" :label="opt.label" :value="opt.value" />
        </el-select>
      </el-form-item>
      <el-form-item>
        <el-button @click="handleQuery"><Icon icon="ep:search" class="mr-5px" /> 搜索</el-button>
        <el-button @click="resetQuery"><Icon icon="ep:refresh" class="mr-5px" /> 重置</el-button>
      </el-form-item>
    </el-form>
  </ContentWrap>

  <!-- ④ 列表 + ⑤ 分页 -->
  <ContentWrap>
    <el-table v-loading="loading" :data="list" :row-class-name="rowClassName">
      <el-table-column :label="activeTab === 'NORMAL' ? '合同号' : '结算单号'" prop="no" width="180" />
      <el-table-column label="供应商" prop="supplierName" min-width="140" show-overflow-tooltip />
      <el-table-column label="关联船讯" min-width="150" show-overflow-tooltip>
        <!-- 直发来源的结算单显示直发单号（03 的 431 行；v1.32 前叫“散货单”） -->
        <template #default="{ row }">{{ row.sourceType === 'BULK' ? row.bulkOrderNo || '-' : row.vesselName || '-' }}</template>
      </el-table-column>
      <el-table-column label="报关单号" min-width="150" show-overflow-tooltip>
        <template #default="{ row }">
          <span :class="{ 'text-gray-400': declDisplayOf(row).gray }" :title="declDisplayOf(row).tip">
            {{ declDisplayOf(row).text }}
          </span>
        </template>
      </el-table-column>
      <el-table-column label="数量合计" width="90" align="right">
        <template #default="{ row }">{{ row.totalQty ?? '-' }}</template>
      </el-table-column>
      <el-table-column :label="activeTab === 'NORMAL' ? '总金额' : '金额'" width="120" align="right">
        <template #default="{ row }">{{ formatAmount(row.totalAmount) || '-' }}</template>
      </el-table-column>
      <el-table-column label="开票抬头" min-width="140" show-overflow-tooltip>
        <template #default="{ row }">{{ row.invoiceTitleName || '-' }}</template>
      </el-table-column>
      <el-table-column label="账期" width="80" align="right">
        <template #default="{ row }">{{ row.paymentDays != null ? `${row.paymentDays}天` : '-' }}</template>
      </el-table-column>
      <el-table-column label="账期起算日" width="110">
        <template #default="{ row }">{{ row.startDate || '-' }}</template>
      </el-table-column>
      <el-table-column label="到期日" width="110">
        <template #default="{ row }">{{ row.dueDate || '-' }}</template>
      </el-table-column>
      <el-table-column label="付款方式" width="90" align="center">
        <template #default="{ row }">{{ payMethodText(row.payMethod) }}</template>
      </el-table-column>
      <el-table-column label="付款状态" width="100" align="center">
        <template #default="{ row }">
          <JscStatusTag v-if="row.paymentStatus" domain="payment" :value="row.paymentStatus" />
          <span v-else>-</span>
        </template>
      </el-table-column>
      <el-table-column label="状态" width="110" align="center">
        <template #default="{ row }">
          <JscStatusTag domain="contract" :value="row.status" />
          <!-- 缺项草稿：状态旁显示“缺开票抬头 / 缺中文品名”（03 的 425 行） -->
          <JscRowWarnTag v-for="label in missingLabelsOf(row.missingFields)" :key="label" :tip="label" />
        </template>
      </el-table-column>
      <el-table-column label="操作" width="200" align="center" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openDetail(row)">查看</el-button>
          <!-- 【编辑】只对 DRAFT 显示（03 的 443 行） -->
          <el-button
            v-if="row.status === 'DRAFT'"
            v-hasPermi="['jsc:purchase-contract:update']"
            link
            type="primary"
            @click="openEdit(row)"
          >
            编辑
          </el-button>
          <!-- 确认 / 结算确认：正报写权限 purchase-contract:confirm，买单 settlement:confirm（§3.1） -->
          <el-button
            v-if="row.status === 'DRAFT' && activeTab === 'NORMAL'"
            v-hasPermi="['jsc:purchase-contract:confirm']"
            link
            type="primary"
            @click="openConfirm(row)"
          >
            确认
          </el-button>
          <el-button
            v-if="row.status === 'DRAFT' && activeTab === 'BUYOUT'"
            v-hasPermi="['jsc:settlement:confirm']"
            link
            type="primary"
            @click="openEdit(row, 'confirm')"
          >
            结算确认
          </el-button>
          <!-- 导出：草稿和已确认都能导（03 的 450 行） -->
          <el-button
            v-if="row.status === 'DRAFT' || row.status === 'CONFIRMED'"
            v-hasPermi="['jsc:purchase-contract:export']"
            link
            type="primary"
            :loading="exportingId === row.id"
            @click="handleExport(row)"
          >
            导出
          </el-button>
        </template>
      </el-table-column>
      <template #empty>
        <JscEmptyState :text="emptyHint" />
      </template>
    </el-table>
    <Pagination :total="total" v-model:page="queryParams.pageNo" v-model:limit="queryParams.pageSize" @pagination="getList" />
  </ContentWrap>

  <!-- 查看 / 编辑 / 结算确认共用弹窗 -->
  <JscContractDialog ref="contractDialogRef" @success="refresh" />
  <!-- 确认框（正报【确认】） -->
  <JscContractConfirm ref="confirmRef" @success="refresh" />
  <!-- 导出缺项提醒（评审 B3：labels 模式，只列字段名字符串） -->
  <el-dialog v-model="missingAlertVisible" title="导出提醒" width="420px" append-to-body>
    <JscMissingFieldAlert
      :missing-fields="[]"
      :labels="missingAlertLabels"
      title="以下字段系统没有数据，已留空"
    />
    <template #footer>
      <el-button type="primary" @click="missingAlertVisible = false">知道了</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import * as ContractApi from '@/api/jsc/purchase/contract'
import type { JscPurchaseContractVO } from '@/api/jsc/purchase/contract'
import { checkPermi } from '@/utils/permission'
import ArchiveSelect from '@/views/jsc/components/ArchiveSelect.vue'
import JscNumberCard from '@/views/jsc/components/JscNumberCard.vue'
import JscStatusTag from '@/views/jsc/components/JscStatusTag.vue'
import JscRowWarnTag from '@/views/jsc/components/JscRowWarnTag.vue'
import JscEmptyState from '@/views/jsc/components/JscEmptyState.vue'
import JscMissingFieldAlert from '@/views/jsc/components/JscMissingFieldAlert.vue'
import JscContractDialog from '@/views/jsc/components/JscContractDialog.vue'
import JscContractConfirm from '@/views/jsc/components/JscContractConfirm.vue'
import { JSC_EMPTY_HINT } from '@/views/jsc/components/list'
import { formatAmount } from '@/views/jsc/components/format'
import {
  MISSING_TYPE_OPTIONS,
  declNoDisplay,
  loadVesselOptions,
  missingLabelsOf
} from '@/views/jsc/components/financeShared'
import type { JscVesselVO } from '@/api/jsc/shipping/vessel'
import { JSC_PAGE_SIZE } from '@/api/jsc/common/constants'

/** 采购 > 采购结算（03 的 415～458 行）：正报合同 / 买单结算两页签，草稿确认后自动进财务待付池 */
defineOptions({ name: 'JscPurchaseSettlement' })

// ======================== 数字卡 ========================
const summary = ref({ toConfirmCount: 0, missingCount: 0 })
const getSummary = async () => {
  if (!checkPermi(['jsc:purchase-contract:query', 'jsc:settlement:query'])) return
  try {
    summary.value = await ContractApi.getPurchaseContractSummary()
  } catch {
    summary.value = { toConfirmCount: 0, missingCount: 0 }
  }
}

/** 数字卡“待我确认”点进 → 子页签“草稿”且缺项筛选清空（任务书 §5 前端第 3 条） */
const onCardToConfirm = () => {
  activeTab.value = 'NORMAL'
  subTab.value = 'draft'
  queryParams.missingType = undefined
  handleQuery()
}
/** 数字卡“缺项”点进 → 子页签“草稿” + 缺项 = ANY（两种缺项都算） */
const onCardMissing = () => {
  activeTab.value = 'NORMAL'
  subTab.value = 'draft'
  queryParams.missingType = 'ANY'
  handleQuery()
}

// ======================== 页签 / 子页签 ========================
const activeTab = ref<'NORMAL' | 'BUYOUT'>('NORMAL')
const subTab = ref<'draft' | 'confirmed' | 'unpaid' | 'paid'>('draft')

const onTabChange = () => {
  // 切页签回到各自的默认子页签（买单默认“待确认” = 草稿）
  subTab.value = 'draft'
  onSubTabChange()
}

const onSubTabChange = () => {
  queryParams.pageNo = 1
  getList()
}

// ======================== 筛选 / 列表 ========================
const loading = ref(false)
const list = ref<JscPurchaseContractVO[]>([])
const total = ref(0)
const queryFormRef = ref()
const queryParams = reactive({
  pageNo: 1,
  pageSize: JSC_PAGE_SIZE,
  no: undefined as string | undefined,
  supplierId: undefined as number | undefined,
  vesselId: undefined as number | undefined,
  sourceType: undefined as string | undefined,
  missingType: undefined as string | undefined
})

/** 子页签 → 后端筛选参数：草稿 = status=DRAFT；已确认 = CONFIRMED；
 *  买单“未付款 / 已付款” = 已确认 + 付款状态（03 的 1196 行：待确认 / 未付款 / 已付款 = 草稿 / 已确认且付款单待付款 / 已确认且付款单已付款） */
const statusParams = computed(() => {
  if (activeTab.value === 'NORMAL') {
    return subTab.value === 'draft' ? { status: 'DRAFT' } : { status: 'CONFIRMED' }
  }
  if (subTab.value === 'draft') return { status: 'DRAFT' }
  if (subTab.value === 'unpaid') return { status: 'CONFIRMED', paymentStatus: 'UNPAID' }
  return { status: 'CONFIRMED', paymentStatus: 'PAID' }
})

const getList = async () => {
  if (!checkPermi(['jsc:purchase-contract:query', 'jsc:settlement:query'])) return
  loading.value = true
  try {
    const data = await ContractApi.getPurchaseContractPage({
      ...queryParams,
      ...statusParams.value,
      billType: activeTab.value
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
  handleQuery()
}

/** 列表 + 数字卡一起刷 */
const refresh = () => {
  getSummary()
  getList()
}

// ======================== 行渲染（容错，不许抛） ========================
const payMethodText = (method?: string | null) =>
  method === 'PUBLIC' ? '对公' : method === 'PRIVATE' ? '对私' : '-'

const declDisplayOf = (row: JscPurchaseContractVO) => declNoDisplay(row.declNos)

/** 船讯下拉（评审 A8 / B13：走共用 loader，自带 checkPermi、不筛 status） */
const canQueryVessel = checkPermi(['jsc:vessel:query'])
const vesselOptions = ref<JscVesselVO[]>([])
const loadVesselOptionsIfNeeded = async () => {
  if (!canQueryVessel || vesselOptions.value.length) return
  vesselOptions.value = await loadVesselOptions()
}

/** 缺项草稿整行标黄：missingFields 非空的 DRAFT 行（03 的 425 行；非 DRAFT 后端恒 []） */
const rowClassName = ({ row }: { row: JscPurchaseContractVO }) =>
  row.status === 'DRAFT' && (row.missingFields || []).length > 0 ? 'jsc-row-warn' : ''

// ======================== 操作 ========================
const contractDialogRef = ref<InstanceType<typeof JscContractDialog>>()
const confirmRef = ref<InstanceType<typeof JscContractConfirm>>()
/** 导出缺项提醒（评审 B3） */
const missingAlertVisible = ref(false)
const missingAlertLabels = ref<string[]>([])

/** 【查看】= mode view（列表行没有 items，弹窗里 get） */
const openDetail = (row: JscPurchaseContractVO) => {
  contractDialogRef.value?.open({ id: row.id, mode: 'view' })
}
const openEdit = (row: JscPurchaseContractVO, mode: 'edit' | 'confirm' = 'edit') => {
  contractDialogRef.value?.open({ id: row.id, mode })
}
/** 正报【确认】→ 确认框（起算日 / 到期日文案用列表行上的，不再要接口） */
const openConfirm = (row: JscPurchaseContractVO) => {
  confirmRef.value?.open(row)
}

const exportingId = ref<number>()
/** 【导出】→ 有缺字段先弹提醒再下载（03 的 450 行“先列出合同里空着的字段 → 生成 Word”；评审 B3：改弹 JscMissingFieldAlert） */
const handleExport = async (row: JscPurchaseContractVO) => {
  exportingId.value = row.id
  try {
    const resp = await ContractApi.exportPurchaseContract(row.id)
    const labels = (resp?.missingFields || []).map((f) => f.label).filter(Boolean)
    if (labels.length) {
      missingAlertLabels.value = labels
      missingAlertVisible.value = true
    }
    if (resp?.fileUrl) window.open(resp.fileUrl, '_blank')
  } finally {
    exportingId.value = undefined
  }
}

const emptyHint = computed(() =>
  activeTab.value === 'NORMAL' ? JSC_EMPTY_HINT.contractNormal : JSC_EMPTY_HINT.contractBuyout
)

onMounted(() => {
  loadVesselOptionsIfNeeded()
  refresh()
})
</script>
