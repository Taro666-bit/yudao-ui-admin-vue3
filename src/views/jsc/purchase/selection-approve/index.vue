<template>
  <!-- ① 筛选：品名关键字、项目、状态（多选，默认三级待办）、提交人 -->
  <ContentWrap>
    <el-form
      class="-mb-15px"
      :model="queryParams"
      ref="queryFormRef"
      :inline="true"
      label-width="100px"
    >
      <el-form-item label="品名" prop="name">
        <el-input
          v-model="queryParams.name"
          placeholder="品名关键字，模糊"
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
      <!-- 状态多选：默认勾三级待办（待采购审批 / 待转商品 / 待确认转商品） -->
      <el-form-item label="状态" prop="statuses">
        <el-select
          v-model="queryParams.statuses"
          multiple
          collapse-tags
          collapse-tags-tooltip
          placeholder="默认三级待办"
          clearable
          class="!w-300px"
        >
          <el-option
            v-for="(item, key) in JSC_STATUS_MAP.selection"
            :key="key"
            :label="item[1]"
            :value="key"
          />
        </el-select>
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
      <el-form-item>
        <el-button @click="handleQuery"><Icon icon="ep:search" class="mr-5px" /> 搜索</el-button>
        <el-button @click="resetQuery"><Icon icon="ep:refresh" class="mr-5px" /> 重置</el-button>
        <el-button type="primary" plain @click="formRef?.open()" v-hasPermi="['jsc:selection:submit']">
          <Icon icon="ep:plus" class="mr-5px" /> 新建选品
        </el-button>
      </el-form-item>
    </el-form>
  </ContentWrap>

  <!-- ③ 列表 -->
  <ContentWrap>
    <el-table v-loading="loading" :data="list">
      <el-table-column label="选品编号" prop="no" width="160" />
      <el-table-column label="品名" min-width="160" show-overflow-tooltip prop="name" />
      <el-table-column label="项目" min-width="110" show-overflow-tooltip prop="projectName" />
      <el-table-column label="提交人" prop="submitterName" width="100" />
      <el-table-column label="提交时间" prop="submitTime" width="160" :formatter="dateFormatter" />
      <el-table-column label="分类" min-width="110" show-overflow-tooltip prop="categoryName" />
      <el-table-column label="长×宽×高（厘米）" width="160">
        <template #default="{ row }">
          {{ formatNumber(row.length, 2) }} × {{ formatNumber(row.width, 2) }} ×
          {{ formatNumber(row.height, 2) }}
        </template>
      </el-table-column>
      <el-table-column label="毛利率" width="90" align="right">
        <template #default="{ row }">{{ formatPercent(row.grossMargin) || '-' }}</template>
      </el-table-column>
      <el-table-column label="ROI" width="90" align="right">
        <template #default="{ row }">{{ formatPercent(row.roi) || '-' }}</template>
      </el-table-column>
      <el-table-column label="参考采购价" width="110" align="right">
        <template #default="{ row }">{{ formatAmount(row.refPurchasePrice) || '-' }}</template>
      </el-table-column>
      <el-table-column label="当前步骤" width="120" align="center">
        <template #default="{ row }">
          <JscStatusTag domain="selection" :value="row.status" />
        </template>
      </el-table-column>
      <el-table-column label="操作" width="240" align="center" fixed="right">
        <template #default="{ row }">
          <template v-if="row.status === 'WAIT_PURCHASER'">
            <!-- 提交人本人：按钮在但置灰（后端拦“不能审批自己提交的选品”） -->
            <el-button
              v-if="canApprovePurchaser"
              link
              type="primary"
              :disabled="row.submitterId === currentUserId"
              :title="row.submitterId === currentUserId ? '不能审批自己提交的选品' : undefined"
              @click="openDetail(row.id, 'purchaser')"
            >
              审批
            </el-button>
          </template>
          <el-button
            v-if="row.status === 'WAIT_CONVERT' && canConvert"
            link
            type="primary"
            @click="convertDialogRef?.open(row)"
          >
            转为商品
          </el-button>
          <el-button
            v-if="row.status === 'WAIT_CONFIRM' && canConfirm"
            link
            type="primary"
            @click="confirmDialogRef?.open(row)"
          >
            确认
          </el-button>
          <!-- v1.27：待确认时商品已经建好（预录），给个入口看；要改去商品页点【编辑】 -->
          <el-button
            v-if="row.status === 'WAIT_CONFIRM' && row.productId && canQueryProduct"
            link
            type="primary"
            @click="openProduct(row.productId)"
          >
            查看商品
          </el-button>
          <template v-if="row.status === 'APPROVED'">
            <el-button
              v-if="row.productId && canQueryProduct"
              link
              type="primary"
              @click="openProduct(row.productId)"
            >
              查看商品
            </el-button>
            <!-- 撤销后商品只停用不删、记录退回待转商品；二次确认防手滑 -->
            <el-button v-if="canRevoke" link type="danger" @click="handleRevoke(row)">
              撤销转商品
            </el-button>
          </template>
          <el-button link type="primary" @click="openDetail(row.id, 'view')">详情</el-button>
        </template>
      </el-table-column>
      <template #empty>
        <JscEmptyState :text="JSC_EMPTY_HINT.selection">
          <el-button v-hasPermi="['jsc:selection:submit']" type="primary" @click="formRef?.open()">
            <Icon icon="ep:plus" class="mr-5px" />新建选品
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

  <!-- 提交 / 编辑选品弹窗（复用运营页的提交表单，API 同一套） -->
  <SelectionForm ref="formRef" @success="getList" />
  <!-- 查看 / 采购审批弹窗（复用运营页的详情组件） -->
  <SelectionDetail ref="detailRef" @success="getList" />
  <!-- 转为商品弹窗 -->
  <ConvertDialog ref="convertDialogRef" @success="getList" />
  <!-- 确认转商品弹窗 -->
  <ConfirmDialog ref="confirmDialogRef" @success="getList" />
  <!-- 商品只读详情弹窗 -->
  <ProductDetail ref="productDetailRef" />
