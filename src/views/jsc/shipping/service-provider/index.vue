<template>
  <!-- 搜索栏：名称、国内/国外、状态 -->
  <ContentWrap>
    <el-form
      class="-mb-15px"
      :model="queryParams"
      ref="queryFormRef"
      :inline="true"
      label-width="80px"
    >
      <el-form-item label="名称" prop="name">
        <el-input
          v-model="queryParams.name"
          placeholder="请输入公司名称"
          clearable
          @keyup.enter="handleQuery"
          class="!w-240px"
        />
      </el-form-item>
      <el-form-item label="国内/国外" prop="regionType">
        <el-select v-model="queryParams.regionType" placeholder="请选择" clearable class="!w-240px">
          <el-option v-for="opt in regionTypeOptions" :key="opt.value" :label="opt.label" :value="opt.value" />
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
        <el-button type="primary" plain @click="openForm('create')" v-hasPermi="['jsc:service-provider:create']">
          <Icon icon="ep:plus" class="mr-5px" /> 新建
        </el-button>
        <el-button type="primary" plain @click="importRef?.open()" v-hasPermi="['jsc:service-provider:import']">
          <Icon icon="ep:upload" class="mr-5px" /> 导入
        </el-button>
        <el-button type="primary" plain :loading="exportLoading" @click="handleExport" v-hasPermi="['jsc:service-provider:export']">
          <Icon icon="ep:download" class="mr-5px" /> 导出
        </el-button>
      </el-form-item>
    </el-form>
  </ContentWrap>

  <!-- 列表：默认全部，按名称；行展开看收款账户 -->
  <ContentWrap>
    <el-table v-loading="loading" :data="list" :row-class-name="warnRowClassName" @expand-change="onExpandChange">
      <el-table-column type="expand" width="50">
        <template #default="{ row }">
          <div v-if="detailMap[row.id]" class="px-40px py-12px">
            <div class="mb-6px font-bold">收款账户</div>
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
      <el-table-column label="公司名称" min-width="200" show-overflow-tooltip>
        <template #default="{ row }">
          <span>{{ row.name }}</span>
          <JscRowWarnTag :tip="row.warnTip" />
        </template>
      </el-table-column>
      <el-table-column label="国内/国外" width="100" align="center">
        <template #default="{ row }">
          {{ regionTypeOptions.find((opt) => opt.value === row.regionType)?.label || '-' }}
        </template>
      </el-table-column>
      <el-table-column label="服务港口" min-width="180" show-overflow-tooltip>
        <template #default="{ row }">{{ row.servicePort || '-' }}</template>
      </el-table-column>
      <el-table-column label="联系人" min-width="180" show-overflow-tooltip>
        <template #default="{ row }">{{ [row.contact, row.mobile].filter(Boolean).join(' ') || '-' }}</template>
      </el-table-column>
      <el-table-column label="收款账户数" width="110" align="center">
        <template #default="{ row }">{{ row.payeeAccountCount ?? 0 }}</template>
      </el-table-column>
      <el-table-column label="状态" width="90" align="center">
        <template #default="{ row }">
          <JscStatusTag domain="commonStatus" :value="row.status" />
        </template>
      </el-table-column>
      <el-table-column label="操作" width="200" align="center" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openForm('update', row.id)" v-hasPermi="['jsc:service-provider:update']">
            编辑
          </el-button>
          <!-- 【启用】【停用】（第 14 批 #4）：停用后下拉里不再出现，历史单据上照常显示名字 -->
          <el-button
            link
            :type="isArchiveEnabled(row) ? 'warning' : 'primary'"
            @click="handleToggleStatus(row)"
            v-hasPermi="['jsc:service-provider:update']"
          >
            {{ isArchiveEnabled(row) ? '停用' : '启用' }}
          </el-button>
          <el-button link type="danger" @click="handleDelete(row.id)" v-hasPermi="['jsc:service-provider:delete']">
            删除
          </el-button>
        </template>
      </el-table-column>
      <template #empty>
        <JscEmptyState :text="JSC_EMPTY_HINT.serviceProvider">
          <el-button v-hasPermi="['jsc:service-provider:create']" type="primary" @click="openForm('create')">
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
  <ServiceProviderForm ref="formRef" @success="getList" />

  <!-- 导入弹窗 -->
  <JscImportDialog
    ref="importRef"
    title="导入服务商"
    templateName="服务商导入模板.xlsx"
    :get-template="ServiceProviderApi.getServiceProviderImportTemplate"
    :importer="ServiceProviderApi.importServiceProvider"
    @success="getList"
  />
