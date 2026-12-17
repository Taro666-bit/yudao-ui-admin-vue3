<template>
  <!-- ① 数字卡：待我审核 N 条（有待办才显示；点击 = 切到“待我审核”页签） -->
  <ContentWrap v-if="waitAuditCount > 0">
    <JscNumberCard
      label="待我审核"
      :value="waitAuditCount"
      :active="tab === 'waitAudit'"
      @click="switchTab('waitAudit')"
    />
  </ContentWrap>

  <!-- ② 页签 + ③ 筛选：店铺、项目、申请人、状态、申请日期 -->
  <ContentWrap>
    <el-tabs v-model="tab" class="-mb-15px" @tab-change="onTabChange">
      <el-tab-pane label="待我审核" name="waitAudit" />
      <el-tab-pane label="我发起的" name="mine" />
      <el-tab-pane label="已通过" name="approved" />
      <el-tab-pane label="未通过" name="rejected" />
    </el-tabs>
    <el-form
      class="-mb-15px"
      :model="queryParams"
      ref="queryFormRef"
      :inline="true"
      label-width="90px"
    >
      <el-form-item label="店铺" prop="shopId">
        <div class="!w-240px">
          <ArchiveSelect archive="shop" v-model="queryParams.shopId" />
        </div>
      </el-form-item>
      <el-form-item label="项目" prop="projectId">
        <div class="!w-240px">
          <ArchiveSelect archive="project" v-model="queryParams.projectId" />
        </div>
      </el-form-item>
      <el-form-item label="申请人" prop="applicantId">
        <el-select
          v-model="queryParams.applicantId"
          placeholder="请选择申请人"
          clearable
          filterable
          class="!w-240px"
        >
          <el-option v-for="user in userList" :key="user.id" :label="user.nickname" :value="user.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="申请类型" prop="applyType">
        <el-select v-model="queryParams.applyType" placeholder="请选择" clearable class="!w-240px">
          <el-option label="补货" value="REPLENISH" />
          <el-option label="新品上架" value="NEW_PROJECT" />
        </el-select>
      </el-form-item>
      <el-form-item label="状态" prop="status">
        <el-select v-model="queryParams.status" placeholder="请选择" clearable class="!w-240px">
          <el-option
            v-for="(item, key) in JSC_STATUS_MAP.replenish"
            :key="key"
            :label="item[1]"
            :value="key"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="申请日期" prop="applyDate">
        <el-date-picker
          v-model="queryParams.applyDate"
          type="daterange"
          value-format="YYYY-MM-DD"
          start-placeholder="开始日期"
          end-placeholder="结束日期"
          class="!w-240px"
        />
      </el-form-item>
      <el-form-item>
        <el-button @click="handleQuery"><Icon icon="ep:search" class="mr-5px" /> 搜索</el-button>
        <el-button @click="resetQuery"><Icon icon="ep:refresh" class="mr-5px" /> 重置</el-button>
        <el-button type="primary" plain @click="formRef?.open()" v-hasPermi="['jsc:replenish:submit']">
          <Icon icon="ep:plus" class="mr-5px" /> 提交申请
        </el-button>
      </el-form-item>
    </el-form>
  </ContentWrap>

  <!-- ④ 列表 -->
  <ContentWrap>
    <el-table v-loading="loading" :data="list">
      <el-table-column label="申请单号" prop="no" width="170" />
      <!-- 申请类型（v1.37）：补货 / 新品上架 -->
      <el-table-column label="申请类型" width="100" align="center">
        <template #default="{ row }">
          <el-tag v-if="row.applyType === 'NEW_PROJECT'" type="warning" size="small">新品上架</el-tag>
          <el-tag v-else type="info" size="small">补货</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="申请日期" width="110">
        <template #default="{ row }">{{ row.applyDate || '-' }}</template>
      </el-table-column>
      <el-table-column label="申请人" prop="applicantName" width="100" />
      <el-table-column label="店铺" prop="shopName" min-width="140" show-overflow-tooltip />
      <el-table-column label="项目" prop="projectName" min-width="120" show-overflow-tooltip />
      <el-table-column label="目的国家" min-width="110">
        <template #default="{ row }">
          <dict-tag v-if="row.countryCode" :type="DICT_TYPE.JSC_COUNTRY" :value="row.countryCode" />
          <span v-else>-</span>
        </template>
      </el-table-column>
      <el-table-column label="SKU 数" prop="skuCount" width="90" align="right" />
      <el-table-column label="数量合计" prop="qtyTotal" width="100" align="right" />
      <el-table-column label="状态" width="90" align="center">
        <template #default="{ row }">
          <JscStatusTag domain="replenish" :value="row.status" />
        </template>
      </el-table-column>
      <el-table-column label="已转采购单" width="110" align="center">
        <template #default="{ row }">{{ row.convertedCount > 0 ? `已转 ${row.convertedCount} 张` : '-' }}</template>
      </el-table-column>
      <el-table-column label="操作" width="200" align="center" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="detailRef?.open(row.id, 'view')">查看</el-button>
          <el-button
            v-if="tab === 'waitAudit'"
            link
            type="primary"
            @click="detailRef?.open(row.id, 'audit')"
            v-hasPermi="['jsc:replenish:audit']"
          >
            审核
          </el-button>
          <!-- 转过一次按钮就消失（一张申请只能转一次） -->
          <el-button
            v-if="row.status === 'APPROVED' && !row.convertedCount"
            link
            type="primary"
            @click="handleConvert(row)"
            v-hasPermi="['jsc:replenish:convert']"
          >
            转采购单
          </el-button>
          <!-- 【删除】只删未通过的：申请人删自己 REJECTED 的，或审核人清理；删空当前页回退一页 -->
          <el-button
            v-if="row.status === 'REJECTED' && (row.applicantId === currentUserId || canDeleteAnyRejected)"
            link
            type="danger"
            @click="handleDelete(row)"
            v-hasPermi="['jsc:replenish:submit']"
          >
            删除
          </el-button>
        </template>
      </el-table-column>
      <template #empty>
        <JscEmptyState :text="JSC_EMPTY_HINT.replenish">
          <el-button v-hasPermi="['jsc:replenish:submit']" type="primary" @click="formRef?.open()">
            <Icon icon="ep:plus" class="mr-5px" />提交申请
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

  <!-- 提交申请弹窗 -->
  <ReplenishForm ref="formRef" @success="refresh" />
  <!-- 查看 / 审核弹窗 -->
  <ReplenishDetail ref="detailRef" @success="refresh" />
