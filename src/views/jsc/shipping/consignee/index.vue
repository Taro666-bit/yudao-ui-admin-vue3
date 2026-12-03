<template>
  <!-- 搜索栏：公司名、国家/地区、状态 -->
  <ContentWrap>
    <el-form
      class="-mb-15px"
      :model="queryParams"
      ref="queryFormRef"
      :inline="true"
      label-width="80px"
    >
      <el-form-item label="公司名" prop="nameEn">
        <el-input
          v-model="queryParams.nameEn"
          placeholder="请输入公司名（英文）"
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
        <el-button type="primary" plain @click="openForm('create')" v-hasPermi="['jsc:consignee:create']">
          <Icon icon="ep:plus" class="mr-5px" /> 新建
        </el-button>
      </el-form-item>
    </el-form>
  </ContentWrap>

  <!-- 列表：默认全部，按公司名 -->
  <ContentWrap>
    <el-table v-loading="loading" :data="list" :row-class-name="warnRowClassName">
      <el-table-column label="公司名（英文）" min-width="280" show-overflow-tooltip>
        <template #default="{ row }">
          <span>{{ row.nameEn }}</span>
          <JscRowWarnTag :tip="row.warnTip" />
        </template>
      </el-table-column>
      <el-table-column label="用在哪些国家" min-width="260">
        <template #default="{ row }">
          <dict-tag v-if="row.countryCodes?.length" :type="DICT_TYPE.JSC_COUNTRY" :value="row.countryCodes" />
          <span v-else>-</span>
        </template>
      </el-table-column>
      <el-table-column label="状态" width="90" align="center">
        <template #default="{ row }">
          <JscStatusTag domain="commonStatus" :value="row.status" />
        </template>
      </el-table-column>
      <el-table-column label="操作" width="200" align="center" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openForm('update', row.id)" v-hasPermi="['jsc:consignee:update']">
            编辑
          </el-button>
          <!-- 【启用】【停用】（第 14 批 #4）：停用后下拉里不再出现，历史单据上照常显示名字 -->
          <el-button
            link
            :type="isArchiveEnabled(row) ? 'warning' : 'primary'"
            @click="handleToggleStatus(row)"
            v-hasPermi="['jsc:consignee:update']"
          >
            {{ isArchiveEnabled(row) ? '停用' : '启用' }}
          </el-button>
          <el-button link type="danger" @click="handleDelete(row.id)" v-hasPermi="['jsc:consignee:delete']">
            删除
          </el-button>
        </template>
      </el-table-column>
      <template #empty>
        <JscEmptyState :text="JSC_EMPTY_HINT.consignee">
          <el-button v-hasPermi="['jsc:consignee:create']" type="primary" @click="openForm('create')">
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
  <ConsigneeForm ref="formRef" @success="getList" />
</template>

<script setup lang="ts">
import { DICT_TYPE, getIntDictOptions, getStrDictOptions } from '@/utils/dict'
import * as ConsigneeApi from '@/api/jsc/basedata/consignee'
import { JSC_PAGE_SIZE } from '@/api/jsc/common/constants'
import ConsigneeForm from './ConsigneeForm.vue'
import JscRowWarnTag from '@/views/jsc/components/JscRowWarnTag.vue'
import JscEmptyState from '@/views/jsc/components/JscEmptyState.vue'
import JscStatusTag from '@/views/jsc/components/JscStatusTag.vue'
import { isArchiveEnabled, toggleArchiveStatus } from '@/views/jsc/components/archiveStatus'
import { JSC_EMPTY_HINT, warnRowClassName } from '@/views/jsc/components/list'

/** 物流 > 收货人抬头（物流负责人维护；目的国进口商，提单收货人从这里选） */
defineOptions({ name: 'JscConsignee' })

const message = useMessage()

const loading = ref(false)
const list = ref<ConsigneeApi.JscConsigneeVO[]>([])
const total = ref(0)
const queryParams = reactive({
  pageNo: 1,
  pageSize: JSC_PAGE_SIZE,
  nameEn: undefined as string | undefined,
  countryCode: undefined as string | undefined,
  status: undefined as number | undefined
})
const queryFormRef = ref()

const getList = async () => {
  loading.value = true
  try {
    const data = await ConsigneeApi.getConsigneePage(queryParams)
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
const openForm = (type: string, id?: number) => {
  formRef.value.open(type, id)
}

/** 【启用】【停用】（第 14 批 #4）：停用后下拉里不再出现，历史单据上照常显示名字 */
const handleToggleStatus = async (row: ConsigneeApi.JscConsigneeVO) => {
  const enable = !isArchiveEnabled(row)
  try {
    await message.confirm(
      enable
        ? `确定启用「${row.nameEn}」？`
        : `确定停用「${row.nameEn}」？停用后下拉里不再出现，历史单据上照常显示名字。`
    )
    await toggleArchiveStatus(row, { updateStatus: ConsigneeApi.updateConsigneeStatus })
    message.success(enable ? '启用成功' : '停用成功')
    await getList()
  } catch {}
}

const handleDelete = async (id: number) => {
  try {
    await message.delConfirm('确定删除？')
    await ConsigneeApi.deleteConsignee(id)
    message.success('删除成功')
    await getList()
  } catch {}
}

onMounted(getList)
</script>
