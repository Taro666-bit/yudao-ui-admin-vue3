<template>
  <!-- 左栏（03「整体布局」v1.5；宽 320px）：顶部固定项「待装柜货物」→ 标题 + 新建 → 数字卡 4 个 → 页签 3 个 → 筛选 → 卡片行 -->
  <div class="jsc-vessel-list">
    <!-- 顶部固定项「待装柜货物」（03 v1.5）：选中它 → 右栏是全公司的待装柜清单、不显示页签栏。
         只放两行字：标题 + 摘要（N 仓 · X m³）；清单在右栏全宽显示，这里不放表格（320px 放不下 13 列） -->
    <div
      class="jsc-waiting-entry"
      :class="{ 'is-active': activeKey === 'waiting' }"
      @click="emit('update:activeKey', 'waiting')"
    >
      <div class="flex items-center">
        <Icon icon="ep:boxes" class="mr-6px text-16px" />
        <span class="text-14px font-600">待装柜货物</span>
      </div>
      <div class="text-12px text-gray-500">
        <template v-if="waitingSummary">待装柜 {{ waitingSummary.warehouseCount }} 仓 · {{ formatNumber(waitingSummary.volumeTotal) }} m³</template>
        <template v-else>暂无待装柜货物</template>
      </div>
    </div>

    <div class="mb-12px flex items-center justify-between">
      <span class="text-15px font-600">船讯</span>
      <el-button type="primary" size="small" @click="emit('create')" v-hasPermi="['jsc:vessel:create']">
        <Icon icon="ep:plus" class="mr-3px" />新建船讯
      </el-button>
    </div>

    <!-- 数字卡（03 左侧船讯列表 v1.5.1）：待出运 N 票（= readyCount，和页签同口径）、今日截止 / 已过截止（点击按截止时间筛左栏）、待核对柜（点击跳到有待核对柜子的船讯 → 装柜与核对页签）；
         count 接口失败（后端未就绪 404）时全部显示 0，不影响下面的列表 -->
    <div class="jsc-vessel-list__cards">
      <JscNumberCard label="待出运" :value="counts.ready" tone="primary" :active="tab === 'ready'" @click="switchTab('ready')" />
      <JscNumberCard label="今日截止" :value="counts.todayDeadline" tone="warning" :active="counts.deadlineFilter === 'today'" @click="switchDeadline('today')" />
      <JscNumberCard label="已过截止" :value="counts.overdue" tone="danger" :active="counts.deadlineFilter === 'overdue'" @click="switchDeadline('overdue')" />
      <JscNumberCard label="待核对柜" :value="counts.unchecked" tone="warning" @click="emit('jump-unchecked')" />
    </div>

    <!-- 页签：待装柜（默认）/ 待出运 / 已出运（统一按柜子状态筛） -->
    <el-radio-group v-model="tab" size="small" class="mb-8px w-full" @change="onTabChange">
      <el-radio-button value="waitLoad">待装柜</el-radio-button>
      <el-radio-button value="ready">待出运</el-radio-button>
      <el-radio-button value="departed">已出运</el-radio-button>
    </el-radio-group>

    <!-- 批量出运（03 743 行）：勾 ≥ 2 条且都 NOT_DEPARTED 时，列表上方出现 -->
    <div v-if="canBatchDepart" class="mb-8px">
      <el-button type="primary" size="small" class="w-full" @click="emit('batch-depart', checkedVessels)" v-hasPermi="['jsc:vessel:batch-depart']">
        <Icon icon="ep:promotion" class="mr-3px" />批量出运（{{ checkedVessels.length }}）
      </el-button>
    </div>

    <!-- 筛选：船名航次 / 提单号 / 柜号（一个搜索框）、项目、目的港、日期范围、排序 -->
    <el-form :inline="true" :model="queryParams" size="small" class="jsc-vessel-list__filter" @submit.prevent>
      <el-form-item class="w-full">
        <el-input v-model="queryParams.keyword" placeholder="船名航次 / 提单号 / 柜号" clearable @keyup.enter="handleQuery" @clear="handleQuery" />
      </el-form-item>
      <el-form-item>
        <el-input v-model="queryParams.pod" placeholder="目的港" clearable @keyup.enter="handleQuery" @clear="handleQuery" class="!w-140px" />
      </el-form-item>
      <el-form-item>
        <el-date-picker
          v-model="etdRange"
          type="daterange"
          value-format="YYYY-MM-DD"
          start-placeholder="开船起"
          end-placeholder="开船止"
          size="small"
          class="!w-220px"
          @change="handleQuery"
        />
      </el-form-item>
      <el-form-item class="w-full">
        <el-select v-model="queryParams.sortBy" size="small" class="w-full" @change="handleQuery">
          <el-option label="最近截止时间" value="deadline" />
          <el-option label="开船日" value="etd" />
          <el-option label="创建时间" value="createTime" />
          <el-option label="报关进度" value="customs" />
        </el-select>
      </el-form-item>
    </el-form>

    <!-- 卡片行（一票船一张） -->
    <div v-loading="loading" class="jsc-vessel-list__body">
      <div
        v-for="row in list"
        :key="row.id"
        class="jsc-vessel-card"
        :class="{ 'is-active': row.id === activeKey }"
        @click="emit('update:activeKey', row.id)"
      >
        <!-- 第一行：勾选框 + 船名/航次 + 航程状态标签 -->
        <div class="flex items-center">
          <el-tooltip
            v-if="row.status !== 'NOT_DEPARTED'"
            content="已在途 / 已到港的船讯不能批量出运"
            placement="top"
          >
            <span><el-checkbox :model-value="false" disabled @click.stop /></span>
          </el-tooltip>
          <el-checkbox v-else :model-value="checkedIds.includes(row.id)" @click.stop @change="toggleCheck(row.id)" />
          <span class="ml-4px flex-1 truncate text-14px font-600" :title="row.voyage">{{ row.voyage }}</span>
          <el-tag v-if="row.containerCount === 0" size="small" type="info" class="ml-4">未配柜</el-tag>
          <JscStatusTag domain="vessel" :value="row.status" />
        </div>
        <!-- 第二行：航线（起运港→目的港）· 目的仓（首个 + 数量） -->
        <div class="text-12px text-gray-500">
          {{ row.pol || '-' }} → {{ row.pod || '-' }}
          <span v-if="row.warehouseNames?.length" class="ml-8px">
            {{ row.warehouseNames[0] }}<template v-if="row.warehouseNames.length > 1"> 等{{ row.warehouseNames.length }}个</template>
          </span>
        </div>
        <!-- 第三行：开船日 · 预计到港 · 柜子数 · 提单号（首个 + 数量） -->
        <div class="text-12px text-gray-500">
          开船 {{ row.etd || '-' }} · 到港 {{ row.eta || '-' }} · 柜 {{ row.containerCount }}
          <span v-if="row.blNos?.length" class="ml-6px">{{ shorten(row.blNos[0]) }}<template v-if="row.blNos.length > 1"> 等{{ row.blNos.length }}个</template></span>
        </div>
        <!-- 第四行：截单时间（已过红、48 小时内黄）· 资料缺几项（红字）· 完成度 5 圆点 -->
        <div class="flex items-center gap-8px text-12px">
          <span :class="deadlineClass(row.nearestDeadline)">
            <template v-if="row.nearestDeadline">截单 {{ formatShort(row.nearestDeadline) }}</template>
            <template v-else>截单未填</template>
          </span>
          <span v-if="row.missingCount" class="text-red-500">缺 {{ row.missingCount }} 项</span>
          <span class="ml-auto flex items-center gap-3px">
            <span
              v-for="t in WORKBENCH_TABS"
              :key="t.key"
              class="jsc-dot"
              :class="`jsc-dot--${listDots[row.id]?.[t.key] || 'gray'}`"
            ></span>
          </span>
        </div>
      </div>
      <JscEmptyState v-if="!loading && !list.length" :text="tab === 'ready' && !list.length ? '没有待出运的船讯（柜子全部待出运的才在这里）' : (hasFilter ? JSC_EMPTY_HINT.workbenchFiltered : JSC_EMPTY_HINT.workbench)">
        <el-button v-if="!hasFilter" type="primary" @click="emit('create')" v-hasPermi="['jsc:vessel:create']">新建船讯</el-button>
      </JscEmptyState>
    </div>

    <Pagination
      v-if="total > queryParams.pageSize"
      :total="total"
      v-model:page="queryParams.pageNo"
      v-model:limit="queryParams.pageSize"
      layout="prev, pager, next"
      small
      @pagination="getList"
    />
  </div>
