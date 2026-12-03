<template>
  <!-- 搜索栏：名称、所在地区、能否开发票、状态 -->
  <ContentWrap>
    <el-form
      class="-mb-15px"
      :model="queryParams"
      ref="queryFormRef"
      :inline="true"
      label-width="90px"
    >
      <el-form-item label="名称" prop="name">
        <el-input
          v-model="queryParams.name"
          placeholder="请输入供应商名称"
          clearable
          @keyup.enter="handleQuery"
          class="!w-240px"
        />
      </el-form-item>
      <el-form-item label="所在地区" prop="cityPath">
        <el-cascader
          v-model="queryParams.cityPath"
          :options="cityTree"
          :props="JSC_AREA_CASCADER_PROPS"
          filterable
          clearable
          placeholder="请选择省 / 市"
          class="!w-240px"
        />
      </el-form-item>
      <el-form-item label="能否开发票" prop="invoiceEnabled">
        <el-select v-model="queryParams.invoiceEnabled" placeholder="请选择" clearable class="!w-240px">
          <el-option label="能" :value="true" />
          <el-option label="不能" :value="false" />
        </el-select>
      </el-form-item>
      <el-form-item label="状态" prop="status">
        <el-select v-model="queryParams.status" placeholder="请选择状态" clearable class="!w-240px">
          <el-option
            v-for="dict in getIntDictOptions(DICT_TYPE.COMMON_STATUS)"
            :key="dict.value"
            :label="dict.label"
            :value="dict.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item>
        <el-button @click="handleQuery"><Icon icon="ep:search" class="mr-5px" /> 搜索</el-button>
        <el-button @click="resetQuery"><Icon icon="ep:refresh" class="mr-5px" /> 重置</el-button>
        <el-button type="primary" plain @click="openForm('create')" v-hasPermi="['jsc:supplier:create']">
          <Icon icon="ep:plus" class="mr-5px" /> 新建
        </el-button>
        <el-button type="primary" plain @click="importRef?.open()" v-hasPermi="['jsc:supplier:import']">
          <Icon icon="ep:upload" class="mr-5px" /> 导入
        </el-button>
        <el-button type="primary" plain :loading="exportLoading" @click="handleExport" v-hasPermi="['jsc:supplier:export']">
          <Icon icon="ep:download" class="mr-5px" /> 导出
        </el-button>
      </el-form-item>
    </el-form>
  </ContentWrap>

  <!-- 列表：默认全部，按名称；行展开看开票抬头 / 收款账户 -->
  <ContentWrap>
    <el-table v-loading="loading" :data="list" :row-class-name="warnRowClassName" @expand-change="onExpandChange">
      <el-table-column type="expand" width="50">
        <template #default="{ row }">
          <div v-if="detailMap[row.id]" class="px-40px py-12px">
            <div class="mb-6px font-bold">开票抬头</div>
            <el-table :data="detailMap[row.id].invoiceTitles" border size="small">
              <el-table-column label="抬头名称" prop="titleName" min-width="240" />
              <el-table-column label="纳税人识别号" prop="taxNo" min-width="200" />
              <el-table-column label="默认" width="70" align="center">
                <template #default="{ row: title }">{{ title.isDefault ? '是' : '' }}</template>
              </el-table-column>
            </el-table>
            <div class="mb-6px mt-12px font-bold">收款账户</div>
            <el-table :data="detailMap[row.id].payeeAccounts" border size="small">
              <el-table-column label="对公 / 对私" width="110" align="center">
                <template #default="{ row: account }">{{ payMethodLabel(account.payMethod) }}</template>
              </el-table-column>
              <el-table-column label="收款抬头" prop="payeeTitle" min-width="200" />
              <el-table-column label="账号" prop="accountNo" min-width="160" />
              <el-table-column label="开户行" prop="bankName" min-width="160" />
              <el-table-column label="默认" width="70" align="center">
                <template #default="{ row: account }">{{ account.isDefault ? '是' : '' }}</template>
              </el-table-column>
            </el-table>
          </div>
        </template>
      </el-table-column>
      <el-table-column label="供应商名称" min-width="200" show-overflow-tooltip>
        <template #default="{ row }">
          <span>{{ row.name }}</span>
          <JscRowWarnTag :tip="row.warnTip" />
        </template>
      </el-table-column>
      <el-table-column label="所在地区" min-width="150" show-overflow-tooltip>
        <template #default="{ row }">
          {{ [row.provinceName, row.cityName].filter(Boolean).join(' / ') || '-' }}
        </template>
      </el-table-column>
      <el-table-column label="退税风险" width="120" align="center">
        <template #default="{ row }">
          <el-tag v-if="row.taxRefundRisk" type="warning" :disable-transitions="true">
            <Icon icon="ep:warning" class="mr-2px" />退税风险地区
          </el-tag>
          <span v-else>-</span>
        </template>
      </el-table-column>
      <el-table-column label="能否开发票" width="110" align="center">
        <template #default="{ row }">{{ row.invoiceEnabled ? '能' : '不能' }}</template>
      </el-table-column>
      <el-table-column label="税点" width="90" align="center">
        <template #default="{ row }">{{ row.taxPercent != null ? `${row.taxPercent}%` : '-' }}</template>
      </el-table-column>
      <el-table-column label="账期" width="90" align="center">
        <template #default="{ row }">{{ row.paymentDays != null ? `${row.paymentDays} 天` : '-' }}</template>
      </el-table-column>
      <el-table-column label="定金余额" width="120" align="center">
        <template #default="{ row }">
          <el-tooltip content="按定金流水实时算；改要去「定金流水」" placement="top">
            <span>{{ formatAmount(row.depositBalance) }}</span>
          </el-tooltip>
        </template>
      </el-table-column>
      <el-table-column label="状态" width="90" align="center">
        <template #default="{ row }">
          <JscStatusTag domain="commonStatus" :value="row.status" />
        </template>
      </el-table-column>
      <el-table-column label="操作" width="280" align="center" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openForm('update', row.id)" v-hasPermi="['jsc:supplier:update']">
            编辑
          </el-button>
          <!-- 【启用】【停用】（第 14 批 #4）：停用后下拉里不再出现，历史单据上照常显示名字 -->
          <el-button
            link
            :type="isArchiveEnabled(row) ? 'warning' : 'primary'"
            @click="handleToggleStatus(row)"
            v-hasPermi="['jsc:supplier:update']"
          >
            {{ isArchiveEnabled(row) ? '停用' : '启用' }}
          </el-button>
          <!-- → 定金流水页并带上该供应商筛选（采购只读） -->
          <el-button
            v-if="hasDepositQuery"
            link
            type="primary"
            @click="goDeposit(row.id)"
          >
            查看定金流水
          </el-button>
          <el-button link type="danger" @click="handleDelete(row.id)" v-hasPermi="['jsc:supplier:delete']">
            删除
          </el-button>
        </template>
      </el-table-column>
      <template #empty>
        <JscEmptyState :text="JSC_EMPTY_HINT.supplier">
          <el-button v-hasPermi="['jsc:supplier:create']" type="primary" @click="openForm('create')">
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

  <!-- 新增 / 编辑弹窗 -->
  <SupplierForm ref="formRef" @success="getList" />

  <!-- 导入弹窗 -->
  <JscImportDialog
    ref="importRef"
    title="导入供应商"
    templateName="供应商导入模板.xlsx"
    :get-template="SupplierApi.getSupplierImportTemplate"
    :importer="SupplierApi.importSupplier"
    @success="getList"
  />
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router'
import download from '@/utils/download'
import { DICT_TYPE, getIntDictOptions } from '@/utils/dict'
import { hasPermission } from '@/directives/permission/hasPermi'
import * as SupplierApi from '@/api/jsc/basedata/supplier'
import { JscPayMethodEnum } from '@/api/jsc/common/enums'
import { JSC_PAGE_SIZE } from '@/api/jsc/common/constants'
import SupplierForm from './SupplierForm.vue'
import JscEmptyState from '@/views/jsc/components/JscEmptyState.vue'
import JscImportDialog from '@/views/jsc/components/JscImportDialog.vue'
import JscStatusTag from '@/views/jsc/components/JscStatusTag.vue'
import JscRowWarnTag from '@/views/jsc/components/JscRowWarnTag.vue'
import { isArchiveEnabled, toggleArchiveStatus } from '@/views/jsc/components/archiveStatus'
import { JSC_EMPTY_HINT, warnRowClassName } from '@/views/jsc/components/list'
import { formatAmount } from '@/views/jsc/components/format'
import { JSC_AREA_CASCADER_PROPS, getCityTree, type JscAreaNode } from '@/views/jsc/components/area'

