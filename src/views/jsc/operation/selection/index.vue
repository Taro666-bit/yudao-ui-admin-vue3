<template>
  <!-- ① 数字卡：待我审批 N 条（有待办才显示；点击 = 切到“待我审批”页签） -->
  <ContentWrap v-if="waitApproveCount > 0">
    <JscNumberCard
      label="待我审批"
      :value="waitApproveCount"
      :active="tab === 'waitApprove'"
      @click="switchTab('waitApprove')"
    />
  </ContentWrap>

  <!-- ② 页签 + ③ 筛选：品名、项目、分类、提交人、当前步骤、是否自审通过、提交时间 -->
  <ContentWrap>
    <el-tabs v-model="tab" class="-mb-15px" @tab-change="onTabChange">
      <el-tab-pane label="待我审批" name="waitApprove" />
      <el-tab-pane label="我提交的" name="mine" />
      <el-tab-pane label="进行中" name="processing" />
      <el-tab-pane label="已通过" name="approved" />
      <el-tab-pane label="未通过" name="rejected" />
    </el-tabs>
    <el-form
      class="-mb-15px"
      :model="queryParams"
      ref="queryFormRef"
      :inline="true"
      label-width="110px"
    >
      <el-form-item label="品名" prop="name">
        <el-input
          v-model="queryParams.name"
          placeholder="请输入品名"
          clearable
          @keyup.enter="handleQuery"
          class="!w-240px"
        />
      </el-form-item>
      <el-form-item label="项目" prop="projectId">
        <div class="!w-240px">
          <ArchiveSelect archive="project" v-model="queryParams.projectId" />
        </div>
      </el-form-item>
      <!-- 没有分类查询权限的角色（采购、采购助理）不给这个筛选，免得下拉取不到数还报没权限 -->
      <el-form-item v-if="canQueryCategory" label="分类" prop="categoryId">
        <div class="!w-240px">
          <ArchiveSelect archive="category" v-model="queryParams.categoryId" />
        </div>
      </el-form-item>
      <el-form-item label="提交人" prop="submitterId">
        <el-select
          v-model="queryParams.submitterId"
          placeholder="请选择提交人"
          clearable
          filterable
          class="!w-240px"
        >
          <el-option v-for="user in userList" :key="user.id" :label="user.nickname" :value="user.id!" />
        </el-select>
      </el-form-item>
      <el-form-item label="当前步骤" prop="status">
        <el-select v-model="queryParams.status" placeholder="请选择" clearable class="!w-240px">
          <el-option
            v-for="(item, key) in JSC_STATUS_MAP.selection"
            :key="key"
            :label="item[1]"
            :value="key"
          />
        </el-select>
      </el-form-item>
      <!-- 自审通过标记：只对运营主管、总经理、超管可见、可筛选（03） -->
      <el-form-item v-if="canSeeSelfApproved" label="是否自审通过" prop="selfApproved">
        <el-select v-model="queryParams.selfApproved" placeholder="请选择" clearable class="!w-240px">
          <el-option label="是" :value="true" />
          <el-option label="否" :value="false" />
        </el-select>
      </el-form-item>
      <el-form-item label="提交时间" prop="submitTime">
        <el-date-picker
          v-model="queryParams.submitTime"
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
        <el-button type="primary" plain @click="formRef?.open()" v-hasPermi="['jsc:selection:submit']">
          <Icon icon="ep:plus" class="mr-5px" /> 提交选品
        </el-button>
      </el-form-item>
    </el-form>
  </ContentWrap>

  <!-- ④ 列表 -->
  <ContentWrap>
    <el-table v-loading="loading" :data="list">
      <el-table-column label="品名" min-width="180" show-overflow-tooltip prop="name" />
      <el-table-column label="项目" min-width="120" show-overflow-tooltip prop="projectName" />
      <el-table-column label="分类" min-width="120" show-overflow-tooltip prop="categoryName" />
      <el-table-column label="长×宽×高（厘米）" width="160">
        <template #default="{ row }">
          {{ formatNumber(row.length, 2) }} × {{ formatNumber(row.width, 2) }} ×
          {{ formatNumber(row.height, 2) }}
        </template>
      </el-table-column>
      <el-table-column label="参考采购价" width="120" align="right">
        <template #default="{ row }">{{ formatAmount(row.refPurchasePrice) || '-' }}</template>
      </el-table-column>
      <el-table-column label="预计售价" width="120" align="right">
        <template #default="{ row }">{{ formatAmount(row.estSalePrice) || '-' }}</template>
      </el-table-column>
      <el-table-column label="提交人" prop="submitterName" width="100" />
      <el-table-column label="提交时间" prop="submitTime" width="160" :formatter="dateFormatter" />
      <el-table-column label="当前步骤" width="110" align="center">
        <template #default="{ row }">
          <JscStatusTag domain="selection" :value="row.status" />
        </template>
      </el-table-column>
      <el-table-column v-if="canSeeSelfApproved" label="自审通过" width="170" align="center">
        <template #default="{ row }">
          <el-tag v-if="row.selfApproved" :disable-transitions="true">自审通过（无他人审批）</el-tag>
          <span v-else>-</span>
        </template>
      </el-table-column>
      <el-table-column label="毛利率 / 资金回报率" width="150" align="center">
        <template #default="{ row }">
          {{ formatPercent(row.grossMargin) || '-' }} / {{ formatPercent(row.roi) || '-' }}
        </template>
      </el-table-column>
      <el-table-column label="供应商" min-width="160" show-overflow-tooltip>
        <template #default="{ row }">{{ row.supplierName || '-' }}</template>
      </el-table-column>
      <el-table-column label="HS 编码" prop="hsCode" width="110">
        <template #default="{ row }">{{ row.hsCode || '-' }}</template>
      </el-table-column>
      <el-table-column label="操作" width="170" align="center" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openDetail(row.id, 'view')">查看</el-button>
          <!-- 【编辑】审批前（待主管 / 待采购），提交人本人改这条选品记录；通过 / 未通过不能改 -->
          <el-button
            v-if="
              (row.status === 'WAIT_LEADER' || row.status === 'WAIT_PURCHASER') &&
              row.submitterId === currentUserId
            "
            link
            type="primary"
            @click="openEdit(row.id)"
            v-hasPermi="['jsc:selection:submit']"
          >
            编辑
          </el-button>
          <!-- 【审批】只在这行的状态对应的级别上出现：待主管审批 → 主管审批；待采购审批 → 采购审批 -->
          <el-button
            v-if="tab === 'waitApprove' && row.status === 'WAIT_LEADER'"
            link
            type="primary"
            @click="openDetail(row.id, 'leader')"
            v-hasPermi="['jsc:selection:approve-leader']"
          >
            审批
          </el-button>
          <el-button
            v-if="tab === 'waitApprove' && row.status === 'WAIT_PURCHASER'"
            link
            type="primary"
            @click="openDetail(row.id, 'purchaser')"
            v-hasPermi="['jsc:selection:approve-purchaser']"
          >
            审批
          </el-button>
          <!-- 【查看商品】→ 页内只读详情弹窗（只看不改；审批通过且有 productId 才显示，2026-12-05 改） -->
          <el-button
            v-if="row.status === 'APPROVED' && row.productId"
            link
            type="primary"
            @click="openProduct(row.productId)"
            v-hasPermi="['jsc:product:query']"
          >
            查看商品
          </el-button>
          <!-- 【删除】只删未通过的：提交人删自己 REJECTED 的，或采购审批人清理；删空当前页回退一页 -->
          <el-button
            v-if="row.status === 'REJECTED' && (row.submitterId === currentUserId || canDeleteAnyRejected)"
            link
            type="danger"
            @click="handleDelete(row)"
            v-hasPermi="['jsc:selection:submit']"
          >
            删除
          </el-button>
        </template>
      </el-table-column>
      <template #empty>
        <JscEmptyState :text="JSC_EMPTY_HINT.selection">
          <el-button v-hasPermi="['jsc:selection:submit']" type="primary" @click="formRef?.open()">
            <Icon icon="ep:plus" class="mr-5px" />提交选品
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

  <!-- 提交 / 编辑选品弹窗 -->
  <SelectionForm ref="formRef" @success="refresh" />
  <!-- 查看 / 主管审批 / 采购审批弹窗 -->
  <SelectionDetail ref="detailRef" @success="refresh" />
  <!-- 商品只读详情弹窗 -->
  <ProductDetail ref="productDetailRef" />