</template>

<script setup lang="ts">
import { formatDate } from '@/utils/formatTime'
import * as VesselApi from '@/api/jsc/shipping/vessel'
import type { JscVesselCountVO, JscVesselListTab, JscVesselSortBy, JscVesselVO } from '@/api/jsc/shipping/vessel'
import JscNumberCard from '@/views/jsc/components/JscNumberCard.vue'
import JscStatusTag from '@/views/jsc/components/JscStatusTag.vue'
import JscEmptyState from '@/views/jsc/components/JscEmptyState.vue'
import { JSC_EMPTY_HINT } from '@/views/jsc/components/list'
import { formatNumber } from '@/views/jsc/components/format'
import { WORKBENCH_TABS, calcDots, type DotMap } from './progress'

/**
 * 左栏（03 v1.5）：顶部固定项「待装柜货物」+ 一票船一张卡片行；统一按柜子状态筛；进页面默认选「待装柜货物」，不自动选船讯；页签内按“最近截止时间”从早到晚，已过的排最前并标红（后端排好）。
 * 卡片行的圆点用列表行上的计数算（containerCount / missingCount / hasAnyLoad 等），不等详情。
 */
defineOptions({ name: 'JscVesselList' })

const props = defineProps<{
  /** 左栏当前选中的键（03 v1.5）：'waiting' = 顶部「待装柜货物」固定项；数字 = 该 id 的船讯 */
  activeKey: number | 'waiting'
  /** 左栏页签（默认 waitLoad） */
  tab?: JscVesselListTab
  /** 「待装柜货物」摘要（仓数 / 体积合计），由右栏清单加载后回传；空 = 暂无 */
  waitingSummary?: { warehouseCount: number; volumeTotal: number }
}>()
const emit = defineEmits<{
  'update:activeKey': [key: number | 'waiting']
  'update:tab': [tab: JscVesselListTab]
  create: []
  'checked-change': [ids: number[]]
  'batch-depart': [rows: JscVesselVO[]]
  loaded: [list: JscVesselVO[]]
  'jump-unchecked': []
}>()

