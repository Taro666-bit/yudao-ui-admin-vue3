<template>
  <div>
    <!-- 详情单页闭环模式 -->
    <SimpleDetail
      v-if="activeDetailId"
      :vessel-id="activeDetailId"
      @back="closeDetail"
      @changed="loadSummary"
    />

    <!-- 列表模式 -->
    <template v-else>
      <!-- 顶部 5 张纯业务预警卡（方案 A） -->
      <div class="alert-cards mb-14px">
        <div class="acard acard--warn" @click="goWaitingStagnant">
          <div class="acard__label">① 滞留待装</div>
          <div class="acard__val">{{ summary.stagnantCount }}</div>
          <div class="acard__hint">出货超 7 天未装柜 → 去查看</div>
        </div>

        <div
          class="acard acard--danger"
          :class="{ 'is-active': query.alertType === 'siWarn' }"
          @click="toggleAlert('siWarn')"
        >
          <div class="acard__label">② 截单预警</div>
          <div class="acard__val">{{ summary.siWarnCount }}</div>
          <div class="acard__hint">距截单 ≤3 天/逾期未截单</div>
        </div>

        <div
          class="acard acard--danger"
          :class="{ 'is-active': query.alertType === 'overdueDepart' }"
          @click="toggleAlert('overdueDepart')"
        >
          <div class="acard__label">③ 逾期未出运</div>
          <div class="acard__val">{{ summary.overdueDepartCount }}</div>
          <div class="acard__hint">已过预计开船日</div>
        </div>

        <div
          class="acard acard--danger"
          :class="{ 'is-active': query.alertType === 'clearanceWarn' }"
          @click="toggleAlert('clearanceWarn')"
        >
          <div class="acard__label">④ 清关待发</div>
          <div class="acard__val">{{ summary.clearanceWarnCount }}</div>
          <div class="acard__hint">距到港 ≤15 天未发放行单</div>
        </div>

        <div
          class="acard acard--danger"
          :class="{ 'is-active': query.alertType === 'overdueArrive' }"
          @click="toggleAlert('overdueArrive')"
        >
          <div class="acard__label">⑤ 逾期未到港</div>
          <div class="acard__val">{{ summary.overdueArriveCount }}</div>
          <div class="acard__hint">已过预计到港日</div>
        </div>
      </div>

      <!-- 筛选栏 -->
      <ContentWrap>
        <div class="flex flex-wrap items-center gap-12px">
          <div class="flex items-center gap-8px text-13px">
            <span class="text-gray-500">关键词</span>
            <el-input
              v-model="query.keyword"
              clearable
              placeholder="船名/航次 / 目的国 / SKU / 柜号 / 报关单号"
              class="!w-280px"
              @keyup.enter="handleSearch"
              @clear="handleSearch"
            />
          </div>

          <div class="flex items-center gap-8px text-13px">
            <span class="text-gray-500">清关公司</span>
            <el-select
              v-model="clearanceSelectVal"
              clearable
              filterable
              placeholder="全部"
              class="!w-210px"
              @change="handleClearanceFilterChange"
            >
              <el-option label="全部" value="all" />
              <el-option label="仅看未指定清关公司" value="missing" />
              <el-option
                v-for="sp in providerOptions"
                :key="sp.id"
                :label="sp.name"
                :value="`sp:${sp.id}`"
              />
            </el-select>
          </div>

          <el-button type="primary" plain @click="handleSearch">查询</el-button>
          <el-button @click="resetFilter">重置</el-button>

          <el-button
            v-if="canCreate"
            type="primary"
            class="!ml-auto"
            @click="openCreateVessel"
          >
            <Icon icon="ep:plus" class="mr-4px" />新建出运
          </el-button>
        </div>
      </ContentWrap>

      <!-- 状态页签 + 列表 -->
      <ContentWrap>
        <el-tabs v-model="query.tab" class="-mt-4px" @tab-change="onTabChange">
          <el-tab-pane name="waitLoad">
            <template #label>
              待装柜 <el-badge :value="summary.waitLoadTabCount" type="info" class="ml-4px" />
            </template>
          </el-tab-pane>
          <el-tab-pane name="ready">
            <template #label>
              待出运 <el-badge :value="summary.readyTabCount" type="warning" class="ml-4px" />
            </template>
          </el-tab-pane>
          <el-tab-pane name="inTransit">
            <template #label>
              在途 <el-badge :value="summary.inTransitTabCount" type="primary" class="ml-4px" />
            </template>
          </el-tab-pane>
          <el-tab-pane name="arrived">
            <template #label>
              已到港 <el-badge :value="summary.arrivedTabCount" type="primary" class="ml-4px" />
            </template>
          </el-tab-pane>
          <el-tab-pane name="completed">
            <template #label>
              已到仓 <el-badge :value="summary.completedTabCount" type="success" class="ml-4px" />
            </template>
          </el-tab-pane>
          <el-tab-pane name="all">
            <template #label>
              全部 <el-badge :value="summary.allTabCount" type="info" class="ml-4px" />
            </template>
          </el-tab-pane>
        </el-tabs>

        <div class="mb-10px flex items-center justify-between text-12px text-gray-400">
          <span>
            点击顶部预警卡或状态页签可快速筛选；点「进入详情」查看完整单页闭环（加柜 → 装柜 → 排序 → 发清单 → 核对 → 出运 → 清关 → 到港 → 到仓；报关单在详情页随时可补）。
          </span>
          <el-tag
            v-if="query.alertType"
            closable
            size="small"
            type="danger"
            @close="toggleAlert(query.alertType)"
          >
            当前预警筛选：{{ ALERT_LABELS[query.alertType] }}
          </el-tag>
        </div>

        <el-table v-loading="loading" :data="list" border size="small">
          <el-table-column label="船名 / 航次" min-width="190">
            <template #default="{ row }">
              <el-button link type="primary" class="!font-600 !p-0" @click="openDetail(row.id)">
                {{ row.voyage }}
              </el-button>
              <div class="text-12px text-gray-400 mt-2px">
                {{ row.containerSummary || (row.containerCount === 0 ? '新建待加柜' : `${row.containerCount} 柜`) }}
              </div>
            </template>
          </el-table-column>

          <el-table-column label="目的国 · 目的港 / 清关公司" min-width="180">
            <template #default="{ row }">
              <div>{{ row.destCountryLabel || row.destCountry }} · {{ row.pod || '-' }}</div>
              <div class="text-12px mt-2px">
                <span class="text-gray-400">清关：</span>
                <span v-if="row.clearanceProviderName" class="text-gray-600">{{ row.clearanceProviderName }}</span>
                <span
                  v-else
                  :class="row.clearanceWarn ? 'text-red-500 font-600' : 'text-gray-400'"
                >
                  {{ row.clearanceWarn ? '未指定！' : '未指定' }}
                </span>
              </div>
            </template>
          </el-table-column>

          <el-table-column label="截单 / 开船 / 到港" min-width="175">
            <template #default="{ row }">
              <div
                v-if="row.status === 'NOT_DEPARTED' && row.siDeadline"
                class="text-12px"
                :class="row.siDone ? 'text-gray-400' : row.siWarn ? 'text-orange-500 font-500' : 'text-gray-500'"
              >
                截单 {{ fmtShortDate(row.siDeadline) }}
                <span v-if="row.siDone" class="text-green-600 ml-2px">✓</span>
                <span v-else-if="row.siDaysLeft != null">
                  （{{ row.siDaysLeft < 0 ? `逾期${-row.siDaysLeft}天` : row.siDaysLeft === 0 ? '今天' : `剩${row.siDaysLeft}天` }}）
                </span>
              </div>
              <div class="text-12px mt-2px">
                <span :class="row.overdueDepart ? 'text-red-500 font-600' : 'text-gray-500'">
                  船 {{ fmtShortDate(row.actualEtd || row.etd) || '-' }}{{ row.actualEtd ? '(实)' : '' }}
                </span>
                <span class="mx-4px text-gray-300">/</span>
                <span :class="row.overdueArrive ? 'text-red-500 font-600' : row.clearanceWarn ? 'text-orange-500' : 'text-gray-500'">
                  港 {{ fmtShortDate(row.arrivedDate || row.eta) || '-' }}
                </span>
              </div>
            </template>
          </el-table-column>

          <el-table-column label="柜 · 实装 / 计划" width="150" align="right">
            <template #default="{ row }">
              <span v-if="row.containerCount === 0" class="text-12px text-gray-400">还没加柜子</span>
              <span v-else class="font-mono text-12px">
                {{ row.containerCount }} 柜 · {{ fmtInt(row.actualQtyTotal) }} / {{ fmtInt(row.planQtyTotal) }} 件
              </span>
            </template>
          </el-table-column>

          <el-table-column label="截单 / 清关提醒" width="165" align="center">
            <template #default="{ row }">
              <template v-if="row.status === 'NOT_DEPARTED'">
                <el-tag v-if="row.siDone" size="small" type="success">已截单 ✓</el-tag>
                <el-tag
                  v-else-if="row.siWarn"
                  size="small"
                  :type="(row.siDaysLeft ?? 0) <= 0 ? 'danger' : 'warning'"
                >
                  未截单 · {{ (row.siDaysLeft ?? 0) < 0 ? `逾期${-(row.siDaysLeft ?? 0)}天` : row.siDaysLeft === 0 ? '今天' : `剩${row.siDaysLeft}天` }}
                </el-tag>
                <span v-else class="text-12px text-gray-400">
                  {{ row.siDeadline ? '未到截单期' : '未填截单日' }}
                </span>
                <div v-if="row.overdueDepart" class="text-11px text-red-500 mt-2px">已过预计开船日</div>
              </template>
              <template v-else>
                <el-tag v-if="row.clearanceSent" size="small" type="success">清关已发 ✓</el-tag>
                <el-tag
                  v-else-if="row.clearanceWarn"
                  size="small"
                  :type="(row.daysToEta ?? 0) <= 0 ? 'danger' : 'warning'"
                >
                  清关未发 · {{ (row.daysToEta ?? 0) <= 0 ? '急' : `剩${row.daysToEta}天` }}
                </el-tag>
                <span v-else class="text-12px text-gray-400">
                  {{ row.daysToEta != null ? `距到港 ${row.daysToEta} 天` : '待清关' }}
                </span>
              </template>
            </template>
          </el-table-column>

          <el-table-column label="航程" width="106" align="center">
            <template #default="{ row }">
              <el-tag size="small" :type="DISPLAY_STATUS_META[row.displayStatus]?.type || 'info'">
                {{ DISPLAY_STATUS_META[row.displayStatus]?.label || row.displayStatus }}
              </el-tag>
              <div v-if="row.overdueArrive" class="text-11px text-red-500 mt-2px">逾期未到港</div>
            </template>
          </el-table-column>

          <el-table-column label="费用合计" width="120" align="right">
            <template #default="{ row }">
              <span v-if="row.feeCount > 0" class="font-mono">¥{{ fmtMoney(row.feeTotalRmb) }}</span>
              <span v-else class="text-gray-400">—</span>
            </template>
          </el-table-column>

          <el-table-column label="操作" width="190" fixed="right">
            <template #default="{ row }">
              <el-button link type="primary" size="small" @click="openDetail(row.id)">
                进入详情
              </el-button>
              <el-button
                v-if="canUpdate && row.status === 'IN_TRANSIT' && !row.clearanceSent"
                link
                type="warning"
                size="small"
                @click="openQuickClearance(row)"
              >
                处理清关
              </el-button>
              <el-button
                v-if="canDepart && row.status === 'IN_TRANSIT'"
                link
                type="primary"
                size="small"
                @click="openQuickVoyageDate('arrived', row)"
              >
                标记到港
              </el-button>
              <el-button
                v-if="canDepart && row.status === 'ARRIVED'"
                link
                type="success"
                size="small"
                @click="openQuickVoyageDate('completed', row)"
              >
                标记到仓
              </el-button>
              <el-button
                v-if="canUpdate && row.status === 'NOT_DEPARTED' && row.containerCount === 0"
                link
                type="danger"
                size="small"
                @click="handleDeleteVessel(row)"
              >
                删除
              </el-button>
            </template>
          </el-table-column>
        </el-table>

        <Pagination
          v-model:page="query.pageNo"
          v-model:limit="query.pageSize"
          :total="total"
          @pagination="loadPage"
        />
      </ContentWrap>
    </template>

    <VesselCreateDialog ref="createDialogRef" @success="onCreated" />
    <ClearanceSendDialog ref="clearanceDialogRef" @success="refreshAll" />
    <VoyageDateDialog ref="voyageDateRef" @success="refreshAll" />
  </div>
