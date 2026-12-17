<template>
  <!-- ① 数字卡：报关字段没补齐 N 个（有待办才显示；点击即筛选；只数缺 HS 编码 / 是否商检的） -->
  <ContentWrap v-if="missingCount > 0">
    <JscNumberCard
      label="报关字段没补齐"
      :value="missingCount"
      tone="warning"
      :active="!!queryParams.customsFieldMissing"
      tip="只数缺 HS 编码 / 是否商检的商品；点一下只看这些"
      @click="toggleMissingFilter"
    />
  </ContentWrap>

  <!-- ③ 筛选区：SKU/品名、分类、供应商、是否商检、报关字段是否齐全、资料完整度 -->
  <ContentWrap>
    <el-form
      class="-mb-15px"
      :model="queryParams"
      ref="queryFormRef"
      :inline="true"
      label-width="auto"
    >
      <el-form-item label="SKU / 品名" prop="keyword">
        <el-input
          v-model="queryParams.keyword"
          placeholder="请输入 SKU 或品名"
          clearable
          @keyup.enter="handleQuery"
          class="!w-240px"
        />
      </el-form-item>
      <el-form-item v-if="canQueryCategory" label="分类" prop="categoryId">
        <div class="!w-240px">
          <ArchiveSelect archive="category" v-model="queryParams.categoryId" />
        </div>
      </el-form-item>
      <el-form-item label="供应商" prop="supplierId">
        <div class="!w-240px">
          <ArchiveSelect archive="supplier" v-model="queryParams.supplierId" />
        </div>
      </el-form-item>
      <el-form-item label="是否商检" prop="inspectionState">
        <el-select v-model="queryParams.inspectionState" placeholder="请选择" clearable class="!w-240px">
          <el-option v-for="opt in inspectionOptions" :key="opt.value" :label="opt.label" :value="opt.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="报关字段是否齐全" prop="customsFieldComplete">
        <el-select
          v-model="queryParams.customsFieldComplete"
          placeholder="请选择"
          clearable
          class="!w-240px"
          @change="onCompleteChange"
        >
          <el-option label="齐全" :value="true" />
          <el-option label="不齐全" :value="false" />
        </el-select>
      </el-form-item>
      <!-- 资料完整度筛选（2026-12-03 v1.1）：缺项的商品下采购单会被拦 -->
      <el-form-item label="资料完整度" prop="dataComplete">
        <el-select v-model="queryParams.dataComplete" placeholder="请选择" clearable class="!w-240px">
          <el-option label="完整" :value="true" />
          <el-option label="缺项" :value="false" />
        </el-select>
      </el-form-item>
      <!-- 状态筛选：1 启用 / 0 停用 / 2 预录（v1.27：采购转为商品后主管确认前的状态） -->
      <el-form-item label="状态" prop="status">
        <el-select v-model="queryParams.status" placeholder="请选择" clearable class="!w-240px">
          <el-option label="启用" :value="1" />
          <el-option label="停用" :value="0" />
          <el-option label="预录" :value="2" />
        </el-select>
      </el-form-item>
      <el-form-item>
        <el-button @click="handleQuery"><Icon icon="ep:search" class="mr-5px" /> 搜索</el-button>
        <el-button @click="resetQuery"><Icon icon="ep:refresh" class="mr-5px" /> 重置</el-button>
        <el-button type="primary" plain @click="openForm()" v-hasPermi="['jsc:product:create']">
          <Icon icon="ep:plus" class="mr-5px" /> 新建商品
        </el-button>
        <el-button type="primary" plain @click="productImportRef?.open()" v-hasPermi="['jsc:product:import']">
          <Icon icon="ep:upload" class="mr-5px" /> 导入
        </el-button>
        <el-button type="primary" plain :loading="exportLoading" @click="handleExport" v-hasPermi="['jsc:product:export']">
          <Icon icon="ep:download" class="mr-5px" /> 导出
        </el-button>
      </el-form-item>
    </el-form>
  </ContentWrap>

  <!-- ④ 表格：默认全部商品，按更新时间倒序 -->
  <ContentWrap>
    <el-table
      v-loading="loading"
      :data="list"
      :row-class-name="({ row }) => (row.status === 0 ? 'row-disabled' : '')"
    >
      <el-table-column label="SKU 编码" prop="sku" min-width="140" />
      <el-table-column label="品名" min-width="180" show-overflow-tooltip>
        <template #default="{ row }">
          <span>{{ row.name }}</span>
          <JscRowWarnTag :tip="row.warnTip" />
        </template>
      </el-table-column>
      <el-table-column label="分类" min-width="120" show-overflow-tooltip>
        <template #default="{ row }">{{ row.categoryName || '-' }}</template>
      </el-table-column>
      <el-table-column label="单件长 / 宽 / 高（厘米）" min-width="170">
        <template #default="{ row }">{{ row.length }} × {{ row.width }} × {{ row.height }}</template>
      </el-table-column>
      <el-table-column label="单件体积(m³)" width="130" align="center">
        <template #default="{ row }">{{ formatNumber(row.unitVolume, 6) }}</template>
      </el-table-column>
      <el-table-column label="外箱长 / 宽 / 高（厘米）" min-width="170">
        <!-- 2026-12-03 v1.1：没填外箱尺寸装柜体积是估算的 → 标黄提示去补；填了“无外包装”的不提示 -->
        <template #default="{ row }">
          <el-tooltip v-if="row.boxSizeComplete === false" content="没填外箱尺寸，装柜体积按单件尺寸估算；点【编辑】补外箱尺寸" placement="top">
            <span class="text-orange-500">未填（装柜体积是估算的）</span>
          </el-tooltip>
          <span v-else-if="row.boxSizeComplete">{{ row.boxLength }} × {{ row.boxWidth }} × {{ row.boxHeight }}</span>
          <span v-else>-</span>
        </template>
      </el-table-column>
      <el-table-column label="净重 / 毛重（千克）" width="170" align="center">
        <template #default="{ row }">
          {{ formatNumber(row.netWeight, 4) || '-' }} / {{ formatNumber(row.grossWeight, 4) || '-' }}
        </template>
      </el-table-column>
      <el-table-column label="每箱装数" prop="packQty" width="100" align="center" />
      <el-table-column label="供应商" min-width="180" show-overflow-tooltip>
        <template #default="{ row }">
          <template v-if="row.supplierId">
            {{ row.supplierName || '-' }}
          </template>
          <!-- 没有默认供应商：只提示，不拦、不标黄、不算进数字卡（第 8、9 批） -->
          <span v-else class="text-12px text-gray-400">该商品还没有默认供应商</span>
        </template>
      </el-table-column>
      <el-table-column label="是否商检" width="100" align="center">
        <template #default="{ row }">
          <JscStatusTag domain="needInspection" :value="row.needInspection ?? null" />
        </template>
      </el-table-column>
      <el-table-column label="报关字段（已填/共几项）" width="170" align="center">
        <template #default="{ row }">
          <JscStatusTag
            v-if="row.customsFieldTotal"
            domain="customsField"
            :value="!!row.customsFieldComplete"
            :text="`${row.customsFieldFilled}/${row.customsFieldTotal}`"
          />
          <span v-else>-</span>
        </template>
      </el-table-column>
      <!-- 资料完整度（2026-12-03 v1.1）：下采购单前必填的 6 项缺了会被拦；缺的项悬停显示 -->
      <el-table-column label="资料完整度" width="120" align="center">
        <template #default="{ row }">
          <el-tooltip
            v-if="row.dataComplete === false"
            placement="top"
            :content="`缺：${(row.dataMissingItems || []).join('、')}（下采购单会被拦）`"
          >
            <JscStatusTag domain="dataComplete" :value="false" :text="`缺 ${row.dataMissingItems?.length || 0} 项`" />
          </el-tooltip>
          <JscStatusTag v-else-if="row.dataComplete === true" domain="dataComplete" :value="true" />
          <span v-else>-</span>
        </template>
      </el-table-column>
      <el-table-column label="状态" width="80" align="center">
        <template #default="{ row }">
          <el-tag v-if="row.status === 0" type="info" :disable-transitions="true">停用</el-tag>
          <!-- v1.27 预录：采购转为商品后等采购主管确认，确认前不能下采购单 -->
          <el-tooltip
            v-else-if="row.status === 2"
            content="采购转为商品的预录商品，等采购主管确认后成为正式商品；确认前不能下采购单"
            placement="top"
          >
            <el-tag type="warning" :disable-transitions="true">预录</el-tag>
          </el-tooltip>
          <el-tag v-else type="success" :disable-transitions="true">启用</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="290" align="center" fixed="right">
        <template #default="{ row }">
          <!-- 【启用 / 停用】：停用的不能再下采购单，历史单据不受影响；放在编辑前面。
               v1.27 预录商品不给手动启停（由选品【确认】/【退回】决定状态） -->
          <template v-if="row.status !== 2">
            <el-button
              v-if="row.status === 0"
              link
              type="primary"
              @click="handleToggleStatus(row)"
              v-hasPermi="['jsc:product:disable']"
            >
              启用
            </el-button>
            <el-button
              v-else
              link
              type="danger"
              @click="handleToggleStatus(row)"
              v-hasPermi="['jsc:product:disable']"
            >
              停用
            </el-button>
          </template>
          <!-- 【新品上架】（v1.37）：运营看中库里这个商品、自己项目想卖 → 发起一条「新品上架」类型的补货申请，
               走补货审批链；只有启用的商品能申请（预录 / 停用的不行）。权限复用 jsc:replenish:submit，不新增 -->
          <el-button
            v-if="row.status === 1"
            link
            type="primary"
            @click="openNewProject(row)"
            v-hasPermi="['jsc:replenish:submit']"
          >
            新品上架
          </el-button>
          <!-- 改全部字段（jsc:product:update）或只改报关字段（jsc:product:update-customs-field）的人都能进 -->
          <el-button
            link
            type="primary"
            @click="openForm(row.id)"
            v-hasPermi="['jsc:product:update', 'jsc:product:update-customs-field']"
          >
            编辑
          </el-button>
          <!-- 【查看选品记录】→ 页内弹窗（不跳路由、左侧菜单不动，2026-12-03 v1.1）；导入的老商品没有 -->
          <el-button
            v-if="row.selectionId"
            link
            type="primary"
            @click="openSelection(row.selectionId)"
            v-hasPermi="['jsc:selection:query']"
          >
            查看选品记录
          </el-button>
        </template>
      </el-table-column>
      <template #empty>
        <JscEmptyState :text="JSC_EMPTY_HINT.product">
          <el-button v-hasPermi="['jsc:product:create']" type="primary" @click="openForm()">
            <Icon icon="ep:plus" class="mr-5px" />新建商品
          </el-button>
          <el-button v-hasPermi="['jsc:product:import']" type="primary" plain @click="productImportRef?.open()">
            <Icon icon="ep:upload" class="mr-5px" />导入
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

  <!-- 编辑弹窗（按字段组权限决定能改哪些） -->
  <ProductForm ref="formRef" @success="getList" />
  <!-- 查看选品记录弹窗（只读；页内弹、不跳路由） -->
  <SelectionDetail ref="selectionDetailRef" />
  <!-- 新品上架申请弹窗（v1.37）：复用补货申请弹窗，商品预填、类型 = NEW_PROJECT -->
  <ReplenishForm ref="newProjectFormRef" />

  <!-- 导入商品（老商品，SKU 沿用原编码） -->
  <JscImportDialog
    ref="productImportRef"
    title="导入商品"
    templateName="商品导入模板.xlsx"
    :get-template="ProductApi.getProductImportTemplate"
    :importer="ProductApi.importProduct"
    @success="getList"
  />
