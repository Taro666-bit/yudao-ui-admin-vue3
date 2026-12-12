<template>
  <!-- ① 页签 + ② 筛选：采购单号、供应商、项目、店铺、目的国家、SKU、状态（本页无待办卡片） -->
  <ContentWrap>
    <el-tabs v-model="tab" class="-mb-15px" @tab-change="onTabChange">
      <el-tab-pane label="草稿" name="draft" />
      <el-tab-pane label="进行中" name="inProgress" />
      <el-tab-pane label="已完结" name="finished" />
      <el-tab-pane label="已关闭" name="closed" />
      <el-tab-pane label="全部" name="all" />
    </el-tabs>
    <el-form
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
      <el-form-item label="店铺" prop="shopId">
        <div class="!w-240px">
          <ArchiveSelect archive="shop" v-model="queryParams.shopId" />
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
      <el-form-item label="SKU" prop="productId">
        <div class="!w-240px">
          <ArchiveSelect archive="product" v-model="queryParams.productId" />
        </div>
      </el-form-item>
      <el-form-item label="状态" prop="status">
        <el-select v-model="queryParams.status" placeholder="请选择" clearable class="!w-240px">
          <el-option
            v-for="(item, key) in JSC_STATUS_MAP.purchaseOrder"
            :key="key"
            :label="item[1]"
            :value="key"
          />
        </el-select>
      </el-form-item>
      <el-form-item>
        <el-button @click="handleQuery"><Icon icon="ep:search" class="mr-5px" /> 搜索</el-button>
        <el-button @click="resetQuery"><Icon icon="ep:refresh" class="mr-5px" /> 重置</el-button>
        <!-- 导出当前筛选结果的全部 -->
        <el-button
          type="primary"
          plain
          :loading="exportLoading"
          @click="handleExport"
          v-hasPermi="['jsc:purchase-order:export']"
        >
          <Icon icon="ep:download" class="mr-5px" /> 导出
        </el-button>
        <el-button type="primary" plain @click="formRef?.open('create')" v-hasPermi="['jsc:purchase-order:create']">
          <Icon icon="ep:plus" class="mr-5px" /> 新建
        </el-button>
      </el-form-item>
    </el-form>
  </ContentWrap>

  <!-- ③ 列表：草稿单头供应商空着 → 整行标黄 -->
  <ContentWrap>
    <el-table v-loading="loading" :data="list" :row-class-name="rowClassName">
      <el-table-column label="采购单号" prop="no" width="170" />
      <el-table-column label="供应商" min-width="180" show-overflow-tooltip>
        <template #default="{ row }">
          <template v-if="row.supplierId">{{ row.supplierName || '-' }}</template>
          <!-- 补货转来的草稿，上一次采购的那家和默认供应商都没有 → 等采购在单头选 -->
          <el-tag v-else type="warning" :disable-transitions="true">待选供应商</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="项目" prop="projectName" min-width="120" show-overflow-tooltip />
      <el-table-column label="店铺" min-width="120" show-overflow-tooltip>
        <template #default="{ row }">{{ row.shopName || '-' }}</template>
      </el-table-column>
      <!-- 目的国家（v1.33；老单还带仓的，仓名跟在国家后面小字显示） -->
      <el-table-column label="目的国家" min-width="120">
        <template #default="{ row }">
          <dict-tag v-if="row.countryCode" :type="DICT_TYPE.JSC_COUNTRY" :value="row.countryCode" />
          <span v-else>-</span>
          <span v-if="row.warehouseName" class="ml-4px text-12px text-gray-400">{{ row.warehouseName }}</span>
        </template>
      </el-table-column>
      <el-table-column label="SKU 数" prop="skuCount" width="80" align="right" />
      <el-table-column label="采购数合计" width="100" align="right">
        <template #default="{ row }">{{ formatNumber(row.qtyTotal) }}</template>
      </el-table-column>
      <el-table-column label="已出数合计" width="100" align="right">
        <template #default="{ row }">{{ formatNumber(row.shippedQtyTotal) }}</template>
      </el-table-column>
      <el-table-column label="行进度（已出完/总行）" width="160" align="center">
        <template #default="{ row }">
          <span>{{ row.finishedItemCount ?? 0 }}/{{ row.itemCount ?? 0 }}</span>
          <span v-if="(row.closedItemCount ?? 0) > 0" class="ml-4px text-12px text-gray-400">
            （{{ row.closedItemCount }}关）
          </span>
        </template>
      </el-table-column>
      <el-table-column label="创建人" prop="creatorName" width="100" />
      <el-table-column label="创建时间" prop="createTime" width="160" :formatter="dateFormatter" />
      <el-table-column label="单头状态" width="90" align="center">
        <template #default="{ row }">
          <JscStatusTag domain="purchaseOrder" :value="row.status" />
        </template>
      </el-table-column>
      <el-table-column label="操作" width="210" align="center" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="formRef?.open('view', row.id)">查看</el-button>
          <!-- v1.34：已完结、已关闭均为终态，不可编辑 -->
          <el-button
            v-if="row.status === 'DRAFT' || row.status === 'IN_PROGRESS'"
            link
            type="primary"
            @click="formRef?.open('update', row.id)"
            v-hasPermi="['jsc:purchase-order:update']"
          >
            编辑
          </el-button>
          <!-- 草稿【提交】：补齐供应商、价格、需求时间后生效；两项校验由后端报错 -->
          <el-button
            v-if="row.status === 'DRAFT'"
            link
            type="primary"
            :loading="submittingId === row.id"
            @click="handleSubmit(row)"
            v-hasPermi="['jsc:purchase-order:submit']"
          >
            提交
          </el-button>
          <!-- v1.34：仅草稿，或进行中且无出货、无已关闭行才可删（从未装柜由后端最终兜底） -->
          <el-button
            v-if="row.status === 'DRAFT' || (row.status === 'IN_PROGRESS' && !row.shippedQtyTotal && !(row.closedItemCount ?? 0))"
            link
            type="danger"
            @click="handleDelete(row)"
            v-hasPermi="['jsc:purchase-order:delete']"
          >
            删除
          </el-button>
        </template>
      </el-table-column>
      <template #empty>
        <JscEmptyState :text="JSC_EMPTY_HINT.purchaseOrder">
          <el-button v-hasPermi="['jsc:purchase-order:create']" type="primary" @click="formRef?.open('create')">
            <Icon icon="ep:plus" class="mr-5px" />新建
          </el-button>
        </JscEmptyState>
      </template>
    </el-table>
    <Pagination
      :total="total"
      v-model:page="queryParams.pageNo"
      v-model:limit="queryParams.pageSize"
      @pagination="getList"
    />
  </ContentWrap>

  <!-- 新建 / 编辑 / 查看弹窗 -->
  <PurchaseOrderForm ref="formRef" @success="getList" />