const tab = ref<JscVesselListTab>(props.tab || 'waitLoad')
const loading = ref(false)
const list = ref<JscVesselVO[]>([])
const total = ref(0)
const checkedIds = ref<number[]>([])
const etdRange = ref<string[] | undefined>()
/** 数字卡计数（接口字段 → 卡片名；接口失败时保持 0）；deadlineFilter：当前选中的截止筛（'' = 没选，控制截止卡高亮） */
const counts = reactive({
  ready: 0,
  todayDeadline: 0,
  overdue: 0,
  unchecked: 0,
  deadlineFilter: '' as '' | 'today' | 'overdue'
})

/**
 * 拉数字卡计数。/jsc/vessel/count 后端尚未就绪（404）或任何失败 → 全部归 0、吞掉错误，
 * 绝不让数字卡拖垮左栏列表（getList 里不 await 它）。
 */
const getCounts = async () => {
  try {
    const c: JscVesselCountVO = await VesselApi.getVesselCount()
    counts.ready = c?.readyCount ?? 0
    counts.todayDeadline = c?.todayDeadlineCount ?? 0
    counts.overdue = c?.overdueCount ?? 0
    counts.unchecked = c?.uncheckedCount ?? 0
  } catch {
    counts.ready = 0
    counts.todayDeadline = 0
    counts.overdue = 0
    counts.unchecked = 0
  }
}

const queryParams = reactive({
  pageNo: 1,
  pageSize: 20,
  keyword: '',
  pod: '',
  sortBy: 'deadline' as JscVesselSortBy,
  deadline: undefined as 'today' | 'overdue' | undefined
})

const hasFilter = computed(
  () => !!(queryParams.keyword || queryParams.pod || queryParams.deadline || etdRange.value?.length)
)