</template>

<script setup lang="ts">
import { useRoute } from 'vue-router'
import download from '@/utils/download'
import * as ProductApi from '@/api/jsc/basedata/product'
import { JSC_PAGE_SIZE } from '@/api/jsc/common/constants'
import ProductForm from './ProductForm.vue'
import SelectionDetail from '../selection/SelectionDetail.vue'
import ReplenishForm from '../replenish/ReplenishForm.vue'
import ArchiveSelect from '@/views/jsc/components/ArchiveSelect.vue'
import JscStatusTag from '@/views/jsc/components/JscStatusTag.vue'
import JscRowWarnTag from '@/views/jsc/components/JscRowWarnTag.vue'
import JscEmptyState from '@/views/jsc/components/JscEmptyState.vue'
import JscNumberCard from '@/views/jsc/components/JscNumberCard.vue'
import JscImportDialog from '@/views/jsc/components/JscImportDialog.vue'
import { JSC_EMPTY_HINT } from '@/views/jsc/components/list'
import { formatNumber } from '@/views/jsc/components/format'
import { hasPermission } from '@/directives/permission/hasPermi'

/** 商品：正式商品档案（全公司大池子）。列表 + 新建 + 编辑 + 两个导入弹窗；选品审批通过也会自动入池
 *  v1.27：采购【转为商品】先建「预录」商品（status=2），等采购主管确认后启用；预录行不给手动启停 */
