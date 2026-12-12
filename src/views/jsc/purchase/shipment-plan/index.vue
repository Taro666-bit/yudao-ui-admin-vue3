<template>
  <!-- ① 数字卡（有待办才显示，点击即筛选）：货好待出 N 行（差量退回数字卡 2026-12-03 v1.2 去掉） -->
  <ContentWrap v-if="readyCount > 0">
    <JscNumberCard
      label="货好待出"
      :value="readyCount"
      tone="warning"
      :active="tab === 'ready'"
      @click="switchTab('ready')"
    />
  </ContentWrap>

  <!-- ② 页签 + ③ 筛选 -->
  <ContentWrap>
    <el-tabs v-model="tab" class="-mb-15px" @tab-change="onTabChange">
      <el-tab-pane label="货好待出" name="ready" />
      <el-tab-pane label="待填货好" name="noReady" />
      <el-tab-pane label="已出货" name="shipped" />
      <el-tab-pane label="已出完" name="finished" />
      <el-tab-pane label="已关闭" name="closed" />
      <el-tab-pane label="直发单" name="bulk" />
    </el-tabs>

    <!-- 直发单页签：只按状态、货代筛 -->
    <el-form
      v-if="isBulkTab"
      class="-mb-15px"
      :model="bulkQueryParams"
      ref="bulkQueryFormRef"
      :inline="true"
      label-width="100px"
    >
      <el-form-item label="状态" prop="status">
        <el-select v-model="bulkQueryParams.status" placeholder="请选择" clearable class="!w-240px">
          <el-option
            v-for="(item, key) in JSC_STATUS_MAP.bulkOrder"
            :key="key"
            :label="item[1]"
            :value="key"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="货代" prop="forwarderId">
        <div class="!w-240px">
          <ArchiveSelect archive="serviceProvider" v-model="bulkQueryParams.forwarderId" />
        </div>
      </el-form-item>
      <el-form-item>
        <el-button @click="handleQuery"><Icon icon="ep:search" class="mr-5px" /> 搜索</el-button>
        <el-button @click="resetQuery"><Icon icon="ep:refresh" class="mr-5px" /> 重置</el-button>
      </el-form-item>
    </el-form>

    <!-- 行页签：采购单号、供应商、项目、SKU、目的国家、货好日期（起止） -->
    <el-form
      v-else
      class="-mb-15px"
      :model="queryParams"
      ref="queryFormRef"
      :inline="true"
      label-width="100px"
    >
      <el-form-item label="采购单号" prop="no">
        <el-input
          v-model="queryParams.no"
          placeholder="请输入采购单号"
          clearable
          @keyup.enter="handleQuery"
          class="!w-240px"
        />
      </el-form-item>
      <el-form-item label="供应商" prop="supplierId">
        <div class="!w-240px">
          <ArchiveSelect archive="supplier" v-model="queryParams.supplierId" />
        </div>
      </el-form-item>
      <el-form-item label="项目" prop="projectId">
        <div class="!w-240px">
          <ArchiveSelect archive="project" v-model="queryParams.projectId" />
        </div>
      </el-form-item>
      <el-form-item label="SKU" prop="productId">
        <div class="!w-240px">
          <ArchiveSelect archive="product" v-model="queryParams.productId" />
        </div>
      </el-form-item>
      <el-form-item label="目的国家" prop="countryCode">
        <el-select v-model="queryParams.countryCode" placeholder="请选择国家/地区" clearable filterable class="!w-240px">
          <el-option
            v-for="dict in getStrDictOptions(DICT_TYPE.JSC_COUNTRY)"
            :key="dict.value"
            :label="dict.label"
            :value="dict.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="货好日期" prop="readyDate">
        <el-date-picker
          v-model="queryParams.readyDate"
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
    </el-form>
  </ContentWrap>

  <!-- ④ 列表：直发单页签 -->
  <ContentWrap v-if="isBulkTab">
    <el-table v-loading="loading" :data="bulkList">
      <el-table-column label="直发单号" prop="no" width="170" />
      <el-table-column label="生成时间" prop="createTime" width="160" :formatter="dateFormatter" />
      <el-table-column label="来源采购单行" min-width="240">
        <!-- 一行一个采购单行：SKU ×数量；多行换行显示 -->
        <template #default="{ row }">
          <div v-for="item in row.items || []" :key="item.id" class="leading-20px">
            {{ item.purchaseOrderNo }} · {{ item.productSku }} × {{ formatNumber(item.qty) }}
          </div>
        </template>
      </el-table-column>
      <el-table-column label="货代" min-width="140" show-overflow-tooltip>
        <template #default="{ row }">{{ row.forwarderName || '-' }}</template>
      </el-table-column>
      <el-table-column label="金额" width="110" align="right">
        <template #default="{ row }">{{ formatAmount(row.amount) || '-' }}</template>
      </el-table-column>
      <!-- 运输方式（v1.32 加）：空运 / 海运拼箱 / 陆运；没补录的显示 - -->
      <el-table-column label="运输方式" width="100" align="center">
        <template #default="{ row }">{{ transportMethodLabel(row.transportMethod) }}</template>
      </el-table-column>
      <el-table-column label="预计到仓日" width="120">
        <template #default="{ row }">{{ row.eta || '-' }}</template>
      </el-table-column>
      <el-table-column label="备注" min-width="140" show-overflow-tooltip>
        <template #default="{ row }">{{ row.remark || '-' }}</template>
      </el-table-column>
      <el-table-column label="状态" width="90" align="center">
        <template #default="{ row }">
          <JscStatusTag domain="bulkOrder" :value="row.status" />
        </template>
      </el-table-column>
      <el-table-column label="货款付款状态" width="120" align="center">
        <!-- 结算单草稿 灰“未确认” / 已确认 绿 / 没有结算单（被撤回作废后）“-” -->
        <template #default="{ row }">
          <JscStatusTag v-if="row.settlementStatus" domain="bulkSettlement" :value="row.settlementStatus" />
          <span v-else>-</span>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="200" align="center" fixed="right">
        <template #default="{ row }">
          <!-- 补录：只在途的单能补；除备注外都可留空后补 -->
          <el-button
            v-if="row.status === 'IN_TRANSIT'"
            link
            type="primary"
            @click="handleBulkEdit(row)"
            v-hasPermi="['jsc:bulk-order:update']"
          >
            补录
          </el-button>
          <!-- 确认到仓：在途 → 已到仓，不弹确认 -->
          <el-button
            v-if="row.status === 'IN_TRANSIT'"
            link
            type="primary"
            :loading="arrivingId === row.id"
            @click="handleBulkArrival(row)"
            v-hasPermi="['jsc:bulk-order:confirm-arrival']"
          >
            确认到仓
          </el-button>
          <!-- 撤回：条件不满足的按钮不显示（withdrawable 由后端算） -->
          <el-button
            v-if="row.withdrawable === true"
            link
            type="danger"
            @click="handleBulkWithdraw(row)"
            v-hasPermi="['jsc:bulk-order:withdraw']"
          >
            撤回
          </el-button>
        </template>
      </el-table-column>
      <template #empty>
        <JscEmptyState text="还没有直发单。出货时勾选“走货代直发”会生成。" />
      </template>
    </el-table>
    <Pagination
      :total="bulkTotal"
      v-model:page="bulkQueryParams.pageNo"
      v-model:limit="bulkQueryParams.pageSize"
      @pagination="getBulkList"
    />
  </ContentWrap>

  <!-- ④ 列表：行页签 -->
  <ContentWrap v-else>
    <!-- 【出货】：勾选多行后的列表上方按钮 -->
    <div v-if="canShipTab" class="mb-8px flex items-center">
      <el-button
        type="primary"
        plain
        :disabled="!selectedRows.length"
        @click="handleShip"
        v-hasPermi="['jsc:purchase-order:ship', 'jsc:purchase-order:ship-bulk']"
      >
        <Icon icon="ep:promotion" class="mr-5px" /> 出货
      </el-button>
      <span v-if="selectedRows.length" class="ml-10px text-13px text-gray-500">
        已选 {{ selectedRows.length }} 行
      </span>
    </div>
    <el-table
      v-loading="loading"
      :data="list"
      :row-class-name="rowClassName"
      @selection-change="onSelectionChange"
    >
      <el-table-column v-if="canShipTab" type="selection" width="45" :selectable="canSelect" />
      <el-table-column label="采购单号" prop="no" width="170" />
      <el-table-column label="供应商" prop="supplierName" min-width="140" show-overflow-tooltip />
      <el-table-column label="项目" prop="projectName" min-width="110" show-overflow-tooltip />
      <el-table-column label="店铺" min-width="110" show-overflow-tooltip>
        <template #default="{ row }">{{ row.shopName || '-' }}</template>
      </el-table-column>
      <el-table-column label="目的国家" min-width="110">
        <template #default="{ row }">
          <dict-tag v-if="row.countryCode" :type="DICT_TYPE.JSC_COUNTRY" :value="row.countryCode" />
          <span v-else>-</span>
        </template>
      </el-table-column>
      <el-table-column label="SKU" prop="productSku" width="130" show-overflow-tooltip />
      <el-table-column label="品名" prop="productName" min-width="140" show-overflow-tooltip />
      <el-table-column label="结算方式" width="90" align="center">
        <template #default="{ row }">{{ settleMethodText(row.settleMethod) }}</template>
      </el-table-column>
      <el-table-column label="采购数" width="80" align="right">
        <template #default="{ row }"><JscQtyChain :row="row" field="qty" /></template>
      </el-table-column>
      <el-table-column label="已出数" width="80" align="right">
        <template #default="{ row }"><JscQtyChain :row="row" field="shippedQty" /></template>
      </el-table-column>
      <el-table-column label="待出数" width="90" align="right">
        <!-- 已关闭的行显示“已关闭”+ 悬停“关闭时未出 X 件” -->
        <template #default="{ row }"><JscQtyChain :row="row" field="waitQty" /></template>
      </el-table-column>
      <el-table-column label="已装柜数" width="90" align="right">
        <template #default="{ row }"><JscQtyChain :row="row" field="loadedQty" /></template>
      </el-table-column>
      <el-table-column label="待装柜数" width="90" align="right">
        <template #default="{ row }"><JscQtyChain :row="row" field="waitLoadQty" /></template>
      </el-table-column>
      <el-table-column label="不含税单价" width="110" align="right">
        <template #default="{ row }">{{ formatPrice(row.price) || '-' }}</template>
      </el-table-column>
      <el-table-column label="需求时间" width="100">
        <template #default="{ row }">{{ row.demandMonth || '-' }}</template>
      </el-table-column>
      <el-table-column label="货好日期" width="150">
        <!-- 行内直接改（填了 = 货好，才能出货） -->
        <template #default="{ row }">
          <el-date-picker
            v-if="canEditReadyDate(row)"
            v-model="row.readyDate"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="未填"
            :clearable="false"
            size="small"
            class="!w-130px"
            @change="onReadyDateChange(row)"
          />
          <!-- 待出数 > 0 但货好日期空 → 黄（提醒去填） -->
          <span v-else-if="!row.readyDate && row.rowStatus !== 'CLOSED'" class="text-warning">未填</span>
          <span v-else>{{ row.readyDate || '-' }}</span>
        </template>
      </el-table-column>
      <el-table-column label="行状态" width="90" align="center">
        <template #default="{ row }">
          <JscStatusTag domain="poRow" :value="row.rowStatus" />
        </template>
      </el-table-column>
      <!-- v1.34：「已关闭」页签展示关闭原因 -->
      <el-table-column v-if="tab === 'closed'" label="关闭原因" min-width="160" show-overflow-tooltip>
        <template #default="{ row }">{{ row.closeReason || '-' }}</template>
      </el-table-column>
      <el-table-column label="操作" width="120" align="center" fixed="right">
        <template #default="{ row }">
          <!-- v1.34：仅对未关闭且还有未装柜/直发余量（loadedQty + bulkQty < qty）的行开放，只给采购 -->
          <el-button
            v-if="canCloseRow(row)"
            link
            type="danger"
            @click="handleClose(row)"
            v-hasPermi="['jsc:purchase-order:close']"
          >
            关闭
          </el-button>
          <!-- 撤销关闭：只在已关闭的行上，只给超管 -->
          <el-button
            v-else-if="row.closed"
            link
            type="primary"
            @click="handleReopen(row)"
            v-hasPermi="['jsc:purchase-order:reopen']"
          >
            撤销关闭
          </el-button>
        </template>
      </el-table-column>
      <template #empty>
        <JscEmptyState :text="JSC_EMPTY_HINT.shipPlan" />
      </template>
    </el-table>
    <Pagination
      :total="total"
      v-model:page="queryParams.pageNo"
      v-model:limit="queryParams.pageSize"
      @pagination="getList"
    />
  </ContentWrap>

  <!-- 出货弹窗 -->
  <ShipDialog ref="shipDialogRef" @success="refresh" />
  <!-- 直发单字段弹窗：出货第二步 和【补录】共用 -->
  <BulkOrderForm ref="bulkFormRef" @success="getBulkList" />