/** 采购 > 供应商档案（采购、采购助理维护） */
defineOptions({ name: 'JscSupplier' })

const message = useMessage()
const router = useRouter()

const loading = ref(false)
const exportLoading = ref(false)
const list = ref<SupplierApi.JscSupplierVO[]>([])
const total = ref(0)
const cityTree = ref<JscAreaNode[]>([])
/** 行展开时按需取详情（开票抬头 / 收款账户） */
const detailMap = reactive<Record<number, SupplierApi.JscSupplierVO>>({})
const hasDepositQuery = hasPermission(['jsc:deposit:query'])
const queryParams = reactive({
  pageNo: 1,
  pageSize: JSC_PAGE_SIZE,
  name: undefined as string | undefined,
  cityPath: undefined as number[] | undefined,
  invoiceEnabled: undefined as boolean | undefined,
  status: undefined as number | undefined
})
const queryFormRef = ref()

const payMethodLabel = (method: string) =>
  method === JscPayMethodEnum.PUBLIC ? '对公' : method === JscPayMethodEnum.PRIVATE ? '对私' : method || '-'

const getList = async () => {
  loading.value = true
  try {
    // 所在地区：选到省就按省筛，选到市就按市筛
    const { cityPath, ...rest } = queryParams
    const data = await SupplierApi.getSupplierPage({
      ...rest,
      provinceId: cityPath?.[0],
      cityId: cityPath?.length === 2 ? cityPath[1] : undefined
    })
    list.value = data.list
    total.value = data.total
  } finally {
    loading.value = false
  }
}

