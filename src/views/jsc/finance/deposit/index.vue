<template>
  <!-- 财务 > 定金流水（03 的 1060～1080 行）：每付一笔定金记一条，余额自动累加。无待办数字卡 -->
  <!-- ③ 筛选 + 余额卡（所选供应商的当前余额） -->
  <ContentWrap>
    <el-form :model="queryParams" ref="queryFormRef" :inline="true" label-width="80px" class="-mb-15px">
      <el-form-item label="供应商" prop="supplierId">
        <div class="!w-220px">
          <ArchiveSelect archive="supplier" v-model="queryParams.supplierId" @change="onSupplierChange" />
        </div>
      </el-form-item>
      <el-form-item label="日期" prop="payDate">
        <el-date-picker
          v-model="queryParams.payDate"
          type="daterange"
          value-format="YYYY-MM-DD"
          start-placeholder="开始日期"
          end-placeholder="结束日期"
          class="!w-240px"
        />
      </el-form-item>
      <el-form-item>
        <el-button @click="handleQuery"><Icon icon="ep:search" class="mr-5px" /> 搜索</el-button>
        <el-button @click="resetQuery"><Icon icon="ep:refresh" class="mr-5px" /> 重置</el-button>
      </el-form-item>
      <el-form-item>
        <div class="flex items-center gap-12px">
          <el-button v-if="canCreate" type="primary" plain @click="openForm()">
            <Icon icon="ep:plus" class="mr-3px" />新建
          </el-button>
          <el-button v-if="canExport" plain @click="handleExport">
            <Icon icon="ep:download" class="mr-3px" />导出
          </el-button>
          <div v-if="queryParams.supplierId" class="text-14px">
            {{ supplierName || '所选供应商' }}当前余额：
            <b :class="balance < 0 ? 'text-red-500' : ''">{{ formatAmount(balance) || '0' }}</b> 元
          </div>
        </div>
      </el-form-item>
    </el-form>
  </ContentWrap>

  <!-- ④ 流水表 + ⑤ 分页 -->
  <ContentWrap>
    <el-table v-loading="loading" :data="list">
      <el-table-column label="日期" prop="payDate" width="110" />
      <el-table-column label="供应商" prop="supplierName" min-width="140" show-overflow-tooltip />
      <el-table-column label="金额" width="130" align="right">
        <template #default="{ row }">
          <span :class="Number(row.amount) < 0 ? 'text-red-500' : ''">{{ formatAmount(row.amount) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="经办人" prop="handlerName" width="110">
        <template #default="{ row }">{{ row.handlerName || '-' }}</template>
      </el-table-column>
      <el-table-column label="来源" width="180">
        <template #default="{ row }">
          <JscStatusTag domain="depositSource" :value="row.sourceType" />
          <!-- 付款单抵扣的单号（03 的 1069 行“来源：手录 / 付款单抵扣 + 单号”）；本页“跳转：无”（03 的 1079 行），只作文本展示 -->
          <span v-if="row.sourceType === 'PAYMENT' && row.paymentNo" class="ml-6px">{{ row.paymentNo }}</span>
          <el-tag v-if="row.status === 'VOID'" class="ml-6px" type="info" size="small" :disable-transitions="true">已作废</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="备注" prop="remark" min-width="160" show-overflow-tooltip>
        <template #default="{ row }">{{ row.remark || '-' }}</template>
      </el-table-column>
      <el-table-column label="操作" width="130" align="center" fixed="right">
        <template #default="{ row }">
          <!-- 编辑 / 删除只对手录的（§3.3 前置 source_type = MANUAL） -->
          <template v-if="row.sourceType === 'MANUAL' && row.status === 'VALID'">
            <el-button v-if="canUpdate" link type="primary" @click="openForm(row)">编辑</el-button>
            <el-button v-if="canDelete" link type="danger" @click="handleDelete(row)">删除</el-button>
          </template>
          <span v-else class="text-12px text-gray-400">随付款单</span>
        </template>
      </el-table-column>
      <template #empty>
        <JscEmptyState :text="JSC_EMPTY_HINT.deposit" />
      </template>
    </el-table>
    <Pagination :total="total" v-model:page="queryParams.pageNo" v-model:limit="queryParams.pageSize" @pagination="getList" />
  </ContentWrap>

  <JscDepositForm ref="formRef" @success="refresh" />
</template>

<script setup lang="ts">
import * as DepositApi from '@/api/jsc/finance/deposit'
import type { JscDepositRecordVO } from '@/api/jsc/finance/deposit'
import { JSC_PAGE_SIZE } from '@/api/jsc/common/constants'
import { checkPermi } from '@/utils/permission'
import ArchiveSelect from '@/views/jsc/components/ArchiveSelect.vue'
import JscStatusTag from '@/views/jsc/components/JscStatusTag.vue'
import JscEmptyState from '@/views/jsc/components/JscEmptyState.vue'
import JscDepositForm from '@/views/jsc/components/JscDepositForm.vue'
import { JSC_EMPTY_HINT } from '@/views/jsc/components/list'
import { formatAmount } from '@/views/jsc/components/format'
import download from '@/utils/download'

/** 财务 > 定金流水（03 的 1060～1080 行）。金额负数 = 付款单抵扣自动生成，只读；
 *  改 / 删后余额小于 0 由后端拦（提示照 03 的 1071 行文案，走异常通知）。 */
defineOptions({ name: 'JscFinanceDeposit' })

const message = useMessage()
const canCreate = checkPermi(['jsc:deposit:create'])
const canUpdate = checkPermi(['jsc:deposit:update'])
const canDelete = checkPermi(['jsc:deposit:delete'])
const canExport = checkPermi(['jsc:deposit:export'])

const loading = ref(false)
const list = ref<JscDepositRecordVO[]>([])
const total = ref(0)
const queryFormRef = ref()
const queryParams = reactive({
  pageNo: 1,
  pageSize: JSC_PAGE_SIZE,
  supplierId: undefined as number | undefined,
  payDate: undefined as string[] | undefined
})

/** 余额卡（03 的 1064 行：顶部选了供应商后显示该供应商当前余额） */
const balance = ref(0)
const supplierName = ref('')
const onSupplierChange = (record?: { id?: number; name?: string }) => {
  supplierName.value = record?.name || ''
  loadBalance()
}

const loadBalance = async () => {
  if (!queryParams.supplierId) {
    balance.value = 0
    return
  }
  try {
    const data = await DepositApi.getDepositBalance(queryParams.supplierId)
    balance.value = Number(data?.balance ?? 0)
  } catch {
    balance.value = 0
  }
}

const getList = async () => {
  if (!checkPermi(['jsc:deposit:query'])) return
  loading.value = true
  try {
    const data = await DepositApi.getDepositPage({
      pageNo: queryParams.pageNo,
      pageSize: queryParams.pageSize,
      supplierId: queryParams.supplierId,
      payDateStart: queryParams.payDate?.[0],
      payDateEnd: queryParams.payDate?.[1]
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
  supplierName.value = ''
  balance.value = 0
  handleQuery()
}

const refresh = () => {
  loadBalance()
  getList()
}

// ======================== 操作 ========================
const formRef = ref<InstanceType<typeof JscDepositForm>>()
const openForm = (row?: JscDepositRecordVO) => {
  formRef.value?.open(row ? { row } : undefined)
}

/** 【删除】→ 二次确认 → 后端拦负余额（03 的 1071 行：拦住并提示） */
const handleDelete = async (row: JscDepositRecordVO) => {
  try {
    await message.confirm(`确定删除 ${row.payDate} 的这笔定金（${formatAmount(row.amount)}）？删除后余额自动重算。`)
  } catch {
    return
  }
  await DepositApi.deleteDeposit(row.id)
  message.success('已删除')
  refresh()
}

/** 【导出】当前筛选（03 的 1075 行按钮；权限 jsc:deposit:export） */
const handleExport = async () => {
  const res = await DepositApi.exportDeposit({
    supplierId: queryParams.supplierId,
    payDateStart: queryParams.payDate?.[0],
    payDateEnd: queryParams.payDate?.[1]
  })
  download.excel(res, '定金流水.xlsx')
}

onMounted(() => {
  getList()
})
</script>