</template>

<script setup lang="ts">
import { ElMessageBox } from 'element-plus'
import { dateFormatter } from '@/utils/formatTime'
import { DICT_TYPE, getStrDictOptions } from '@/utils/dict'
import * as ShipPlanApi from '@/api/jsc/purchase/ship-plan'
import type { JscShipPlanItemVO, JscShipPlanTab } from '@/api/jsc/purchase/ship-plan'
import * as BulkOrderApi from '@/api/jsc/purchase/bulk-order'
import { transportMethodLabel } from '@/api/jsc/purchase/bulk-order'
import type { JscBulkOrderVO } from '@/api/jsc/purchase/bulk-order'
import { JscSettleMethodEnum } from '@/api/jsc/purchase/order'
import { JSC_PAGE_SIZE } from '@/api/jsc/common/constants'
import { hasPermission } from '@/directives/permission/hasPermi'
import ArchiveSelect from '@/views/jsc/components/ArchiveSelect.vue'
import JscNumberCard from '@/views/jsc/components/JscNumberCard.vue'
import JscStatusTag from '@/views/jsc/components/JscStatusTag.vue'
import JscQtyChain from '@/views/jsc/components/JscQtyChain.vue'
import JscEmptyState from '@/views/jsc/components/JscEmptyState.vue'
import { JSC_EMPTY_HINT } from '@/views/jsc/components/list'
import { JSC_STATUS_MAP } from '@/views/jsc/components/statusMap'
import { formatAmount, formatNumber, formatPrice } from '@/views/jsc/components/format'
import ShipDialog from './ShipDialog.vue'
import BulkOrderForm from './BulkOrderForm.vue'

