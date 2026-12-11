<template>
  <!-- ① 页签 + ② 筛选：项目、店铺、SKU/品名、目的国家、航程状态（只读页，无数字卡、无操作按钮） -->
  <ContentWrap>
    <el-tabs v-model="tab" class="-mb-15px" @tab-change="onTabChange">
      <el-tab-pane label="全部" name="all" />
      <el-tab-pane label="待出货" name="waitShip" />
      <el-tab-pane label="待装柜" name="waitLoad" />
      <el-tab-pane label="未出运" name="NOT_DEPARTED" />
      <el-tab-pane label="在途" name="IN_TRANSIT" />
      <el-tab-pane label="已到港" name="ARRIVED" />
      <el-tab-pane label="已完成" name="COMPLETED" />
      <!-- 已关闭页签保留、默认不选中，运营点进去才看 -->
      <el-tab-pane label="已关闭" name="closed" />
    </el-tabs>
    <el-form
      class="-mb-15px"
      :model="queryParams"
      ref="queryFormRef"
      :inline="true"
      label-width="90px"
    >
      <el-form-item label="项目" prop="projectId">
        <!-- 运营主管默认全部；运营员工只能在自己被分配的项目里选（数据范围由后端按项目过滤） -->
        <div class="!w-240px">
          <ArchiveSelect archive="project" v-model="queryParams.projectId" />
        </div>
      </el-form-item>
      <el-form-item label="店铺" prop="shopId">
        <div class="!w-240px">
          <ArchiveSelect archive="shop" v-model="queryParams.shopId" />
        </div>
      </el-form-item>
      <el-form-item label="SKU/品名" prop="keyword">
        <el-input
          v-model="queryParams.keyword"
          placeholder="请输入 SKU 或品名"
          clearable
          @keyup.enter="handleQuery"
          class="!w-240px"
        />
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
      <el-form-item label="航程状态" prop="vesselStatus">
        <el-select v-model="queryParams.vesselStatus" placeholder="请选择" clearable class="!w-240px">
          <el-option
            v-for="(item, key) in JSC_STATUS_MAP.vessel"
            :key="key"
            :label="item[1]"
            :value="key"
          />
        </el-select>
      </el-form-item>
      <el-form-item>
        <el-button @click="handleQuery"><Icon icon="ep:search" class="mr-5px" /> 搜索</el-button>
        <el-button @click="resetQuery"><Icon icon="ep:refresh" class="mr-5px" /> 重置</el-button>
      </el-form-item>
    </el-form>
  </ContentWrap>

  <!-- ③ 列表：一个采购单行一行；无价格、无供应商列 -->
  <ContentWrap>
    <el-table v-loading="loading" :data="list">
      <el-table-column label="SKU" prop="productSku" width="130" show-overflow-tooltip />
      <el-table-column label="品名" prop="productName" min-width="140" show-overflow-tooltip />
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
      <el-table-column label="采购数" width="80" align="right">
        <template #default="{ row }"><JscQtyChain :row="row" field="qty" /></template>
      </el-table-column>
      <el-table-column label="已出数" width="80" align="right">
        <template #default="{ row }"><JscQtyChain :row="row" field="shippedQty" /></template>
      </el-table-column>
      <el-table-column label="待出数" width="90" align="right">
        <!-- 已关闭的行：不显示数字、显示“已关闭”，悬停“关闭时未出 X 件” -->
        <template #default="{ row }"><JscQtyChain :row="row" field="waitQty" /></template>
      </el-table-column>
      <el-table-column label="待装柜数" width="90" align="right">
        <template #default="{ row }"><JscQtyChain :row="row" field="waitLoadQty" /></template>
      </el-table-column>
      <el-table-column label="柜号" min-width="140" show-overflow-tooltip>
        <!-- 首个柜号 + 数量（本步后端留桩：null / 0） -->
        <template #default="{ row }">
          <span v-if="row.containerNo">{{ row.containerNo }}<template v-if="(row.containerCount || 0) > 1"> 等 {{ row.containerCount }} 个</template></span>
          <span v-else>-</span>
        </template>
      </el-table-column>
      <el-table-column label="船讯（航次）" min-width="120" show-overflow-tooltip>
        <template #default="{ row }">
          <span v-if="row.vessels?.length">{{ row.vessels.map((v) => v.voyage || '-').join('、') }}</span>
          <span v-else>-</span>
        </template>
      </el-table-column>
      <el-table-column label="航程状态" width="100" align="center">
        <template #default="{ row }">
          <!-- 一个行可能在不同船讯上；本步 vessels 恒空 -->
          <template v-if="row.vessels?.length">
            <JscStatusTag
              v-for="v in row.vessels"
              :key="v.vesselId"
              domain="vessel"
              :value="v.vesselStatus"
              class="mr-4px"
            />
          </template>
          <span v-else>-</span>
        </template>
      </el-table-column>
      <el-table-column label="阶段" width="100" align="center">
        <template #default="{ row }">
          <JscStatusTag domain="cargoStage" :value="row.stage" />
        </template>
      </el-table-column>
      <template #empty>
        <JscEmptyState :text="JSC_EMPTY_HINT.cargoProgress" />
      </template>
    </el-table>
    <Pagination
      :total="total"
      v-model:page="queryParams.pageNo"
      v-model:limit="queryParams.pageSize"
      @pagination="getList"
    />
  </ContentWrap>
</template>

<script setup lang="ts">
import * as CargoProgressApi from '@/api/jsc/operation/cargo-progress'
import type { JscCargoProgressTab, JscCargoProgressVO } from '@/api/jsc/operation/cargo-progress'
import { JSC_PAGE_SIZE } from '@/api/jsc/common/constants'
import { DICT_TYPE, getStrDictOptions } from '@/utils/dict'
import ArchiveSelect from '@/views/jsc/components/ArchiveSelect.vue'
import JscStatusTag from '@/views/jsc/components/JscStatusTag.vue'
import JscQtyChain from '@/views/jsc/components/JscQtyChain.vue'
import JscEmptyState from '@/views/jsc/components/JscEmptyState.vue'
import { JSC_EMPTY_HINT } from '@/views/jsc/components/list'
import { JSC_STATUS_MAP } from '@/views/jsc/components/statusMap'

/**
 * 运营 > 货进度（只读）：按项目看 SKU 的货到哪了，不带价格和供应商。
 * 三条菜单路径（运营 / 采购 / 物流下的“货进度”）共用这一个组件。
 */
defineOptions({ name: 'JscOperationCargoProgress' })

/** 默认“全部” = 本项目全部未关闭的行，按阶段从早到晚（待出货在前） */
const tab = ref<JscCargoProgressTab>('all')

const loading = ref(false)
const list = ref<JscCargoProgressVO[]>([])
const total = ref(0)
const queryParams = reactive({
  pageNo: 1,
  pageSize: JSC_PAGE_SIZE,
  projectId: undefined as number | undefined,
  shopId: undefined as number | undefined,
  keyword: undefined as string | undefined,
  countryCode: undefined as string | undefined,
  vesselStatus: undefined as string | undefined
})
const queryFormRef = ref()

const getList = async () => {
  loading.value = true
  try {
    const data = await CargoProgressApi.getCargoProgressPage({ ...queryParams, tab: tab.value })
    list.value = data.list
    total.value = data.total
  } finally {
    loading.value = false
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

onMounted(() => {
  getList()
})
</script>