</template>

<script setup lang="ts">
import { useRoute } from 'vue-router'
import { dateFormatter } from '@/utils/formatTime'
import { useUserStore } from '@/store/modules/user'
import * as UserApi from '@/api/system/user'
import * as SelectionApi from '@/api/jsc/operation/selection'
import { JSC_PAGE_SIZE } from '@/api/jsc/common/constants'
import { hasPermission } from '@/directives/permission/hasPermi'
import SelectionForm from './SelectionForm.vue'
import SelectionDetail from './SelectionDetail.vue'
import ProductDetail from '../product/ProductDetail.vue'
import ArchiveSelect from '@/views/jsc/components/ArchiveSelect.vue'
import JscNumberCard from '@/views/jsc/components/JscNumberCard.vue'
import JscStatusTag from '@/views/jsc/components/JscStatusTag.vue'
import JscEmptyState from '@/views/jsc/components/JscEmptyState.vue'
import { JSC_EMPTY_HINT } from '@/views/jsc/components/list'
import { JSC_STATUS_MAP } from '@/views/jsc/components/statusMap'
import { formatAmount, formatNumber, formatPercent } from '@/views/jsc/components/format'

/** 运营 > 选品记录：提交选品 → 两级审批（主管 → 采购）→ 通过后自动成为正式商品 */
defineOptions({ name: 'JscOperationSelection' })