/**
 * 采购 > 出货计划：供应商通知货好了 → 填货好日期 → 勾行出货；货不够一柜、或者货急等不了凑柜和船期的勾“走货代直发”（v1.32 前叫“走散货”）。
 * 页签“直发单”物流能进，只为点【确认到仓】；“已关闭”页签超管为【撤销关闭】。
 */
defineOptions({ name: 'JscPurchaseShipmentPlan' })

const message = useMessage()

/** 默认看“货好待出”（已填货好日期且待出数 > 0 的行），按货好日期从早到晚 */
const tab = ref<JscShipPlanTab>('ready')
const isBulkTab = computed(() => tab.value === 'bulk')
/** 能出货的页签：未关闭、还有待出数的行（货好待出 / 待填货好 / 已出货） */
const canShipTab = computed(() => ['ready', 'noReady', 'shipped'].includes(tab.value))
/** 【填货好日期】能改的条件：行未关闭、采购单不是草稿（后端同样校验）；权限复用 jsc:purchase-order:update */
const canEditReadyDate = (row: JscShipPlanItemVO) =>
  hasPermission(['jsc:purchase-order:update']) && row.rowStatus !== 'CLOSED' && row.poStatus !== 'DRAFT'

const loading = ref(false)
const list = ref<JscShipPlanItemVO[]>([])
const total = ref(0)
/** 数字卡 */
const readyCount = ref(0)
/** 勾选的行（【出货】用） */
const selectedRows = ref<JscShipPlanItemVO[]>([])