</template>

<script setup lang="ts">
import { useRoute } from 'vue-router'
import download from '@/utils/download'
import { dateFormatter } from '@/utils/formatTime'
import { DICT_TYPE, getStrDictOptions } from '@/utils/dict'
import * as PurchaseOrderApi from '@/api/jsc/purchase/order'
import type { JscPurchaseOrderVO } from '@/api/jsc/purchase/order'
import { JSC_PAGE_SIZE } from '@/api/jsc/common/constants'
import PurchaseOrderForm from './PurchaseOrderForm.vue'
import ArchiveSelect from '@/views/jsc/components/ArchiveSelect.vue'
import JscStatusTag from '@/views/jsc/components/JscStatusTag.vue'
import JscEmptyState from '@/views/jsc/components/JscEmptyState.vue'
import { JSC_EMPTY_HINT } from '@/views/jsc/components/list'
import { JSC_STATUS_MAP } from '@/views/jsc/components/statusMap'
import { formatNumber } from '@/views/jsc/components/format'

type OrderTab = PurchaseOrderApi.JscPurchaseOrderTab | 'all'

/** 采购 > 采购单：手工新建保存即进行中；补货转来的草稿补齐后点【提交】才生效 */
defineOptions({ name: 'JscPurchaseOrder' })

const route = useRoute()
const message = useMessage()

/** 默认看“进行中”（还有没出完的行）；带 ?tab=draft 进来（补货申请转采购单后）就看草稿 */
const tab = ref<OrderTab>(route.query.tab === 'draft' ? 'draft' : 'inProgress')

const loading = ref(false)
const exportLoading = ref(false)
const list = ref<JscPurchaseOrderVO[]>([])
const total = ref(0)
/** 正在提交的那一行（按钮转圈） */
const submittingId = ref<number>()
const queryParams = reactive({
  pageNo: 1,
  pageSize: JSC_PAGE_SIZE,
  no: undefined as string | undefined,
  supplierId: undefined as number | undefined,
  projectId: undefined as number | undefined,
  shopId: undefined as number | undefined,
  countryCode: undefined as string | undefined,
  productId: undefined as number | undefined,
  status: undefined as string | undefined
})
const queryFormRef = ref()

/** 分页 / 导出共用的筛选参数（tab 不传 = 全部） */
const toPageParams = () => ({
  ...queryParams,
  tab: tab.value === 'all' ? undefined : tab.value
})

const getList = async () => {
  loading.value = true
  try {
    const data = await PurchaseOrderApi.getPurchaseOrderPage(toPageParams())
    list.value = data.list
    total.value = data.total
  } finally {
    loading.value = false
  }
}

/** 导出当前筛选结果（不带分页参数） */
const handleExport = async () => {
  try {
    await message.exportConfirm()
    exportLoading.value = true
    const { pageNo, pageSize, ...params } = toPageParams()
    const res = await PurchaseOrderApi.exportPurchaseOrder(params)
    download.excel(res, '采购单.xlsx')
  } finally {
    exportLoading.value = false
  }
}

const onTabChange = () => {
  queryParams.pageNo = 1
  getList()
}

const handleQuery = () => {
  queryParams.pageNo = 1
  getList()
}
const resetQuery = () => {
  queryFormRef.value.resetFields()
  handleQuery()
}

/** 草稿单头供应商空着 → 整行标黄（原因写在供应商一栏） */
const rowClassName = ({ row }: { row: JscPurchaseOrderVO }) =>
  row.status === 'DRAFT' && !row.supplierId ? 'jsc-row-warn' : ''

const formRef = ref<InstanceType<typeof PurchaseOrderForm>>()

/** 草稿【提交】：单头有供应商 + 每行商品有 HS 编码 + 价格、需求时间已补齐，缺了后端报错弹出 */
const handleSubmit = async (row: JscPurchaseOrderVO) => {
  submittingId.value = row.id
  try {
    await PurchaseOrderApi.submitPurchaseOrder(row.id!)
    message.success('已提交')
    getList()
  } finally {
    submittingId.value = undefined
  }
}

/** 【删除】→ 二次确认 → 删除（不满足条件由后端拦并提示） */
const handleDelete = async (row: JscPurchaseOrderVO) => {
  try {
    await message.delConfirm('确定删除？')
    await PurchaseOrderApi.deletePurchaseOrder(row.id!)
    message.success('删除成功')
    getList()
  } catch {}
}

onMounted(() => {
  getList()
})
</script>
