<template>
  <!-- 出运工作台（03）：左栏 320px 船讯列表 → 右栏 摘要条 + 5 个页签（圆点可点切页签）+ 当前页签内容 -->
  <div class="jsc-workbench">
    <div class="jsc-workbench__left">
      <VesselList
        ref="listRef"
        v-model:active-key="activeKey"
        v-model:tab="listTab"
        :waiting-summary="waitingSummary"
        @create="openVesselForm()"
        @checked-change="(ids) => (checkedIds = ids)"
        @batch-depart="onBatchDepart"
        @loaded="onListLoaded"
        @jump-unchecked="jumpToUnchecked"
      />
    </div>

    <div class="jsc-workbench__right">
      <!-- 左栏选「待装柜货物」→ 右栏全宽清单，不显示摘要条和页签栏（03 v1.5） -->
      <WaitingCargoPanel v-if="activeKey === 'waiting'" @loaded="waitingSummary = $event" @create-vessel="openVesselForm()" />

      <template v-else>
      <VesselSummaryBar :vessel="vessel" @edit="openVesselForm(vessel!)" />

      <!-- 已出运只读横幅（03 v1.5）：航程状态 ≠ 未出运时出黄色横幅，各页签写操作按钮按 vessel.editable 隐藏 -->
      <ContentWrap v-if="vessel && vessel.status !== 'NOT_DEPARTED'" class="!mb-0 !mt-10px">
        <el-alert type="warning" :closable="false" show-icon title="这条船已出运，所有页签只读" />
      </ContentWrap>

      <!-- 5 个页签 + 完成度圆点；点圆点切到那个页签 -->
      <ContentWrap class="!mb-0">
        <div class="flex flex-wrap items-center gap-x-20px">
          <span
            v-for="t in WORKBENCH_TABS"
            :key="t.key"
            class="jsc-tab"
            :class="{ 'is-active': activeTab === t.key }"
            @click="switchTab(t.key)"
          >
            <el-tooltip :content="DOT_LABEL[dots[t.key]]" placement="top">
              <span class="jsc-dot" :class="`jsc-dot--${dots[t.key]}`" @click.stop="switchTab(t.key)"></span>
            </el-tooltip>
            {{ t.label }}
          </span>
        </div>
      </ContentWrap>

      <div class="jsc-workbench__body">
        <VesselPanel v-if="activeTab === 'vessel'" :vessel="vessel" @edit-vessel="openVesselForm(vessel!)" @create-vessel="openVesselForm()" @refresh="refreshAll" @go-container="goContainer" />
        <LoadingPanel v-else-if="activeTab === 'loading' && vessel" :vessel="vessel" @refresh="refreshAll" @go-tab="switchTab" @check-pending="(id) => (keepAliveId = id)" @follow-ready="followToReady" />
        <CustomsPanel v-else-if="activeTab === 'customs'" ref="customsRef" @reload="refreshAll" />
        <VoyagePanel v-else-if="activeTab === 'voyage'" :vessel="vessel" @reload="refreshAll" @goto="switchTab" />
        <FeePanel v-else-if="activeTab === 'fee'" />
      </div>
      </template>
    </div>

    <VesselForm ref="vesselFormRef" @success="onVesselSaved" />
    <BatchDepartDialog ref="batchDepartRef" @success="refreshAll" />
  </div>
</template>

<script setup lang="ts">
import { useRoute } from 'vue-router'
import * as VesselApi from '@/api/jsc/shipping/vessel'
import type { JscVesselDetailVO, JscVesselListTab, JscVesselVO } from '@/api/jsc/shipping/vessel'
import { useWorkbenchStore } from '@/store/modules/jscWorkbench'
import VesselList from './VesselList.vue'
import VesselSummaryBar from './VesselSummaryBar.vue'
import WaitingCargoPanel from './WaitingCargoPanel.vue'
import VesselPanel from './VesselPanel.vue'
import LoadingPanel from './LoadingPanel.vue'
import CustomsPanel from './CustomsPanel.vue'
import VoyagePanel from './VoyagePanel.vue'
import FeePanel from './FeePanel.vue'
import VesselForm from './dialogs/VesselForm.vue'
import BatchDepartDialog from './dialogs/BatchDepartDialog.vue'
import { WORKBENCH_TABS, DOT_LABEL, calcDots, tabFromRoute, type WorkbenchTab } from './progress'