const queryParams = reactive({
  pageNo: 1,
  pageSize: JSC_PAGE_SIZE,
  no: undefined as string | undefined,
  supplierId: undefined as number | undefined,
  projectId: undefined as number | undefined,
  productId: undefined as number | undefined,
  countryCode: undefined as string | undefined,
  readyDate: undefined as string[] | undefined
})
const queryFormRef = ref()

// 直发单页签自己的列表和筛选
const bulkList = ref<JscBulkOrderVO[]>([])
const bulkTotal = ref(0)
/** 正在确认到仓的那张 */
const arrivingId = ref<number>()
const bulkQueryParams = reactive({
  pageNo: 1,
  pageSize: JSC_PAGE_SIZE,
  status: undefined as string | undefined,
  forwarderId: undefined as number | undefined
})
const bulkQueryFormRef = ref()

const toPageParams = () => {
  const { readyDate, ...rest } = queryParams
  return {
    ...rest,
    tab: tab.value,
    readyDateBegin: readyDate?.[0],
    readyDateEnd: readyDate?.[1]
  }
}

const getList = async () => {
  if (isBulkTab.value) return
  loading.value = true
  selectedRows.value = []
  try {
    const data = await ShipPlanApi.getShipPlanPage(toPageParams())
    list.value = data.list
    total.value = data.total
  } finally {
    loading.value = false
  }
}