</template>

<script setup lang="ts">
import { ElMessageBox } from 'element-plus'
import { checkPermi } from '@/utils/permission'
import * as SimpleApi from '@/api/jsc/shipping/simple'
import type {
  SimpleVesselListRowVO,
  SimpleVesselSummaryRespVO
} from '@/api/jsc/shipping/simple'
import { getSimpleServiceProviderList, type JscServiceProviderVO } from '@/api/jsc/basedata/service-provider'
import SimpleDetail from './SimpleDetail.vue'
import VesselCreateDialog from './dialogs/VesselCreateDialog.vue'
import ClearanceSendDialog from './dialogs/ClearanceSendDialog.vue'
import VoyageDateDialog from './dialogs/VoyageDateDialog.vue'
import { DISPLAY_STATUS_META, fmtInt, fmtMoney, fmtShortDate } from './simpleHelpers'

defineOptions({ name: 'JscShippingSimple' })

const ALERT_LABELS: Record<string, string> = {
  siWarn: '截单预警',
  overdueDepart: '逾期未出运',
  clearanceWarn: '清关待发',
  overdueArrive: '逾期未到港'
}

const route = useRoute()
const router = useRouter()
const message = useMessage()

const canCreate = checkPermi(['jsc:simple-shipping:create'])
const canUpdate = checkPermi(['jsc:simple-shipping:update'])
const canDepart = checkPermi(['jsc:simple-shipping:depart'])