/**
 * 出运工作台（壳，03 v1.5）。左栏选什么右栏显示什么：'waiting' = 「待装柜货物」全宽清单（默认）；数字 = 该船讯摘要条 + 5 个页签。
 * 6 条路由（workbench / entry-vessel / entry-loading / entry-customs / entry-voyage / entry-fee）共用这一个组件，
 * 所以不写 defineOptions({ name })。默认页签按 path 末段去 `entry-` 定，合法 ?tab= 优先，?id= 定位船讯；页内切页签不写 ?tab=。
 * 左栏选中后 get 一次详情，provide 给各面板；任何面板改了船讯就重调。
 */
const route = useRoute()
const store = useWorkbenchStore()

const listRef = ref<InstanceType<typeof VesselList>>()
const vesselFormRef = ref<InstanceType<typeof VesselForm>>()
const customsRef = ref<InstanceType<typeof CustomsPanel>>()
const batchDepartRef = ref<InstanceType<typeof BatchDepartDialog>>()
/** 左栏勾选的船讯（【批量出运】：勾 ≥2 条且都 NOT_DEPARTED 时列表上方出现） */
const checkedIds = ref<number[]>([])

/** 左栏【批量出运】→ 打开批量弹窗（03 941 行） */
const onBatchDepart = (rows: JscVesselVO[]) => {
  batchDepartRef.value?.open({
    vesselIds: rows.map((r) => r.id),
    voyages: Object.fromEntries(rows.map((r) => [r.id, r.voyage]))
  })
}

/** 左栏选中的键：'waiting' = 「待装柜货物」（默认，v1.5）；数字 = 船讯 id */
const activeKey = ref<number | 'waiting'>(store.currentVesselId ?? 'waiting')
/** 左栏固定项的摘要（仓数 / 体积），WaitingCargoPanel 加载完回传 */
const waitingSummary = ref<{ warehouseCount: number; volumeTotal: number } | undefined>()
const activeTab = ref<WorkbenchTab>(tabFromRoute(route.path, route.query.tab as string | undefined))
const listTab = ref<JscVesselListTab>('waitLoad')

/**
 * 核对完最后一个柜子 → 跟着这条船走（2026-12-09 v1.28，Taro 拍板）：
 * 核完柜子整条船从「待装柜」挪去「待出运」页签，原 v1.5 规则会把它退回「待装柜货物」、右栏整个换掉，看着很突兀。
 * 现在：左栏切到「待出运」页签（这条船继续高亮）、activeKey 不动（右栏原地不动、还在「装柜与核对」）。
 * keepAliveId 由 LoadingPanel 在核对成功那一刻设上（check-pending），onListLoaded 这一轮刷新就算「待出运」里也没找到
 * （被筛掉 / 分页不在当前页），也不退回；找到它或 5 秒后清掉标记，之后的切页签 / 筛选照旧按 v1.5 走。
 */
const keepAliveId = ref<number | null>(null)
let keepAliveTimer: ReturnType<typeof setTimeout> | null = null
const clearKeepAlive = () => {
  keepAliveId.value = null
  if (keepAliveTimer) {
    clearTimeout(keepAliveTimer)
    keepAliveTimer = null
  }
}
const followToReady = (vesselId: number) => {
  keepAliveId.value = vesselId
  // VesselList 内部 tab 只在挂载时读一次 props，父组件改 listTab 传不进去 → 必须调它的 switchTab（它自己 getList 并 emit 回来同步 listTab）
  listRef.value?.switchTab('ready')
}

/** 从快捷入口「报关」进来：排序自动切成“按报关进度”，并落到「报关」页签；进页签③就调一次 /jsc/customs/get（任务书 §3.7～3.12 数据流）。
 *  放在 watch 而不是只放 switchTab：从菜单「报关（快捷）」直达时 activeTab 初值就是 customs、没经过 switchTab，面板挂载后没人调 load 会一直停在占位。
 */
watch(
  () => activeTab.value,
  (tab) => {
    store.setActiveTab(tab)
    if (tab === 'customs') {
      listRef.value?.setSortBy('customs')
      if (currentVesselId.value) nextTick(() => customsRef.value?.load(currentVesselId.value))
    }
  },
  { immediate: true }
)

const vessel = ref<JscVesselDetailVO | null>(null)
const dots = computed(() => calcDots(vessel.value?.progress))

/** 船讯 id：左栏选了某条船讯才有；选「待装柜货物」时为 undefined */
const currentVesselId = computed(() => (typeof activeKey.value === 'number' ? activeKey.value : undefined))

/** 左栏选中后 get 一次详情；选「待装柜货物」→ 清空 */
const loadVessel = async () => {
  store.setCurrentVessel(currentVesselId.value)
  if (!currentVesselId.value) {
    vessel.value = null
    return
  }
  vessel.value = await VesselApi.getVessel(currentVesselId.value)
}
watch(currentVesselId, loadVessel)
// 左栏换船讯时，页签③跟着重调（面板只靠父组件通知，自己不监听船讯）
watch(currentVesselId, (id) => {
  if (id && activeTab.value === 'customs') nextTick(() => customsRef.value?.load(id))
})