defineOptions({ name: 'JscProduct' })

const message = useMessage()
const route = useRoute()
// 没有分类查询权限的角色（采购、采购助理）不给这个筛选，免得下拉取不到数还报没权限
const canQueryCategory = hasPermission(['jsc:category:query'])

// 是否商检筛选项：待确认 = HS 编码为空时 needInspection 为 null
const inspectionOptions = [
  { label: '是', value: 'yes' },
  { label: '否', value: 'no' },
  { label: '待确认', value: 'pending' }
]

const loading = ref(false)
const exportLoading = ref(false)
const list = ref<ProductApi.JscProductVO[]>([])
const total = ref(0)
/** 数字卡：报关字段没补齐 N 个（另查一次 total） */
const missingCount = ref(0)
const queryParams = reactive({
  pageNo: 1,
  pageSize: JSC_PAGE_SIZE,
  keyword: undefined as string | undefined,
  categoryId: undefined as number | undefined,
  supplierId: undefined as number | undefined,
  inspectionState: undefined as string | undefined,
  customsFieldComplete: undefined as boolean | undefined,
  customsFieldMissing: undefined as boolean | undefined,
  dataComplete: undefined as boolean | undefined,
  status: undefined as number | undefined
})
const queryFormRef = ref()

/** 把筛选表单里的值换成分页接口的参数（是否商检拆成两个布尔参数） */
const toPageParams = () => {
  const { inspectionState, ...rest } = queryParams
  return {
    ...rest,
    needInspection: inspectionState === 'yes' ? true : inspectionState === 'no' ? false : undefined,
    inspectionPending: inspectionState === 'pending' ? true : undefined
  }
}