const activeDetailId = ref<number | null>(null)
const loading = ref(false)
const total = ref(0)
const list = ref<SimpleVesselListRowVO[]>([])
const providerOptions = ref<JscServiceProviderVO[]>([])
const clearanceSelectVal = ref('all')

const summary = ref<SimpleVesselSummaryRespVO>({
  stagnantCount: 0,
  siWarnCount: 0,
  overdueDepartCount: 0,
  clearanceWarnCount: 0,
  overdueArriveCount: 0,
  waitLoadTabCount: 0,
  readyTabCount: 0,
  inTransitTabCount: 0,
  arrivedTabCount: 0,
  completedTabCount: 0,
  allTabCount: 0
})

const query = reactive<{
  pageNo: number
  pageSize: number
  tab: string
  alertType: '' | 'siWarn' | 'overdueDepart' | 'clearanceWarn' | 'overdueArrive'
  keyword: string
  clearanceFilter: '' | 'all' | 'missing' | 'assigned'
  clearanceProviderId?: number
}>({
  pageNo: 1,
  pageSize: 20,
  tab: 'all',
  alertType: '',
  keyword: '',
  clearanceFilter: 'all',
  clearanceProviderId: undefined
})

const createDialogRef = ref<InstanceType<typeof VesselCreateDialog>>()
const clearanceDialogRef = ref<InstanceType<typeof ClearanceSendDialog>>()
const voyageDateRef = ref<InstanceType<typeof VoyageDateDialog>>()