const getList = async () => {
  loading.value = true
  try {
    const data = await VesselApi.getVesselPage({
      pageNo: queryParams.pageNo,
      pageSize: queryParams.pageSize,
      tab: tab.value,
      keyword: queryParams.keyword || undefined,
      pod: queryParams.pod || undefined,
      etdBegin: etdRange.value?.[0],
      etdEnd: etdRange.value?.[1],
      sortBy: queryParams.sortBy,
      deadline: queryParams.deadline
    })
    list.value = data.list
    total.value = data.total
    checkedIds.value = []
    emit('loaded', data.list)
  } finally {
    loading.value = false
  }
  // 列表刷完顺手刷数字卡（不 await：count 失败不影响列表）
  getCounts()
}

onMounted(getList)

/** 卡片行上的 5 个圆点：用列表行的字段拼一个最小 progress 事实 */
const listDots = computed<Record<number, DotMap>>(() => {
  const out: Record<number, DotMap> = {}
  list.value.forEach((row) => {
    const waitLoad = row.containerCountWaitLoad || 0
    const ready = row.containerCountReady || 0
    out[row.id] = calcDots({
      vesselId: row.id,
      status: row.status,
      deadlines: {
        // v1.7：圆点只看截单时间，其余四个截止字段不参与，传 null 让意图清楚
        siDeadline: row.siDeadline,
        vgmDeadline: null,
        cyDeadline: null,
        customsDeadline: null,
        openTime: null
      },
      tab1: {
        containerCount: row.containerCount,
        missingBlOrNoCount: 0,
        missingDeadlineCount: row.missingCount,
        allBlAndNoFilled: row.missingCount === 0 && row.containerCount > 0
      },
      tab2: {
        hasLoad: row.hasAnyLoad,
        containerCount: row.containerCount,
        waitLoadCount: waitLoad,
        readyCount: ready,
        frozenCount: 0,
        uncheckedLoadedCount: row.hasAnyLoad ? waitLoad : 0,
        blMissingCount: 0,
        siDiffCount: 0
      },
      tab3: {
        siSubmittedCount: row.siSubmittedCount,
        siNeedResubmitCount: row.siNeedResubmitCount,
        blCount: row.blNos?.length || 0,
        completed: false
      },
      tab4: { status: row.status },
      // 评审 A9：tab5 加了 editingCount（列表行兜底值 0，真值看 get-progress）
      tab5: { feeCount: 0, paidCount: 0, rejectCount: 0, editingCount: 0 },
      archive: { total: 0, uploaded: 0 }
    })
  })
  return out
})

const shorten = (no: string) => (no.length > 8 ? `${no.slice(0, 8)}…` : no)
const formatShort = (d: string) => {
  const day = formatDate(d, 'MM-DD')
  const hm = d.slice(11, 16)
  return `${day} ${hm}`
}
/** 已过红、48 小时内黄 */
const deadlineClass = (d?: string | null) => {
  if (!d) return 'text-gray-400'
  const diff = new Date(d.replace(' ', 'T')).getTime() - Date.now()
  return diff < 0 ? 'text-red-500' : diff < 48 * 3600 * 1000 ? 'text-warning' : ''
}

const handleQuery = () => {
  queryParams.pageNo = 1
  getList()
}
const switchTab = (name: JscVesselListTab) => {
  tab.value = name
  onTabChange()
}
/** 今日截止 / 已过截止卡（2026-12-03 v1.5.1）：先切回「待装柜」页签（这类船讯都在那里），再按截止时间筛左栏，再点一次取消 */
const switchDeadline = (d: 'today' | 'overdue') => {
  if (tab.value !== 'waitLoad') {
    tab.value = 'waitLoad'
    emit('update:tab', 'waitLoad')
  }
  queryParams.deadline = queryParams.deadline === d ? undefined : d
  counts.deadlineFilter = queryParams.deadline || ''
  queryParams.pageNo = 1
  getList()
}
const onTabChange = () => {
  queryParams.deadline = undefined
  counts.deadlineFilter = ''
  emit('update:tab', tab.value)
  handleQuery()
}
const toggleCheck = (id: number) => {
  checkedIds.value = checkedIds.value.includes(id) ? checkedIds.value.filter((x) => x !== id) : [...checkedIds.value, id]
  emit('checked-change', checkedIds.value)
}