</template>

<script setup lang="ts">
import { dateFormatter } from '@/utils/formatTime'
import { useUserStore } from '@/store/modules/user'
import * as UserApi from '@/api/system/user'
import * as SelectionApi from '@/api/jsc/operation/selection'
import type { JscSelectionVO } from '@/api/jsc/operation/selection'
import { JSC_PAGE_SIZE } from '@/api/jsc/common/constants'
import { checkPermi } from '@/utils/permission'
import SelectionForm from '@/views/jsc/operation/selection/SelectionForm.vue'
import SelectionDetail from '@/views/jsc/operation/selection/SelectionDetail.vue'
import ProductDetail from '@/views/jsc/operation/product/ProductDetail.vue'
import ConvertDialog from './ConvertDialog.vue'
import ConfirmDialog from './ConfirmDialog.vue'
import ArchiveSelect from '@/views/jsc/components/ArchiveSelect.vue'
import JscStatusTag from '@/views/jsc/components/JscStatusTag.vue'
import JscEmptyState from '@/views/jsc/components/JscEmptyState.vue'
import { JSC_EMPTY_HINT } from '@/views/jsc/components/list'
import { JSC_STATUS_MAP } from '@/views/jsc/components/statusMap'
import { formatAmount, formatNumber, formatPercent } from '@/views/jsc/components/format'

/** 采购 > 选品审批：待采购审批 → 通过/不通过；待转商品 → 转为商品；待确认转商品 → 主管确认；已转 → 查看 / 撤销 */
defineOptions({ name: 'JscPurchaseSelectionApprove' })

const message = useMessage()

/** 权限集中算一次（动态列里不用 v-hasPermi：指令会把按钮整个移掉，布局跳动） */
const canApprovePurchaser = checkPermi(['jsc:selection:approve-purchaser'])
const canConvert = checkPermi(['jsc:selection:convert'])
const canConfirm = checkPermi(['jsc:selection:confirm'])
const canRevoke = checkPermi(['jsc:selection:revoke'])
const canQueryProduct = checkPermi(['jsc:product:query'])
/** 当前登录人：采购审批提交人本人置灰（后端同样会拦） */
const currentUserId = useUserStore().getUser.id

/** 状态筛选默认勾三级待办；清空 = 全部状态 */
const DEFAULT_STATUSES = ['WAIT_PURCHASER', 'WAIT_CONVERT', 'WAIT_CONFIRM']

const loading = ref(false)
const list = ref<JscSelectionVO[]>([])
const total = ref(0)
const userList = ref<UserApi.UserVO[]>([])
const queryParams = reactive({
  pageNo: 1,
  pageSize: JSC_PAGE_SIZE,
  name: undefined as string | undefined,
  projectId: undefined as number | undefined,
  statuses: [...DEFAULT_STATUSES] as string[],
  submitterId: undefined as number | undefined
})
const queryFormRef = ref()

const getList = async () => {
  loading.value = true
  try {
    // statuses 后端收 List<String>：逗号分隔传（qs 数组序列化成 statuses[0]，Spring 也认，逗号串更稳）
    const data = await SelectionApi.getSelectionPage({
      ...queryParams,
      statuses: queryParams.statuses.length ? queryParams.statuses.join(',') : undefined
    })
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
  queryParams.statuses = [...DEFAULT_STATUSES]
  handleQuery()
}

const formRef = ref<InstanceType<typeof SelectionForm>>()
const detailRef = ref<InstanceType<typeof SelectionDetail>>()
const convertDialogRef = ref<InstanceType<typeof ConvertDialog>>()
const confirmDialogRef = ref<InstanceType<typeof ConfirmDialog>>()
const productDetailRef = ref<InstanceType<typeof ProductDetail>>()

const openDetail = (id: number, mode: 'view' | 'purchaser') => {
  detailRef.value?.open(id, mode)
}

/** 【查看商品】→ 页内只读详情弹窗，不跳路由 */
const openProduct = (productId: number) => {
  productDetailRef.value?.open(productId)
}

/** 【撤销转商品】→ 二次确认 → 撤销（商品只停用不删）；不满足条件由后端拦并提示 */
const handleRevoke = async (row: JscSelectionVO) => {
  await message.confirm(`确定撤销「${row.name}」的转商品？商品会停用（不删除），选品退回待转商品。`)
  await SelectionApi.revokeSelectionConvert(row.id!)
  message.success('已撤销，选品退回待转商品')
  getList()
}

onMounted(async () => {
  getList()
  userList.value = await UserApi.getSimpleUserList()
})
</script>
