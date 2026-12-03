<template>
  <!-- 搜索栏：店铺名称、项目、平台、国家/地区、运营员工 -->
  <ContentWrap>
    <el-form
      class="-mb-15px"
      :model="queryParams"
      ref="queryFormRef"
      :inline="true"
      label-width="80px"
    >
      <el-form-item label="店铺名称" prop="name">
        <el-input
          v-model="queryParams.name"
          placeholder="请输入店铺名称"
          clearable
          @keyup.enter="handleQuery"
          class="!w-240px"
        />
      </el-form-item>
      <el-form-item label="项目" prop="projectId">
        <el-select v-model="queryParams.projectId" placeholder="请选择项目" clearable filterable class="!w-240px">
          <el-option v-for="item in projectList" :key="item.id" :label="item.name" :value="item.id!" />
        </el-select>
      </el-form-item>
      <el-form-item label="平台" prop="platformCode">
        <el-select v-model="queryParams.platformCode" placeholder="请选择平台" clearable class="!w-240px">
          <el-option
            v-for="dict in getStrDictOptions(DICT_TYPE.JSC_PLATFORM)"
            :key="dict.value"
            :label="dict.label"
            :value="dict.value"
          />
        </el-select>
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
      <el-form-item label="运营员工" prop="operatorUserId">
        <el-select v-model="queryParams.operatorUserId" placeholder="请选择运营员工" clearable filterable class="!w-240px">
          <el-option v-for="user in userList" :key="user.id" :label="user.nickname" :value="user.id" />
        </el-select>
      </el-form-item>
      <el-form-item>
        <el-button @click="handleQuery"><Icon icon="ep:search" class="mr-5px" /> 搜索</el-button>
        <el-button @click="resetQuery"><Icon icon="ep:refresh" class="mr-5px" /> 重置</el-button>
        <el-button type="primary" plain @click="openForm('create')" v-hasPermi="['jsc:shop:create']">
          <Icon icon="ep:plus" class="mr-5px" /> 新建
        </el-button>
        <!-- 设计决定：03 的权限清单里没有店铺的 import 标识，导入 = 批量新建，用 create 标识控制 -->
        <el-button type="primary" plain @click="importRef?.open()" v-hasPermi="['jsc:shop:import']">
          <Icon icon="ep:upload" class="mr-5px" /> 导入
        </el-button>
      </el-form-item>
    </el-form>
  </ContentWrap>

  <!-- 列表：默认全部店铺，按项目、平台分组顺序 -->
  <ContentWrap>
    <el-table v-loading="loading" :data="list" :row-class-name="warnRowClassName">
      <el-table-column label="店铺名称" min-width="180" show-overflow-tooltip>
        <template #default="{ row }">
          <span>{{ row.name }}</span>
          <JscRowWarnTag :tip="row.warnTip" />
        </template>
      </el-table-column>
      <el-table-column label="所属项目" min-width="120" show-overflow-tooltip>
        <template #default="{ row }">
          {{ row.projectName || projectList.find((item) => item.id === row.projectId)?.name || '-' }}
        </template>
      </el-table-column>
      <el-table-column label="国家/地区" min-width="110">
        <template #default="{ row }">
          <dict-tag v-if="row.countryCode" :type="DICT_TYPE.JSC_COUNTRY" :value="row.countryCode" />
        </template>
      </el-table-column>
      <el-table-column label="平台" min-width="100">
        <template #default="{ row }">
          <dict-tag v-if="row.platformCode" :type="DICT_TYPE.JSC_PLATFORM" :value="row.platformCode" />
        </template>
      </el-table-column>
      <el-table-column label="运营员工" min-width="110">
        <template #default="{ row }">
          {{ row.operatorUserName || userList.find((user) => user.id === row.operatorUserId)?.nickname || '-' }}
        </template>
      </el-table-column>
      <el-table-column label="绑定海外仓" min-width="140">
        <template #default="{ row }">{{ row.warehouseName || '-' }}</template>
      </el-table-column>
      <el-table-column label="状态" width="90" align="center">
        <template #default="{ row }">
          <JscStatusTag domain="commonStatus" :value="row.status" />
        </template>
      </el-table-column>
      <el-table-column label="操作" width="140" align="center" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openForm('update', row.id)" v-hasPermi="['jsc:shop:update']">
            编辑
          </el-button>
          <el-button link type="danger" @click="handleDelete(row.id)" v-hasPermi="['jsc:shop:delete']">
            删除
          </el-button>
        </template>
      </el-table-column>
      <template #empty>
        <JscEmptyState :text="JSC_EMPTY_HINT.shop">
          <el-button v-hasPermi="['jsc:shop:create']" type="primary" @click="openForm('create')">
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
  <ShopForm ref="formRef" @success="getList" />

  <!-- 导入弹窗 -->
  <JscImportDialog
    ref="importRef"
    title="导入店铺"
    templateName="店铺导入模板.xlsx"
    :get-template="ShopApi.getShopImportTemplate"
    :importer="ShopApi.importShop"
    @success="getList"
  />
</template>

<script setup lang="ts">
import { DICT_TYPE, getStrDictOptions } from '@/utils/dict'
import * as UserApi from '@/api/system/user'
import * as ProjectApi from '@/api/jsc/basedata/project'
import * as ShopApi from '@/api/jsc/basedata/shop'
import { JSC_PAGE_SIZE } from '@/api/jsc/common/constants'
import ShopForm from './ShopForm.vue'
import JscStatusTag from '@/views/jsc/components/JscStatusTag.vue'
import JscRowWarnTag from '@/views/jsc/components/JscRowWarnTag.vue'
import JscEmptyState from '@/views/jsc/components/JscEmptyState.vue'
import JscImportDialog from '@/views/jsc/components/JscImportDialog.vue'
import { JSC_EMPTY_HINT, warnRowClassName } from '@/views/jsc/components/list'

/** 基础数据 > 店铺（超管维护） */
defineOptions({ name: 'JscShop' })

const message = useMessage()

const loading = ref(false)
const list = ref<ShopApi.JscShopVO[]>([])
const total = ref(0)
const userList = ref<UserApi.UserVO[]>([])
const projectList = ref<ProjectApi.JscProjectVO[]>([])
const queryParams = reactive({
  pageNo: 1,
  pageSize: JSC_PAGE_SIZE,
  name: undefined as string | undefined,
  projectId: undefined as number | undefined,
  platformCode: undefined as string | undefined,
  countryCode: undefined as string | undefined,
  operatorUserId: undefined as number | undefined
})
const queryFormRef = ref()

const getList = async () => {
  loading.value = true
  try {
    const data = await ShopApi.getShopPage(queryParams)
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

/** 删除：规则同项目（未被引用 → “确定删除？”；已被引用 → 后端拦住并列出在用的单据） */
const handleDelete = async (id: number) => {
  try {
    await message.delConfirm('确定删除？')
    await ShopApi.deleteShop(id)
    message.success('删除成功')
    await getList()
  } catch {}
}

onMounted(async () => {
  await getList()
  userList.value = await UserApi.getSimpleUserList()
  projectList.value = await ProjectApi.getSimpleProjectList()
})
</script>