const onExpandChange = async (row: SupplierApi.JscSupplierVO, expandedRows: SupplierApi.JscSupplierVO[]) => {
  if (!expandedRows.includes(row) || detailMap[row.id!]) return
  detailMap[row.id!] = await SupplierApi.getSupplier(row.id!)
}

const handleQuery = () => {
  queryParams.pageNo = 1
  getList()
}
const resetQuery = () => {
  queryFormRef.value.resetFields()
  handleQuery()
}

const formRef = ref()
const importRef = ref<InstanceType<typeof JscImportDialog>>()
const openForm = (type: string, id?: number) => {
  formRef.value.open(type, id)
}

const goDeposit = (supplierId: number) => {
  router.push({ path: '/jsc/finance/deposit', query: { supplierId: String(supplierId) } })
}

/** 导出当前筛选结果 */
const handleExport = async () => {
  try {
    await message.exportConfirm()
    exportLoading.value = true
    const { cityPath, ...rest } = queryParams
    const res = await SupplierApi.exportSupplier({
      ...rest,
      provinceId: cityPath?.[0],
      cityId: cityPath?.length === 2 ? cityPath[1] : undefined
    })
    download.excel(res, '供应商档案.xlsx')
  } finally {
    exportLoading.value = false
  }
}

/** 【启用】【停用】（第 14 批 #4）：停用后下拉里不再出现，历史单据上照常显示名字 */
const handleToggleStatus = async (row: SupplierApi.JscSupplierVO) => {
  const enable = !isArchiveEnabled(row)
  try {
    await message.confirm(
      enable
        ? `确定启用「${row.name}」？`
        : `确定停用「${row.name}」？停用后下拉里不再出现，历史单据上照常显示名字。`
    )
    await toggleArchiveStatus(row, { updateStatus: SupplierApi.updateSupplierStatus })
    message.success(enable ? '启用成功' : '停用成功')
    delete detailMap[row.id!]
    await getList()
  } catch {}
}

const handleDelete = async (id: number) => {
  try {
    await message.delConfirm('确定删除？')
    await SupplierApi.deleteSupplier(id)
    message.success('删除成功')
    delete detailMap[id]
    await getList()
  } catch {}
}

onMounted(async () => {
  await getList()
  cityTree.value = await getCityTree()
})
</script>