const loadProviders = async () => {
  try {
    providerOptions.value = await getSimpleServiceProviderList()
  } catch {
    providerOptions.value = []
  }
}

const loadSummary = async () => {
  try {
    summary.value = await SimpleApi.getSimpleSummary()
  } catch {
    // 忽略
  }
}

const loadPage = async () => {
  loading.value = true
  try {
    const resp = await SimpleApi.getSimpleVesselPage({
      pageNo: query.pageNo,
      pageSize: query.pageSize,
      tab: query.tab,
      alertType: query.alertType || undefined,
      keyword: query.keyword.trim() || undefined,
      clearanceFilter: query.clearanceFilter === 'missing' ? 'missing' : undefined,
      clearanceProviderId: query.clearanceProviderId
    })
    list.value = resp.list || []
    total.value = resp.total || 0
  } finally {
    loading.value = false
  }
}

const refreshAll = async () => {
  await Promise.all([loadSummary(), loadPage()])
}

const handleSearch = () => {
  query.pageNo = 1
  loadPage()
}

const onTabChange = () => {
  query.alertType = ''
  query.pageNo = 1
  loadPage()
}

const toggleAlert = (type: 'siWarn' | 'overdueDepart' | 'clearanceWarn' | 'overdueArrive') => {
  if (query.alertType === type) {
    query.alertType = ''
  } else {
    query.alertType = type
    query.tab = 'all'
  }
  query.pageNo = 1
  loadPage()
}

