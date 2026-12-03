<template>
  <!-- 搜索栏：名称、境内/境外 -->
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
          placeholder="请输入中文 / 英文公司名"
          clearable
          @keyup.enter="handleQuery"
          class="!w-240px"
        />
      </el-form-item>
      <el-form-item label="境内/境外" prop="regionType">
        <el-select v-model="queryParams.regionType" placeholder="请选择" clearable class="!w-240px">
          <el-option
            v-for="opt in regionTypeOptions"
            :key="opt.value"
            :label="opt.label"
            :value="opt.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item>
        <el-button @click="handleQuery"><Icon icon="ep:search" class="mr-5px" /> 搜索</el-button>
        <el-button @click="resetQuery"><Icon icon="ep:refresh" class="mr-5px" /> 重置</el-button>
        <el-button type="primary" plain @click="openForm('create')" v-hasPermi="['jsc:our-header:create']">
          <Icon icon="ep:plus" class="mr-5px" /> 新建
        </el-button>
      </el-form-item>
    </el-form>
  </ContentWrap>

  <!-- 列表：默认全部，按创建顺序 -->
  <ContentWrap>
    <el-table v-loading="loading" :data="list" :row-class-name="warnRowClassName">
      <el-table-column label="中文公司名" min-width="200" show-overflow-tooltip>
        <template #default="{ row }">
          <span>{{ row.nameCn }}</span>
          <JscRowWarnTag :tip="row.warnTip" />
        </template>
      </el-table-column>
      <el-table-column label="英文公司名" min-width="220" prop="nameEn" show-overflow-tooltip />
      <el-table-column label="境内/境外" width="100" align="center">
        <template #default="{ row }">
          {{ regionTypeOptions.find((opt) => opt.value === row.regionType)?.label || '-' }}
        </template>
      </el-table-column>
      <el-table-column label="统一社会信用代码" min-width="180" prop="creditCode" show-overflow-tooltip>
        <template #default="{ row }">{{ row.creditCode || '-' }}</template>
      </el-table-column>
      <el-table-column label="海关注册编码" min-width="140">
        <template #default="{ row }">{{ row.customsCode || '-' }}</template>
      </el-table-column>
      <el-table-column label="操作" width="140" align="center" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openForm('update', row.id)" v-hasPermi="['jsc:our-header:update']">
            编辑
          </el-button>
          <el-button link type="danger" @click="handleDelete(row.id)" v-hasPermi="['jsc:our-header:delete']">
            删除
          </el-button>
        </template>
      </el-table-column>
      <template #empty>
        <JscEmptyState :text="JSC_EMPTY_HINT.ourHeader">
          <el-button v-hasPermi="['jsc:our-header:create']" type="primary" @click="openForm('create')">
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
  <OurHeaderForm ref="formRef" @success="getList" />
</template>

<script setup lang="ts">
import * as OurHeaderApi from '@/api/jsc/basedata/our-header'
import { JscRegionTypeEnum } from '@/api/jsc/common/enums'
import { JSC_PAGE_SIZE } from '@/api/jsc/common/constants'
import OurHeaderForm from './OurHeaderForm.vue'
import JscRowWarnTag from '@/views/jsc/components/JscRowWarnTag.vue'
import JscEmptyState from '@/views/jsc/components/JscEmptyState.vue'
import { JSC_EMPTY_HINT, warnRowClassName } from '@/views/jsc/components/list'

/** 基础数据 > 我方抬头（超管维护；发货人抬头，船讯上选用） */
defineOptions({ name: 'JscOurHeader' })

const message = useMessage()

const regionTypeOptions = [
  { label: '境内', value: JscRegionTypeEnum.DOMESTIC },
  { label: '境外', value: JscRegionTypeEnum.OVERSEAS }
]

const loading = ref(false)
const list = ref<OurHeaderApi.JscOurHeaderVO[]>([])
const total = ref(0)
const queryParams = reactive({
  pageNo: 1,
  pageSize: JSC_PAGE_SIZE,
  name: undefined as string | undefined,
  regionType: undefined as string | undefined
})
const queryFormRef = ref()

const getList = async () => {
  loading.value = true
  try {
    const data = await OurHeaderApi.getOurHeaderPage(queryParams)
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

/** 删除：规则同项目 */
const handleDelete = async (id: number) => {
  try {
    await message.delConfirm('确定删除？')
    await OurHeaderApi.deleteOurHeader(id)
    message.success('删除成功')
    await getList()
  } catch {}
}

onMounted(getList)
</script>
