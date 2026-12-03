<template>
  <!-- 搜索栏：名称、国家/地区、类型 -->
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
          placeholder="请输入仓库名称"
          clearable
          @keyup.enter="handleQuery"
          class="!w-240px"
        />
      </el-form-item>
      <el-form-item label="国家/地区" prop="countryCode">
        <el-select v-model="queryParams.countryCode" placeholder="请选择国家/地区" clearable filterable class="!w-240px">
          <el-option
            v-for="dict in getStrDictOptions(DICT_TYPE.JSC_COUNTRY)"
            :key="dict.value"
            :label="dict.label"
            :value="dict.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="类型" prop="type">
        <el-select v-model="queryParams.type" placeholder="请选择类型" clearable class="!w-240px">
          <el-option
            v-for="opt in typeOptions"
            :key="opt.value"
            :label="opt.label"
            :value="opt.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item>
        <el-button @click="handleQuery"><Icon icon="ep:search" class="mr-5px" /> 搜索</el-button>
        <el-button @click="resetQuery"><Icon icon="ep:refresh" class="mr-5px" /> 重置</el-button>
        <el-button type="primary" plain @click="openForm('create')" v-hasPermi="['jsc:warehouse:create']">
          <Icon icon="ep:plus" class="mr-5px" /> 新建
        </el-button>
        <!-- 设计决定：03 的权限清单里没有海外仓的 import 标识，导入 = 批量新建，用 create 标识控制 -->
        <el-button type="primary" plain @click="importRef?.open()" v-hasPermi="['jsc:warehouse:import']">
          <Icon icon="ep:upload" class="mr-5px" /> 导入
        </el-button>
      </el-form-item>
    </el-form>
  </ContentWrap>

  <!-- 列表：默认全部，按名称 -->
  <ContentWrap>
    <el-table v-loading="loading" :data="list" :row-class-name="warnRowClassName">
      <el-table-column label="仓库名称" min-width="200" show-overflow-tooltip>
        <template #default="{ row }">
          <span>{{ row.name }}</span>
          <JscRowWarnTag :tip="row.warnTip" />
        </template>
      </el-table-column>
      <el-table-column label="所在国家/地区" min-width="140">
        <template #default="{ row }">
          <dict-tag v-if="row.countryCode" :type="DICT_TYPE.JSC_COUNTRY" :value="row.countryCode" />
        </template>
      </el-table-column>
      <el-table-column label="类型" width="130" align="center">
        <template #default="{ row }">
          {{ typeOptions.find((opt) => opt.value === row.type)?.label || row.type || '-' }}
        </template>
      </el-table-column>
      <el-table-column label="状态" width="90" align="center">
        <template #default="{ row }">
          <JscStatusTag domain="commonStatus" :value="row.status" />
        </template>
      </el-table-column>
      <el-table-column label="操作" width="140" align="center" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openForm('update', row.id)" v-hasPermi="['jsc:warehouse:update']">
            编辑
          </el-button>
          <el-button link type="danger" @click="handleDelete(row.id)" v-hasPermi="['jsc:warehouse:delete']">
            删除
          </el-button>
        </template>
      </el-table-column>
      <template #empty>
        <JscEmptyState :text="JSC_EMPTY_HINT.warehouse">
          <el-button v-hasPermi="['jsc:warehouse:create']" type="primary" @click="openForm('create')">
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
  <WarehouseForm ref="formRef" @success="getList" />

  <!-- 导入弹窗 -->
  <JscImportDialog
    ref="importRef"
    title="导入海外仓"
    templateName="海外仓导入模板.xlsx"
    :get-template="WarehouseApi.getWarehouseImportTemplate"
    :importer="WarehouseApi.importWarehouse"
    @success="getList"
  />
</template>

<script setup lang="ts">
import { DICT_TYPE, getStrDictOptions } from '@/utils/dict'
import * as WarehouseApi from '@/api/jsc/basedata/warehouse'
import { JscWarehouseTypeEnum } from '@/api/jsc/common/enums'
import { JSC_PAGE_SIZE } from '@/api/jsc/common/constants'
import WarehouseForm from './WarehouseForm.vue'
import JscStatusTag from '@/views/jsc/components/JscStatusTag.vue'
import JscRowWarnTag from '@/views/jsc/components/JscRowWarnTag.vue'
import JscEmptyState from '@/views/jsc/components/JscEmptyState.vue'
import JscImportDialog from '@/views/jsc/components/JscImportDialog.vue'
import { JSC_EMPTY_HINT, warnRowClassName } from '@/views/jsc/components/list'

/** 基础数据 > 海外仓（超管维护；仓跨项目共享，装柜只认仓不认项目） */
defineOptions({ name: 'JscWarehouse' })

const message = useMessage()

const typeOptions = [
  { label: '自营海外仓', value: JscWarehouseTypeEnum.SELF },
  { label: '平台仓', value: JscWarehouseTypeEnum.PLATFORM }
]

const loading = ref(false)
const list = ref<WarehouseApi.JscWarehouseVO[]>([])
const total = ref(0)
const queryParams = reactive({
  pageNo: 1,
  pageSize: JSC_PAGE_SIZE,
  name: undefined as string | undefined,
  countryCode: undefined as string | undefined,
  type: undefined as string | undefined
})
const queryFormRef = ref()

const getList = async () => {
  loading.value = true
  try {
    const data = await WarehouseApi.getWarehousePage(queryParams)
    list.value = data.list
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
  queryFormRef.value.resetFields()
  handleQuery()
}

const formRef = ref()
const importRef = ref<InstanceType<typeof JscImportDialog>>()
const openForm = (type: string, id?: number) => {
  formRef.value.open(type, id)
}

/** 删除：规则同项目 */
const handleDelete = async (id: number) => {
  try {
    await message.delConfirm('确定删除？')
    await WarehouseApi.deleteWarehouse(id)
    message.success('删除成功')
    await getList()
  } catch {}
}

onMounted(getList)
</script>