/**
 * 批量出运（03 743 行）：勾 ≥ 2 条才显示【批量出运】；
 * 非 NOT_DEPARTED 的行 checkbox 直接 disabled（带 tooltip），勾进来的都是合法行，不做静默过滤。
 */
const checkedVessels = computed(() => list.value.filter((row) => checkedIds.value.includes(row.id)))
const canBatchDepart = computed(() => checkedVessels.value.length >= 2)

/** 待核对柜卡（2026-12-03 v1.5.1）：先切回「待装柜」页签（有待核对柜子的船讯都在那里），取列表里第一个 containerCountWaitLoad > 0 且 hasAnyLoad 的船讯，没有 → undefined */
const findUnchecked = async () => {
  if (tab.value !== 'waitLoad') {
    tab.value = 'waitLoad'
    emit('update:tab', 'waitLoad')
    queryParams.deadline = undefined
    counts.deadlineFilter = ''
    queryParams.pageNo = 1
    await getList()
  }
  return list.value.find((v) => (v.containerCountWaitLoad || 0) > 0 && v.hasAnyLoad)
}

defineExpose({
  getList,
  refresh: getList,
  sortBy: queryParams.sortBy,
  setSortBy: (s: JscVesselSortBy) => {
    queryParams.sortBy = s
    handleQuery()
  },
  switchTab,
  clearDeadline: () => {
    queryParams.deadline = undefined
    counts.deadlineFilter = ''
    handleQuery()
  },
  findUnchecked
})
</script>

<style lang="scss" scoped>
.jsc-vessel-list {
  display: flex;
  flex-direction: column;
  width: 320px;
  min-width: 320px;
  height: 100%;
  padding: 12px;
  border-right: 1px solid var(--el-border-color-light);
  overflow: auto;

  &__cards {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
    margin-bottom: 10px;

    // :deep() 里不能再嵌套 &（sass 会拼成 :deep(.x)__value 这种非法选择器），子组件内部样式拍平写
    // 左栏只有 320px、2 列 grid 每格 ≈140px：组件默认 min-width 220px / 26px 字放不下 → 压小；4 张卡显式等高
    :deep(.jsc-number-card) {
      display: flex;
      min-width: 0;
      min-height: 64px;
      padding: 8px 10px;
      margin-left: 0;
      justify-content: center;
    }

    :deep(.jsc-number-card__label) {
      font-size: 12px;
      white-space: nowrap;
    }

    :deep(.jsc-number-card__value) {
      font-size: 20px;
      line-height: 24px;
    }
  }

  &__filter {
    margin-bottom: 4px;

    :deep(.el-form-item) {
      margin-right: 0;
      margin-bottom: 6px;
    }
  }

  &__body {
    flex: 1;
  }
}

/* 顶部固定项「待装柜货物」：和船讯卡片同款边框/选中态，视觉上是一组 */
.jsc-waiting-entry {
  padding: 8px 10px;
  margin-bottom: 10px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;
  cursor: pointer;
  line-height: 20px;
  transition: background-color 0.15s;

  &:hover {
    background: var(--el-fill-color-light);
  }

  &.is-active {
    border-color: var(--el-color-primary);
    background: var(--el-color-primary-light-9);
  }
}

.jsc-vessel-card {
  padding: 8px 10px;
  margin-bottom: 6px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;
  cursor: pointer;
  line-height: 20px;
  transition: background-color 0.15s;

  &:hover {
    background: var(--el-fill-color-light);
  }

  &.is-active {
    border-color: var(--el-color-primary);
    background: var(--el-color-primary-light-9);
  }
}

/* 完成度圆点：五色只用于状态语义 */
.jsc-dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--el-color-info);

  &--blue {
    background: var(--el-color-primary);
  }
  &--yellow {
    background: var(--el-color-warning);
  }
  &--red {
    background: var(--el-color-danger);
  }
  &--green {
    background: var(--el-color-success);
  }
}
</style>