// 详情 provide 给各面板；任何面板改了船讯就调 jscRefreshVessel 重调
provide('jscVessel', readonly(vessel))
provide('jscRefreshVessel', loadVessel)

/** ?id= 定位：目标不在当前列表（默认「待装柜」按柜子状态筛，READY 柜子的船讯在「待出运」里）→ 切一次「待出运」再找；还没有就选第一条。
 *  locateDone 只在"找到了"或"切过一次还没有"时置 true——切页签那次不能置，否则第二次 onListLoaded 直接跳过匹配（shot-step5 抓到的）。
 */
let locateDone = false
const onListLoaded = (list: JscVesselVO[]) => {
  const queryId = Number(route.query.id)
  if (queryId && !locateDone) {
    if (list.some((v) => v.id === queryId)) {
      locateDone = true
      activeKey.value = queryId
      return
    }
    if (listTab.value !== 'ready') {
      listRef.value?.switchTab('ready')
      return
    }
    locateDone = true
  }
  // v1.5：不再自动选第一条船讯——进页面默认停在「待装柜货物」。
  // 选中的船讯不在当前列表页里（切了页签 / 删了）→ 回到「待装柜货物」，不乱跳到别的船。
  // v1.28：刚核对完的这条船例外——它可能整条挪去了「待出运」（左栏正在切过去接它），这一轮不退回；
  //        要么在「待出运」里找到它（清掉标记、正常高亮），要么没找到（被筛掉 / 分页不在当前页）也保持选中、右栏不动，
  //        标记留给 keepAliveTimer 几秒后清，之后的切页签 / 筛选照旧按 v1.5 走。
  const keepAliveHit = typeof activeKey.value === 'number' && keepAliveId.value === activeKey.value
  const inList = typeof activeKey.value === 'number' && list.some((v) => v.id === activeKey.value)
  if (keepAliveHit) {
    if (inList) clearKeepAlive()
    else if (!keepAliveTimer) keepAliveTimer = setTimeout(clearKeepAlive, 5000)
  }
  if (typeof activeKey.value === 'number' && !inList && !keepAliveHit) {
    activeKey.value = 'waiting'
  }
}

const switchTab = (tab: WorkbenchTab) => {
  activeTab.value = tab
  // 页签③的 load 统一由上面 activeTab 的 watch 触发，这里不重复调
}

/** 页签① 点柜号 / 提单号 → 切到「装柜与核对」 */
const goContainer = (_containerId: number) => {
  activeTab.value = 'loading'
}

/** 待核对柜卡（2026-12-03 v1.5.1）：选中有待核对柜子的船讯（取当前页签列表里第一个 containerCountWaitLoad > 0 且 hasAnyLoad 的），右栏跳「装柜与核对」 */
const jumpToUnchecked = async () => {
  const target = await listRef.value?.findUnchecked()
  if (!target) return
  activeKey.value = target.id
  activeTab.value = 'loading'
}

const refreshAll = async () => {
  await Promise.all([listRef.value?.refresh(), loadVessel()])
}

const openVesselForm = (v?: JscVesselDetailVO) => {
  vesselFormRef.value?.open(v)
}

/** 新建成功 → 左列表多一条并选中它、右栏切到「船讯与柜子」（03 v1.5）；编辑成功 → 刷新 */
const onVesselSaved = async (id?: number) => {
  if (id) {
    listTab.value = 'waitLoad'
    listRef.value?.setSortBy('deadline')
    await listRef.value?.getList()
    activeKey.value = id
    activeTab.value = 'vessel'
    if (!listRef.value) return
  }
  refreshAll()
}

onMounted(() => {
  loadVessel()
})
</script>

<style lang="scss" scoped>
.jsc-workbench {
  display: flex;
  height: calc(100vh - 120px - 40px);
  min-height: 600px;

  &__left {
    flex: 0 0 auto;
  }

  &__right {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    padding-left: 15px;
  }

  &__body {
    flex: 1;
    min-height: 0;
    overflow: auto;
  }
}

.jsc-tab {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  font-size: 14px;
  color: var(--el-text-color-regular);
  cursor: pointer;
  border-bottom: 2px solid transparent;
  user-select: none;

  &:hover {
    color: var(--el-color-primary);
  }

  &.is-active {
    color: var(--el-color-primary);
    border-bottom-color: var(--el-color-primary);
    font-weight: 600;
  }
}

/* 完成度圆点：五色只用于状态语义；点圆点切到对应页签 */
.jsc-dot {
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--el-color-info);
  cursor: pointer;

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