const getBulkList = async () => {
  if (!isBulkTab.value) return
  loading.value = true
  try {
    const data = await BulkOrderApi.getBulkOrderPage(bulkQueryParams)
    bulkList.value = data.list
    bulkTotal.value = data.total
  } finally {
    loading.value = false
  }
}

const getCount = async () => {
  const data = await ShipPlanApi.getShipPlanCount()
  readyCount.value = data.readyCount || 0
}

/** 列表 + 数字卡一起刷新 */
const refresh = () => {
  getCount()
  isBulkTab.value ? getBulkList() : getList()
}

const switchTab = (name: JscShipPlanTab) => {
  tab.value = name
  onTabChange()
}
const onTabChange = () => {
  queryParams.pageNo = 1
  bulkQueryParams.pageNo = 1
  refresh()
}

const handleQuery = () => {
  queryParams.pageNo = 1
  bulkQueryParams.pageNo = 1
  refresh()
}
const resetQuery = () => {
  if (isBulkTab.value) {
    bulkQueryFormRef.value.resetFields()
  } else {
    queryFormRef.value.resetFields()
  }
  handleQuery()
}

// ======================== 行页签 ========================
/** 待出数 > 0 但货好日期空 → 整行淡黄（提醒去填） */
const rowClassName = ({ row }: { row: JscShipPlanItemVO }) =>
  !row.closed && !row.readyDate && row.waitQty > 0 ? 'jsc-row-warn' : ''

const settleMethodText = (method?: string | null) =>
  method === JscSettleMethodEnum.BUYOUT ? '买单' : method === JscSettleMethodEnum.NORMAL ? '正报' : '-'

const onSelectionChange = (rows: JscShipPlanItemVO[]) => {
  selectedRows.value = rows
}
/** 只有未关闭、待出数 > 0 的行能勾 */
const canSelect = (row: JscShipPlanItemVO) => !row.closed && row.waitQty > 0

/** 行内填货好日期 → 行进入“货好待出”（权限复用 jsc:purchase-order:update） */
const onReadyDateChange = async (row: JscShipPlanItemVO) => {
  if (!row.readyDate) return
  await ShipPlanApi.updateShipPlanReadyDate({ itemId: row.id, readyDate: row.readyDate })
  message.success('货好日期已保存')
  refresh()
}