const getList = async () => {
  loading.value = true
  try {
    const data = await ProductApi.getProductPage(toPageParams())
    list.value = data.list
    total.value = data.total
  } finally {
    loading.value = false
  }
}

/** 数字卡的数：只数缺 HS 编码 / 是否商检的（由后端按 customsFieldMissing 判定） */
const getMissingCount = async () => {
  const data = await ProductApi.getProductPage({ pageNo: 1, pageSize: 1, customsFieldMissing: true })
  missingCount.value = data.total
}

/** 点数字卡 = 按“报关字段没补齐”筛选；再点一次取消 */
const toggleMissingFilter = () => {
  queryParams.customsFieldMissing = queryParams.customsFieldMissing ? undefined : true
  handleQuery()
}

/** 数字卡和“报关字段是否齐全”是两套口径（前者只数缺 HS / 是否商检），改后者时把数字卡的筛选去掉 */
const onCompleteChange = () => {
  queryParams.customsFieldMissing = undefined
  handleQuery()
}

const handleQuery = () => {
  queryParams.pageNo = 1
  getList()
}
const resetQuery = () => {
  queryFormRef.value.resetFields()
  queryParams.customsFieldMissing = undefined
  handleQuery()
}

const formRef = ref()
const selectionDetailRef = ref<InstanceType<typeof SelectionDetail>>()
const productImportRef = ref<InstanceType<typeof JscImportDialog>>()
const openForm = (id?: number) => {
  formRef.value.open(id)
}

/** 【查看选品记录】→ 页内弹窗（只读），不跳路由、左侧菜单不动 */
const newProjectFormRef = ref<InstanceType<typeof ReplenishForm>>()
/** 【新品上架】（v1.37）：商品预填进弹窗第一行，类型锁 NEW_PROJECT */
const openNewProject = (row: ProductApi.JscProductVO) => {
  if (row.id == null) return
  newProjectFormRef.value?.open({ productId: row.id, productName: row.name })
}

const openSelection = (selectionId: number) => {
  selectionDetailRef.value?.open(selectionId, 'view')
}

/** 【启用 / 停用】：停用后不能再下采购单，历史单据不受影响 */
const handleToggleStatus = async (row: ProductApi.JscProductVO) => {
  const disabling = row.status !== 0
  if (disabling) {
    await message.confirm('确定停用该商品？停用后不能再下采购单，历史单据不受影响')
    await ProductApi.disableProduct(row.id!)
  } else {
    await message.confirm('确定启用该商品？')
    await ProductApi.enableProduct(row.id!)
  }
  message.success(disabling ? '停用成功' : '启用成功')
  getList()
}

/** 导出当前筛选结果 */
const handleExport = async () => {
  try {
    await message.exportConfirm()
    exportLoading.value = true
    const res = await ProductApi.exportProduct(toPageParams())
    download.excel(res, '商品档案.xlsx')
  } finally {
    exportLoading.value = false
  }
}

onMounted(async () => {
  await getList()
  // 带 ?id=<商品id> 进来（商品分类页右侧点商品）：直接打开这条的编辑弹窗
  const id = Number(route.query.id)
  if (id) {
    openForm(id)
  }
  getMissingCount()
})
</script>

<style lang="scss" scoped>
/* 停用的商品整行置灰（el-table 的 row-class-name 加在 tr 上，scoped 下要 :deep 穿透到单元格） */
:deep(.el-table .row-disabled > td.el-table__cell) {
  color: var(--el-text-color-placeholder);
}
</style>