</template>

<script setup lang="ts">
import download from '@/utils/download'
import { DICT_TYPE, getIntDictOptions } from '@/utils/dict'
import * as ServiceProviderApi from '@/api/jsc/basedata/service-provider'
import { JscPayMethodEnum, JscRegionTypeEnum } from '@/api/jsc/common/enums'
import { JSC_PAGE_SIZE } from '@/api/jsc/common/constants'
import ServiceProviderForm from './ServiceProviderForm.vue'
import JscRowWarnTag from '@/views/jsc/components/JscRowWarnTag.vue'
import JscEmptyState from '@/views/jsc/components/JscEmptyState.vue'
import JscImportDialog from '@/views/jsc/components/JscImportDialog.vue'
import JscStatusTag from '@/views/jsc/components/JscStatusTag.vue'
import { isArchiveEnabled, toggleArchiveStatus } from '@/views/jsc/components/archiveStatus'
import { JSC_EMPTY_HINT, warnRowClassName } from '@/views/jsc/components/list'

/** 物流 > 服务商档案（物流负责人维护；财务只读，付款时核对账号） */
defineOptions({ name: 'JscServiceProvider' })

const message = useMessage()

const regionTypeOptions = [
  { label: '国内', value: JscRegionTypeEnum.DOMESTIC },
  { label: '国外', value: JscRegionTypeEnum.OVERSEAS }
]

const loading = ref(false)
const exportLoading = ref(false)
const list = ref<ServiceProviderApi.JscServiceProviderVO[]>([])
const total = ref(0)
/** 行展开时按需取详情（收款账户） */
const detailMap = reactive<Record<number, ServiceProviderApi.JscServiceProviderVO>>({})
const queryParams = reactive({
  pageNo: 1,
  pageSize: JSC_PAGE_SIZE,
  name: undefined as string | undefined,
  regionType: undefined as string | undefined,
  status: undefined as number | undefined
})
const queryFormRef = ref()

const payMethodLabel = (method: string) =>
  method === JscPayMethodEnum.PUBLIC ? '对公' : method === JscPayMethodEnum.PRIVATE ? '对私' : method || '-'

const getList = async () => {
  loading.value = true
  try {
    const data = await ServiceProviderApi.getServiceProviderPage(queryParams)
    list.value = data.list
    total.value = data.total
  } finally {
    loading.value = false
  }
}

const onExpandChange = async (
  row: ServiceProviderApi.JscServiceProviderVO,
  expandedRows: ServiceProviderApi.JscServiceProviderVO[]
) => {
  if (!expandedRows.includes(row) || detailMap[row.id!]) return
  detailMap[row.id!] = await ServiceProviderApi.getServiceProvider(row.id!)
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

/** 导出当前筛选结果 */
const handleExport = async () => {
  try {
    await message.exportConfirm()
    exportLoading.value = true
    const res = await ServiceProviderApi.exportServiceProvider(queryParams)
    download.excel(res, '服务商档案.xlsx')
  } finally {
    exportLoading.value = false
  }
}

/** 【启用】【停用】（第 14 批 #4）：停用后下拉里不再出现，历史单据上照常显示名字 */
const handleToggleStatus = async (row: ServiceProviderApi.JscServiceProviderVO) => {
  const enable = !isArchiveEnabled(row)
  try {
    await message.confirm(
      enable
        ? `确定启用「${row.name}」？`
        : `确定停用「${row.name}」？停用后下拉里不再出现，历史单据上照常显示名字。`
    )
    await toggleArchiveStatus(row, { updateStatus: ServiceProviderApi.updateServiceProviderStatus })
    message.success(enable ? '启用成功' : '停用成功')
    delete detailMap[row.id!]
    await getList()
  } catch {}
}

const handleDelete = async (id: number) => {
  try {
    await message.delConfirm('确定删除？')
    await ServiceProviderApi.deleteServiceProvider(id)
    message.success('删除成功')
    delete detailMap[id]
    await getList()
  } catch {}
}

onMounted(getList)
</script>