const message = useMessage()
const route = useRoute()

/** 有审批权的人默认看“待我审批”，只有提交权的人默认看“我提交的”（03） */
const tab = ref<SelectionApi.JscSelectionTab>(
  hasPermission(['jsc:selection:approve-leader', 'jsc:selection:approve-purchaser'])
    ? 'waitApprove'
    : 'mine'
)
/** 自审通过标记只对持 approve-leader 的人可见、可筛选 */
const canSeeSelfApproved = hasPermission(['jsc:selection:approve-leader'])
/** 分类筛选的下拉要 jsc:category:query（采购、采购助理没有） */
const canQueryCategory = hasPermission(['jsc:category:query'])
/** 未通过记录的清理权：持采购审批权限的人可以删任何 REJECTED 的 */
const canDeleteAnyRejected = hasPermission(['jsc:selection:approve-purchaser'])

const loading = ref(false)
const list = ref<SelectionApi.JscSelectionVO[]>([])
const total = ref(0)
/** 数字卡：待我审批 N 条 */
const waitApproveCount = ref(0)
const userList = ref<UserApi.UserVO[]>([])
const queryParams = reactive({
  pageNo: 1,
  pageSize: JSC_PAGE_SIZE,
  name: undefined as string | undefined,
  projectId: undefined as number | undefined,
  categoryId: undefined as number | undefined,
  submitterId: undefined as number | undefined,
  status: undefined as string | undefined,
  selfApproved: undefined as boolean | undefined,
  submitTime: undefined as string[] | undefined
})
const queryFormRef = ref()

const toPageParams = () => {
  const { submitTime, ...rest } = queryParams
  return {
    ...rest,
    tab: tab.value,
    submitTimeBegin: submitTime?.[0] ? `${submitTime[0]} 00:00:00` : undefined,
    submitTimeEnd: submitTime?.[1] ? `${submitTime[1]} 23:59:59` : undefined
  }
}

const getList = async () => {
  loading.value = true
  try {
    const data = await SelectionApi.getSelectionPage(toPageParams())
    list.value = data.list
    total.value = data.total
  } finally {
    loading.value = false
  }
}

const getCount = async () => {
  const data = await SelectionApi.getSelectionCount()
  waitApproveCount.value = data.waitApprove || 0
}

/** 列表和数字卡一起刷新（审批、提交之后待办数会变） */
const refresh = () => {
  getList()
  getCount()
}

const switchTab = (name: SelectionApi.JscSelectionTab) => {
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

const formRef = ref<InstanceType<typeof SelectionForm>>()
const detailRef = ref<InstanceType<typeof SelectionDetail>>()
const productDetailRef = ref<InstanceType<typeof ProductDetail>>()
/** 当前登录人：审批前提交人本人才能点【编辑】 */
const currentUserId = useUserStore().getUser.id
const openDetail = (id: number, mode: 'view' | 'leader' | 'purchaser') => {
  detailRef.value?.open(id, mode)
}

/** 【编辑】→ 提交弹窗的编辑模式（回填后保存走 updateSelection） */
const openEdit = (id: number) => {
  formRef.value?.open(id)
}

/** 【查看商品】→ 页内只读详情弹窗，不跳路由 */
const openProduct = (productId: number) => {
  productDetailRef.value?.open(productId)
}

/** 【删除】未通过的选品记录；当前页删空且不在第一页时回退一页再刷 */
const handleDelete = async (row: SelectionApi.JscSelectionVO) => {
  await message.confirm('确定删除这条未通过的选品记录？')
  await SelectionApi.deleteSelection(row.id!)
  message.success('删除成功')
  if (list.value.length === 1 && queryParams.pageNo > 1) {
    queryParams.pageNo--
  }
  getList()
}

onMounted(async () => {
  refresh()
  userList.value = await UserApi.getSimpleUserList()
  // 带 ?id=<选品id> 进来（深链：外部链接直达某条选品）：直接打开这条的【查看】弹窗
  const id = Number(route.query.id)
  if (id) {
    openDetail(id, 'view')
  }
})
</script>