const shipDialogRef = ref<InstanceType<typeof ShipDialog>>()
/** 【出货】：勾选了货好日期已填的行 → 弹窗（没填货好的行不让勾，后端也会拦） */
const handleShip = () => {
  shipDialogRef.value?.open(selectedRows.value)
}

/** v1.34：未关闭且还有未装柜/直发余量的行才允许关闭 */
const canCloseRow = (row: JscShipPlanItemVO) =>
  !row.closed && (row.loadedQty || 0) + (row.bulkQty || 0) < (row.qty || 0)

/** 【关闭】：先调 close-pre-check 拿确认框文案 → 弹窗输入关闭原因（选填，v1.34）→ 关闭 */
const handleClose = async (row: JscShipPlanItemVO) => {
  const check = await ShipPlanApi.getClosePreCheck(row.id)
  if (!check.ok) {
    message.warning(check.message)
    return
  }
  try {
    const result = await ElMessageBox.prompt(check.message, '关闭这一行', {
      confirmButtonText: '确定关闭',
      cancelButtonText: '取消',
      type: 'warning',
      inputType: 'textarea',
      inputPlaceholder: '选填：可填写关闭原因（如供应商不补了、尾数取消等，最多 255 字）',
      inputValidator: (value) => (!value || value.trim().length <= 255 ? true : '关闭原因最长 255 字')
    })
    const reason = (result.value ?? '').trim() || undefined
    await ShipPlanApi.closeShipPlanRow({ itemId: row.id, reason })
    message.success('已关闭')
    refresh()
  } catch {}
}

/** 【撤销关闭】：填原因（必填）+ 二次确认 → 已关闭标记清除，原因记进日志 */
const handleReopen = async (row: JscShipPlanItemVO) => {
  let reason: string
  try {
    const result = await ElMessageBox.prompt('撤销后这一行按实时数量重算状态；关闭时清掉的已出数不恢复。', '撤销关闭', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      inputType: 'textarea',
      inputPlaceholder: '请填撤销关闭的原因',
      inputValidator: (value) => (value.trim() ? true : '请填撤销关闭的原因')
    })
    reason = result.value.trim()
  } catch {
    return
  }
  try {
    await message.confirm('确定撤销关闭这一行？')
    await ShipPlanApi.reopenShipPlanRow({ itemId: row.id, reason })
    message.success('已撤销关闭')
    refresh()
  } catch {}
}

// ======================== 直发单页签 ========================
const bulkFormRef = ref<InstanceType<typeof BulkOrderForm>>()

/** 【补录】：货代、金额、运输方式、预计到仓日、备注（整张表单语义） */
const handleBulkEdit = (row: JscBulkOrderVO) => {
  bulkFormRef.value?.open('update', { bulkOrder: row })
}

/** 【确认到仓】：在途 → 已到仓，不弹确认，记时间、操作人 */
const handleBulkArrival = async (row: JscBulkOrderVO) => {
  arrivingId.value = row.id
  try {
    await BulkOrderApi.confirmBulkOrderArrival(row.id)
    message.success('已确认到仓')
    getBulkList()
  } finally {
    arrivingId.value = undefined
  }
}

/** 【撤回】：填原因（必填）+ 二次确认 → 直发单作废，数量回到待出货 */
const handleBulkWithdraw = async (row: JscBulkOrderVO) => {
  let reason: string
  try {
    const result = await ElMessageBox.prompt(
      '撤回后这张直发单作废，已走直发数减去这笔数量，数量回到“待出货”。',
      '撤回直发单',
      {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        inputType: 'textarea',
        inputPlaceholder: '请填撤回原因',
        inputValidator: (value) => (value.trim() ? true : '请填撤回原因')
      }
    )
    reason = result.value.trim()
  } catch {
    return
  }
  try {
    await message.confirm('确定撤回这张直发单？')
    await BulkOrderApi.withdrawBulkOrder({ id: row.id, reason })
    message.success('已撤回')
    refresh()
  } catch {}
}

onMounted(() => {
  refresh()
})
</script>