</template>

<script setup lang="ts">
import { useRoute, useRouter } from 'vue-router'
import { ElMessageBox } from 'element-plus'
import { DICT_TYPE } from '@/utils/dict'
import * as UserApi from '@/api/system/user'
import { useUserStore } from '@/store/modules/user'
import * as ReplenishApi from '@/api/jsc/operation/replenish'
import { JSC_PAGE_SIZE } from '@/api/jsc/common/constants'
import { hasPermission } from '@/directives/permission/hasPermi'
import ReplenishForm from './ReplenishForm.vue'
import ReplenishDetail from './ReplenishDetail.vue'
import ArchiveSelect from '@/views/jsc/components/ArchiveSelect.vue'
import JscNumberCard from '@/views/jsc/components/JscNumberCard.vue'
import JscStatusTag from '@/views/jsc/components/JscStatusTag.vue'
import JscEmptyState from '@/views/jsc/components/JscEmptyState.vue'
import { JSC_EMPTY_HINT } from '@/views/jsc/components/list'
import { JSC_STATUS_MAP } from '@/views/jsc/components/statusMap'

/** 运营 > 补货申请：提交 → 主管审核 → 采购转采购单草稿 */
defineOptions({ name: 'JscOperationReplenish' })

const message = useMessage()
const route = useRoute()
const router = useRouter()

/** 主管默认看“待我审核”，运营员工默认看“我发起的”（03） */
const tab = ref<ReplenishApi.JscReplenishTab>(hasPermission(['jsc:replenish:audit']) ? 'waitAudit' : 'mine')
/** 未通过申请的清理权：持审核权限的人可以删任何 REJECTED 的 */
const canDeleteAnyRejected = hasPermission(['jsc:replenish:audit'])
/** 当前登录人：只有申请人本人（或审核人）能点【删除】 */
const currentUserId = useUserStore().getUser.id

const loading = ref(false)
const list = ref<ReplenishApi.JscReplenishVO[]>([])
const total = ref(0)
/** 数字卡：待我审核 N 条 */
const waitAuditCount = ref(0)
const userList = ref<UserApi.UserVO[]>([])
const queryParams = reactive({
  pageNo: 1,
  pageSize: JSC_PAGE_SIZE,
  shopId: undefined as number | undefined,
  projectId: undefined as number | undefined,
  applicantId: undefined as number | undefined,
  status: undefined as string | undefined,
  applyType: undefined as string | undefined,
  applyDate: undefined as string[] | undefined
})
const queryFormRef = ref()

const toPageParams = () => {
  const { applyDate, ...rest } = queryParams
  return {
    ...rest,
    tab: tab.value,
    applyDateBegin: applyDate?.[0],
    applyDateEnd: applyDate?.[1]
  }
}

const getList = async () => {
  loading.value = true
  try {
    const data = await ReplenishApi.getReplenishPage(toPageParams())
    list.value = data.list
    total.value = data.total
  } finally {
    loading.value = false
  }
}

const getCount = async () => {
  const data = await ReplenishApi.getReplenishCount()
  waitAuditCount.value = data.waitAudit || 0
}

/** 列表和数字卡一起刷新 */
const refresh = () => {
  getList()
  getCount()
}

const switchTab = (name: ReplenishApi.JscReplenishTab) => {
  tab.value = name
  onTabChange()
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

const formRef = ref<InstanceType<typeof ReplenishForm>>()
const detailRef = ref<InstanceType<typeof ReplenishDetail>>()

/** 【转采购单】：不弹确认，直接执行 → 提示已生成 N 张草稿（带去采购单页“草稿”页签的按钮） */
const handleConvert = async (row: ReplenishApi.JscReplenishVO) => {
  const data = await ReplenishApi.convertReplenish(row.id!)
  refresh()
  try {
    await ElMessageBox.alert(`已生成 ${data.convertedCount} 张采购单草稿，去补供应商、价格`, '转采购单', {
      confirmButtonText: '去补供应商、价格',
      type: 'success'
    })
    router.push({ path: '/jsc/purchase/order', query: { tab: 'draft' } })
  } catch {}
}

/** 【删除】未通过的补货申请；当前页删空且不在第一页时回退一页再刷 */
const handleDelete = async (row: ReplenishApi.JscReplenishVO) => {
  await message.confirm('确定删除这条未通过的补货申请？')
  await ReplenishApi.deleteReplenish(row.id!)
  message.success('删除成功')
  if (list.value.length === 1 && queryParams.pageNo > 1) {
    queryParams.pageNo--
  }
  refresh()
}

onMounted(async () => {
  refresh()
  userList.value = await UserApi.getSimpleUserList()
  // 带 ?id=<补货申请id> 进来（采购单页“来源”点回来）：直接打开这条的【查看】弹窗
  const id = Number(route.query.id)
  if (id) {
    detailRef.value?.open(id, 'view')
  }
})
</script>