const goWaitingStagnant = () => {
  router.push({ path: '/jsc/shipping/waiting-cargo', query: { onlyStagnant: '1' } })
}

const handleClearanceFilterChange = (val: string) => {
  if (!val || val === 'all') {
    query.clearanceFilter = 'all'
    query.clearanceProviderId = undefined
  } else if (val === 'missing') {
    query.clearanceFilter = 'missing'
    query.clearanceProviderId = undefined
  } else if (val.startsWith('sp:')) {
    query.clearanceFilter = 'all'
    query.clearanceProviderId = Number(val.slice(3))
  }
  query.pageNo = 1
  loadPage()
}

const resetFilter = () => {
  query.keyword = ''
  query.alertType = ''
  query.tab = 'all'
  query.clearanceFilter = 'all'
  query.clearanceProviderId = undefined
  clearanceSelectVal.value = 'all'
  query.pageNo = 1
  loadPage()
}

const openDetail = (id: number) => {
  activeDetailId.value = id
}

const closeDetail = () => {
  activeDetailId.value = null
  if (route.query.detailId) {
    router.replace({ path: route.path })
  }
  refreshAll()
}

const openCreateVessel = () => {
  createDialogRef.value?.openCreate()
}

const onCreated = (vesselId: number) => {
  loadSummary()
  activeDetailId.value = vesselId
}

const openQuickClearance = (row: SimpleVesselListRowVO) => {
  clearanceDialogRef.value?.open({
    vesselId: row.id,
    voyage: row.voyage,
    clearanceProviderId: row.clearanceProviderId
  })
}

const openQuickVoyageDate = (m: 'arrived' | 'completed', row: SimpleVesselListRowVO) => {
  voyageDateRef.value?.open(m, row.id, row.voyage)
}

const handleDeleteVessel = async (row: SimpleVesselListRowVO) => {
  await ElMessageBox.confirm(`确认删除未装柜的简版出运单「${row.voyage}」？`, '删除出运单', {
    type: 'warning'
  })
  await SimpleApi.deleteSimpleVessel(row.id)
  message.success('已删除出运单')
  refreshAll()
}

const syncDetailFromRoute = () => {
  const idStr = route.query.detailId
  if (typeof idStr === 'string' && /^\d+$/.test(idStr)) {
    activeDetailId.value = Number(idStr)
  }
}

watch(
  () => route.query.detailId,
  () => syncDetailFromRoute()
)

onMounted(() => {
  syncDetailFromRoute()
  loadProviders()
  refreshAll()
})

onActivated(() => {
  syncDetailFromRoute()
  if (!activeDetailId.value) refreshAll()
})
</script>

<style scoped lang="scss">
.alert-cards {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 12px;

  @media (max-width: 1120px) {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
.acard {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 12px 14px;
  border-radius: 6px;
  border: 1px solid var(--el-border-color-light);
  border-left: 4px solid var(--el-color-warning);
  background: var(--el-bg-color-overlay);
  cursor: pointer;
  user-select: none;
  transition: border-color 0.15s, box-shadow 0.15s;

  &:hover {
    box-shadow: 0 2px 10px rgb(0 0 0 / 8%);
  }

  &.is-active {
    border-color: var(--el-color-primary);
    box-shadow: 0 0 0 2px var(--el-color-primary-light-8);
  }

  &--danger {
    border-left-color: var(--el-color-danger);
  }

  &__label {
    font-size: 13px;
    color: var(--el-text-color-secondary);
  }
  &__val {
    font-size: 24px;
    font-weight: 600;
    line-height: 1.25;
    color: var(--el-text-color-primary);
  }
  &__hint {
    font-size: 11px;
    color: var(--el-text-color-placeholder);
  }
}
</style>
