<template>
  <!-- 搜索栏：项目名称、负责人、状态 -->
  <ContentWrap>
    <el-form
      class="-mb-15px"
      :model="queryParams"
      ref="queryFormRef"
      :inline="true"
      label-width="80px"
    >
      <el-form-item label="项目名称" prop="name">
        <el-input
          v-model="queryParams.name"
          placeholder="请输入项目名称"
          clearable
          @keyup.enter="handleQuery"
          class="!w-240px"
        />
      </el-form-item>
      <el-form-item label="负责人" prop="ownerUserId">
        <el-select v-model="queryParams.ownerUserId" placeholder="请选择负责人" clearable filterable class="!w-240px">
          <el-option v-for="owner in ownerList" :key="owner.userId" :label="owner.nickname" :value="owner.userId" />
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
        <el-button type="primary" plain @click="openForm('create')" v-hasPermi="['jsc:project:create']">
          <Icon icon="ep:plus" class="mr-5px" /> 新建
        </el-button>
      </el-form-item>
    </el-form>
  </ContentWrap>

  <!-- 列表：默认全部项目，启用在前、按排序号排 -->
  <ContentWrap>
    <el-table
      v-loading="loading"
      :data="list"
      row-key="id"
      highlight-current-row
      :row-class-name="warnRowClassName"
      @current-change="onRowChange"
    >
      <el-table-column label="项目名称" min-width="180" show-overflow-tooltip>
        <template #default="{ row }">
          <span>{{ row.name }}</span>
          <JscRowWarnTag :tip="row.warnTip" />
        </template>
      </el-table-column>
      <el-table-column label="项目负责人" min-width="120">
        <template #default="{ row }">
          {{ row.ownerUserName || ownerList.find((owner) => owner.userId === row.ownerUserId)?.nickname || '-' }}
        </template>
      </el-table-column>
      <el-table-column label="涉及国家/地区" min-width="240">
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
          <el-button link type="primary" @click="openForm('update', row.id)" v-hasPermi="['jsc:project:update']">
            编辑
          </el-button>
          <!-- 利润参数（v1.6）：按 项目 × 国家 × 平台 一套，和店铺无关 -->
          <el-button
            link
            type="primary"
            @click="openProfitParam(row)"
            v-hasPermi="['jsc:profit-param:update']"
          >
            利润参数
          </el-button>
          <el-button link type="danger" @click="handleDelete(row.id)" v-hasPermi="['jsc:project:delete']">
            删除
          </el-button>
        </template>
      </el-table-column>
      <template #empty>
        <JscEmptyState :text="JSC_EMPTY_HINT.project">
          <el-button v-hasPermi="['jsc:project:create']" type="primary" @click="openForm('create')">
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

  <!-- 成员区块：给项目勾选用户（设计决定：点列表里的行即选中该项目的成员；没点过时默认第一个项目） -->
  <ProjectMemberPanel v-model:project-id="currentProjectId" :projects="list" />

  <!-- 新增 / 编辑弹窗 -->
  <ProjectForm ref="formRef" @success="getList" />
  <!-- 利润参数弹窗（v1.6）：站点 = 项目涉及国家 × 平台字典 -->
  <ProfitParamDialog ref="profitRef" />
</template>

<script setup lang="ts">
import { DICT_TYPE, getIntDictOptions } from '@/utils/dict'
import * as ProjectApi from '@/api/jsc/basedata/project'
import { JSC_PAGE_SIZE } from '@/api/jsc/common/constants'
import ProjectForm from './ProjectForm.vue'
import ProfitParamDialog from './ProfitParamDialog.vue'
import ProjectMemberPanel from './ProjectMemberPanel.vue'
import JscStatusTag from '@/views/jsc/components/JscStatusTag.vue'
import JscRowWarnTag from '@/views/jsc/components/JscRowWarnTag.vue'
import JscEmptyState from '@/views/jsc/components/JscEmptyState.vue'
import { JSC_EMPTY_HINT, warnRowClassName } from '@/views/jsc/components/list'

/** 基础数据 > 项目（超管维护） */
defineOptions({ name: 'JscProject' })

const message = useMessage()

const loading = ref(false)
const list = ref<ProjectApi.JscProjectVO[]>([])
const total = ref(0)
const ownerList = ref<ProjectApi.JscProjectOwnerVO[]>([]) // 第 14 批 #3：负责人筛选的候选同新建弹窗
const queryParams = reactive({
  pageNo: 1,
  pageSize: JSC_PAGE_SIZE,
  name: undefined as string | undefined,
  ownerUserId: undefined as number | undefined,
  status: undefined as number | undefined
})
const queryFormRef = ref()
// 成员区块当前选中的项目
const currentProjectId = ref<number>()

const getList = async () => {
  loading.value = true
  try {
    const data = await ProjectApi.getProjectPage(queryParams)
    list.value = data.list
    total.value = data.total
    // 设计决定：没点过行时，成员区块默认显示第一个项目
    if (!currentProjectId.value && list.value.length) {
      currentProjectId.value = list.value[0].id
    }
  } finally {
    loading.value = false
  }
}

const onRowChange = (row: ProjectApi.JscProjectVO) => {
  currentProjectId.value = row.id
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

/** 利润参数（v1.6）：传整行，弹窗里按项目拉站点列表 */
const profitRef = ref()
const openProfitParam = (row: ProjectApi.JscProjectVO) => {
  profitRef.value.open(row)
}

/** 删除：未被任何单据引用 → “确定删除？”；已被引用 → 后端拦住并列出哪些单据在用 */
const handleDelete = async (id: number) => {
  try {
    await message.delConfirm('确定删除？')
    await ProjectApi.deleteProject(id)
    message.success('删除成功')
    if (currentProjectId.value === id) {
      currentProjectId.value = undefined
    }
    await getList()
  } catch {}
}

onMounted(async () => {
  await getList()
  ownerList.value = await ProjectApi.getProjectOwnerList()
})
</script>
