<template>
  <div v-if="vessel">
    <!-- 页头：数字卡 + 右上角【新建费用】（03 的 787～799 行：数字卡 → 页签 → 费用一览 → 明细） -->
    <ContentWrap>
      <div class="flex items-center">
        <div class="flex flex-1 flex-wrap gap-14px">
          <!-- 评审 A9 / 取舍 15：数字 = tab5（editingCount / rejectCount / feeCount / paidCount），不再 page 首页自己数 -->
          <JscNumberCard
            label="待确认"
            :value="pendingCount"
            tone="warning"
            tip="录费用中和被退回的费用单"
            :active="tab === 'EDITING'"
            @click="switchTab('EDITING')"
          />
          <JscNumberCard
            label="待付款"
            :value="toPayCount"
            tone="warning"
            :active="tab === 'CONFIRMED'"
            @click="switchTab('CONFIRMED')"
          />
        </div>
        <!-- 页签⑤的【新建费用】：默认关联当前船讯（03 的 909 行），有 create 权限才显示 -->
        <el-button v-if="canCreate" type="primary" plain @click="openCreate">
          <Icon icon="ep:plus" class="mr-3px" />新建费用
        </el-button>
      </div>
    </ContentWrap>

    <!-- 页签（待付款 / 录费用中 / 被退回 / 已付款 / 全部）；评审 A10：单 status 页签真分页，“待确认”卡片 → 切“录费用中” -->
    <ContentWrap>
      <el-tabs v-model="tab" class="-mb-15px" @tab-change="onTabChange">
        <el-tab-pane label="待付款" name="CONFIRMED" />
        <el-tab-pane label="录费用中" name="EDITING" />
        <el-tab-pane label="被退回" name="REJECTED" />
        <el-tab-pane label="已付款" name="PAID" />
        <el-tab-pane label="全部" name="all" />
      </el-tabs>
    </ContentWrap>

    <!-- 费用一览（一行一张费用单；点【查看明细】展开明细弹窗） -->
    <ContentWrap>
      <JscFeeTable :list="list" :loading="loading" @detail="openDetail" @edit="openEdit" />
      <Pagination :total="total" v-model:page="pageNo" v-model:limit="pageSize" @pagination="getList" />
    </ContentWrap>

    <!-- 新建 / 补录费用（960px；关联默认当前船讯、锁定） -->
    <JscFeeForm ref="feeFormRef" :default-vessel-id="vessel.id" vessel-locked @success="refreshAll" />
    <!-- 明细弹窗 -->
    <JscFeeDetailDialog ref="feeDetailRef" />
  </div>
  <ContentWrap v-else>
    <JscEmptyState :text="JSC_EMPTY_HINT.noVessel" />
  </ContentWrap>
</template>

<script setup lang="ts">
import * as FeeApi from '@/api/jsc/finance/logistics-fee'
import type { JscLogisticsFeePageRowVO } from '@/api/jsc/finance/logistics-fee'
import type { JscVesselDetailVO } from '@/api/jsc/shipping/vessel'
import { checkPermi } from '@/utils/permission'
import JscNumberCard from '@/views/jsc/components/JscNumberCard.vue'
import JscEmptyState from '@/views/jsc/components/JscEmptyState.vue'
import JscFeeTable from '@/views/jsc/components/JscFeeTable.vue'
import JscFeeForm from '@/views/jsc/components/JscFeeForm.vue'
import JscFeeDetailDialog from '@/views/jsc/components/JscFeeDetailDialog.vue'
import { JSC_EMPTY_HINT } from '@/views/jsc/components/list'

/** 页签 ⑤ 费用（03 的 787～799 行）：物流录费用 → 确认转财务；回填在财务「物流费用付款」页。
 *  船讯从工作台壳的 provide('jscVessel') 注入（壳不动：本步只接 FeePanel 的数据流，§2 必读材料），
 *  费用单变更后调 provide('jscRefreshVessel') 让壳重取船讯（页签⑤圆点用 tab5）。
 *  评审 A9 / A10：数字卡改用 tab5（editingCount 后端正在加，取舍 15）：
 *    待确认 = editingCount + rejectCount（张）、待付款 = feeCount − paidCount − rejectCount − editingCount（张）；
 *  分页改真分页：单 status 页签直接传 pageNo / pageSize，“全部”不传 status，去掉 pending 假页签。 */
defineOptions({ name: 'JscFeePanel' })

const vessel = inject<Readonly<Ref<JscVesselDetailVO | null>>>('jscVessel', ref(null))
const refreshVessel = inject<() => Promise<void>>('jscRefreshVessel', async () => {})
const emit = defineEmits<{ refresh: [] }>()

const canCreate = checkPermi(['jsc:logistics-fee:create'])
const canQuery = checkPermi(['jsc:logistics-fee:query'])

// ======================== 数字卡（tab5：feeCount / paidCount / rejectCount / editingCount，§3.5） ========================
const pendingCount = computed(() => {
  const tab5 = vessel.value?.progress?.tab5
  if (!tab5) return 0
  return Math.max(0, Number(tab5.editingCount ?? 0) + Number(tab5.rejectCount ?? 0))
})
/** 待付款 = 未作废张数 − 已付 − 被退回 − 录费用中 = CONFIRMED 的张数 */
const toPayCount = computed(() => {
  const tab5 = vessel.value?.progress?.tab5
  if (!tab5) return 0
  return Math.max(
    0,
    Number(tab5.feeCount ?? 0) -
      Number(tab5.paidCount ?? 0) -
      Number(tab5.rejectCount ?? 0) -
      Number(tab5.editingCount ?? 0)
  )
})

// ======================== 页签 / 列表（真分页，评审 A10） ========================
const tab = ref<'CONFIRMED' | 'EDITING' | 'REJECTED' | 'PAID' | 'all'>('CONFIRMED')
const loading = ref(false)
const list = ref<JscLogisticsFeePageRowVO[]>([])
const total = ref(0)
const pageNo = ref(1)
const pageSize = ref(20)

const onTabChange = () => {
  pageNo.value = 1
  getList()
}

const switchTab = (name: typeof tab.value) => {
  tab.value = name
  onTabChange()
}

const getList = async () => {
  const v = vessel.value
  if (!v || !canQuery) return
  loading.value = true
  try {
    const data = await FeeApi.getLogisticsFeePage({
      pageNo: pageNo.value,
      pageSize: pageSize.value,
      vesselId: v.id,
      status: tab.value === 'all' ? undefined : tab.value
    })
    list.value = data.list || []
    total.value = data.total
  } finally {
    loading.value = false
  }
}

const refreshAll = async () => {
  await getList()
  await refreshVessel()
  emit('refresh')
}

// ======================== 操作 ========================
const feeFormRef = ref<InstanceType<typeof JscFeeForm>>()
const feeDetailRef = ref<InstanceType<typeof JscFeeDetailDialog>>()

const openCreate = () => {
  if (!vessel.value) return
  feeFormRef.value?.open()
}

const openEdit = (row: JscLogisticsFeePageRowVO) => {
  feeFormRef.value?.open({ row })
}

const openDetail = (row: JscLogisticsFeePageRowVO) => {
  feeDetailRef.value?.open(row.id)
}

watch(
  () => vessel.value?.id,
  () => {
    if (vessel.value) getList()
  },
  { immediate: true }
)
</script>
