<template>
  <div>
    <!-- “去出运”提示：至少一个柜子、全部 = 待出运、航程 = 未出运 → 绿色提示；点只跳页签 -->
    <ContentWrap v-if="showGoVoyage">
      <el-alert type="success" :closable="false" show-icon class="!flex items-center">
        <template #title>
          <span>全部核对完成 →</span>
          <el-button link type="primary" class="ml-6px" @click="emit('go-tab', 'voyage')">去出运</el-button>
        </template>
      </el-alert>
    </ContentWrap>

    <!-- ======================== B 提单号 → 柜子（三层） ======================== -->
    <ContentWrap title="提单号 → 柜子">
      <template #header>
        <span class="text-12px text-gray-500">待核对柜 {{ vessel.progress?.tab2?.uncheckedLoadedCount ?? 0 }} · 待截单提单号 {{ siWaitingCount }}</span>
      </template>
      <div v-if="vessel.containers?.length">
        <div v-for="group in blGroups" :key="group.key" class="mb-12px">
          <!-- 提单号行（分组标题）：提单号、柜数、截单状态、操作【截单】/【重新提交截单】（同一个按钮） -->
          <div class="flex flex-wrap items-center gap-x-12px rounded-4px bg-[var(--el-fill-color-light)] px-10px py-8px">
            <b class="text-14px">
              <template v-if="group.blNo">{{ group.blNo }}</template>
              <span v-else class="text-warning">提单号未填</span>
            </b>
            <span class="text-12px text-gray-500">{{ group.containers.length }} 个柜</span>
            <!-- 截单：有装货数据起；提单号为空 → 置灰 + 提示“先在「船讯与柜子」补提单号”（03 第 956 行）；转出运后置灰“船讯已转出运，截单截止” -->
            <JscStatusTag v-if="group.blNo" domain="si" :value="group.siStatus" />
            <el-tooltip :disabled="!siDisabledTip(group)" :content="siDisabledTip(group)" placement="top">
              <span class="ml-auto">
                <el-button
                  v-if="group.hasLoad"
                  :type="group.siStatus === 'NONE' ? 'primary' : 'warning'"
                  size="small"
                  plain
                  :disabled="!!siDisabledTip(group)"
                  @click="handleSi(group)"
                  v-hasPermi="['jsc:si:submit']"
                >
                  {{ group.siStatus === 'NONE' ? '截单' : '重新提交截单' }}
                </el-button>
              </span>
            </el-tooltip>
          </div>

          <!-- 柜子 -->
          <div v-for="c in group.containers" :key="c.id" class="ml-12px mt-6px rounded-4px border border-[var(--el-border-color-lighter)]">
            <!-- 柜子行 -->
            <div class="flex flex-wrap items-center gap-x-12px px-10px py-8px text-13px">
              <el-button link @click="toggleContainer(c.id)">
                <Icon :icon="isContainerOpen(c.id) ? 'ep:arrow-down' : 'ep:arrow-right'" class="mr-4px" />
              </el-button>
              <b>{{ c.containerNo || '柜号未填' }}</b>
              <span v-if="!c.containerNo" class="text-warning">（柜号未填）</span>
              <span class="text-gray-500">{{ c.containerType }}</span>
              <!-- 目的国家取船讯的；柜子自己的海外仓 v1.33 起可空，有才显示 -->
              <dict-tag v-if="vessel.destCountry" :type="DICT_TYPE.JSC_COUNTRY" :value="vessel.destCountry" />
              <span v-if="c.warehouseName" class="text-gray-500">→ {{ c.warehouseName }}</span>
              <span :class="{ 'text-red-500': c.volumeOver }">体积 {{ formatNumber(c.volumeUsed) }} / {{ formatNumber(c.capacityVolume) }}</span>
              <span :class="{ 'text-red-500': c.weightOver }">重量 {{ formatNumber(c.weightUsed) }} / {{ formatNumber(c.weightLimit) }}</span>
              <span>{{ c.supplierCount }} 块 · {{ c.skuCount }} SKU</span>
              <span>本次装柜 {{ formatNumber(c.planQtyTotal) }}</span>
              <span>
                实装 <span :class="{ 'text-red-500': (c.lastDiffQty ?? 0) !== 0 }">{{ formatNumber(c.actualQtyTotal) }}</span>
              </span>
              <JscStatusTag domain="container" :value="c.status" />
              <!-- 冻结：显示“已截单，待核对”小标签（次要文字色，不占五色） -->
              <span v-if="c.frozen" class="text-12px text-gray-400">已截单，待核对</span>
              <span v-if="c.vgmWeight != null" class="text-12px text-gray-500">VGM {{ formatNumber(c.vgmWeight) }} kg</span>
              <span v-if="c.dispatchTime" class="text-12px text-gray-500">送柜 {{ c.dispatchTime.slice(0, 16) }} {{ c.driverPlate || '' }}</span>
              <!-- 柜子行操作（按状态显示） -->
              <span class="ml-auto flex items-center gap-4px">
                <template v-if="!vesselDeparted">
                  <!-- 待装柜：【装柜】（冻结置灰 + tooltip）【派柜信息】【复制清单】（有装货数据）【核对】（有装货数据） -->
                  <template v-if="c.status === 'WAIT_LOAD'">
                    <el-tooltip :disabled="!c.frozen" content="该提单号已截单，如需调整请先核对，核对后【重新提交截单】" placement="top">
                      <span>
                        <el-button
                          size="small"
                          type="primary"
                          :disabled="c.frozen"
                          @click="handleLoad(c)"
                          v-hasPermi="['jsc:container:load']"
                        >
                          装柜
                        </el-button>
                      </span>
                    </el-tooltip>
                    <el-button size="small" @click="handleDispatch(c)" v-hasPermi="['jsc:container:set-dispatch']">派柜信息</el-button>
                    <el-button v-if="(c.planQtyTotal ?? 0) > 0" size="small" @click="copyWhole(c)" v-hasPermi="['jsc:container:copy-loading-list']">复制清单</el-button>
                    <el-button v-if="(c.planQtyTotal ?? 0) > 0" size="small" type="success" plain @click="handleCheck(c, false)" v-hasPermi="['jsc:container:check']">核对</el-button>
                  </template>
                  <!-- 待出运：【复制清单】【重新核对】【派柜信息】 -->
                  <template v-else-if="c.status === 'READY'">
                    <el-button size="small" @click="copyWhole(c)" v-hasPermi="['jsc:container:copy-loading-list']">复制清单</el-button>
                    <el-button size="small" type="warning" plain @click="handleCheck(c, true)" v-hasPermi="['jsc:container:recheck']">重新核对</el-button>
                    <el-button size="small" @click="handleDispatch(c)" v-hasPermi="['jsc:container:set-dispatch']">派柜信息</el-button>
                  </template>
                </template>
                <!-- 已出运（船讯转出运后）：全部只读 -->
              </span>
            </div>

            <!-- 柜内明细（点柜子展开）：按供应商分块，块顺序 = 装货顺序 -->
            <div v-if="isContainerOpen(c.id)" v-loading="detailLoading[c.id]" class="border-t border-[var(--el-border-color-lighter)] px-10px py-8px">
              <div v-for="(block, bi) in blocksOf(c.id)" :key="block.supplierId" class="mb-8px">
                <!-- 块头：序号、供应商、账期、结算方式、【上移】【下移】（块 ≥ 2 才显示）【复制清单】 -->
                <div class="flex items-center gap-x-8px text-13px">
                  <span class="text-gray-400">{{ bi + 1 }}</span>
                  <b>{{ block.supplierName }}</b>
                  <span class="text-12px text-gray-500">账期 {{ block.paymentDays ?? '-' }} · {{ settleMethodText(block.settleMethod) }}</span>
                  <template v-if="blockCount(c.id) >= 2 && !vesselDeparted">
                    <el-button link size="small" :disabled="bi === 0" @click="handleSort(c, bi, -1)" v-hasPermi="['jsc:container:sort']">上移</el-button>
                    <el-button link size="small" :disabled="bi === blockCount(c.id) - 1" @click="handleSort(c, bi, 1)" v-hasPermi="['jsc:container:sort']">下移</el-button>
                  </template>
                  <LoadingListPopover :container="details[c.id] || c" :supplier-id="block.supplierId" :supplier-name="block.supplierName" />
                </div>
                <!-- 块内行：SKU、品名、采购单号、项目、本次装柜数、实装数、比对结果（核对后才有）；需要商检的行显示底账数量（第 5 步给真值） -->
                <el-table :data="block.rows" size="small">
                  <el-table-column label="SKU" prop="productSku" width="120" show-overflow-tooltip />
                  <el-table-column label="品名" prop="productName" min-width="140" show-overflow-tooltip />
                  <el-table-column label="采购单号" prop="purchaseOrderNo" width="150" show-overflow-tooltip />
                  <el-table-column label="项目" prop="projectName" min-width="100" show-overflow-tooltip />
                  <el-table-column label="本次装柜数" width="100" align="right">
                    <template #default="{ row }">{{ formatNumber(row.planQty) }}</template>
                  </el-table-column>
                  <el-table-column label="实装数" width="90" align="right">
                    <template #default="{ row }">{{ row.actualQty == null ? '-' : formatNumber(row.actualQty) }}</template>
                  </el-table-column>
                  <el-table-column v-if="rowHasInspection(block)" label="底账数量" width="90" align="right">
                    <template #default="{ row }">{{ row.needInspection ? (row.ledgerQty == null ? '未回传' : formatNumber(row.ledgerQty)) : '-' }}</template>
                  </el-table-column>
                  <el-table-column label="比对结果" width="90" align="center">
                    <!-- lastCheckDiffQty 非 0 红 / 0 绿 / null 黄（实装数空） -->
                    <template #default="{ row }">
                      <JscStatusTag domain="checkDiff" :value="checkDiffState(row)" />
                    </template>
                  </el-table-column>
                </el-table>
              </div>
              <div v-if="!blocksOf(c.id).length" class="text-12px text-gray-400">柜里还没有装货数据</div>
            </div>
          </div>
        </div>
      </div>
      <!-- B 区空状态 -->
      <JscEmptyState v-else :text="JSC_EMPTY_HINT.noContainerLoading">
        <el-button v-if="vessel.editable" type="primary" @click="emit('go-tab', 'vessel')">去添加柜子</el-button>
      </JscEmptyState>
    </ContentWrap>
    <!-- 弹窗 -->
    <LoadDialog ref="loadDialogRef" @success="refreshAll" />
    <DispatchDialog ref="dispatchDialogRef" @success="refreshAll" />
    <CheckDialog ref="checkDialogRef" @success="onChecked" />
    <SiDialog ref="siDialogRef" @success="refreshAll" />
  </div>
</template>

<script setup lang="ts">
import * as ContainerApi from '@/api/jsc/shipping/container'
import * as VesselApi from '@/api/jsc/shipping/vessel'
import { DICT_TYPE } from '@/utils/dict'
import type {
  JscContainerDetailVO,
  JscLoadItemVO,
  JscWaitingCargoRowVO
} from '@/api/jsc/shipping/container'
import { JscSettleMethodEnum } from '@/api/jsc/purchase/order'
import type { JscContainerVO, JscVesselDetailVO } from '@/api/jsc/shipping/vessel'
import JscStatusTag from '@/views/jsc/components/JscStatusTag.vue'
import JscEmptyState from '@/views/jsc/components/JscEmptyState.vue'
import { JSC_EMPTY_HINT } from '@/views/jsc/components/list'
import { formatNumber } from '@/views/jsc/components/format'
import LoadDialog from './dialogs/LoadDialog.vue'
import DispatchDialog from './dialogs/DispatchDialog.vue'
import CheckDialog from './dialogs/CheckDialog.vue'
import SiDialog from './dialogs/SiDialog.vue'
import LoadingListPopover from './dialogs/LoadingListPopover.vue'
import { formatLoadingList, useCopyText } from './textFormat'
import { shouldFollowToReady } from './checkFollow'

/**
 * 页签 ② 装柜与核对（03 v1.5）：提单号 → 柜子 → 供应商块 → 行。原 A 区「待装柜货物」已拎到左栏顶部固定项（WaitingCargoPanel）。
 * 柜子行操作按状态显示；被截单冻结的【装柜】置灰 + tooltip；【出运】【撤销出运】不在本页签。
 */
defineOptions({ name: 'JscLoadingPanel' })

/** v1.5：父组件只在左栏选中某条船讯时才渲染本面板（v-else），所以 vessel 必有 */
const props = defineProps<{ vessel: JscVesselDetailVO }>()
const emit = defineEmits<{
  refresh: []
  'go-tab': [tab: 'vessel' | 'voyage']
  /** 刚核对了这条船的柜子，父组件先记住（v1.28）：这轮刷新左栏可能把它挪去「待出运」了，别按 v1.5 退回待装柜货物 */
  'check-pending': [vesselId: number]
  /** 核对后这条船的柜子全部待出运 → 父组件跟着切「待出运」页签、保持选中（v1.28） */
  'follow-ready': [vesselId: number]
}>()

const message = useMessage()
const { copyText } = useCopyText()

// ======================== B 区：按提单号分组 ========================
type BlGroup = {
  key: string
  blNo: string
  containers: JscContainerVO[]
  siStatus: 'NONE' | 'SUBMITTED' | 'NEED_RESUBMIT'
  hasLoad: boolean
}

const settleMethodText = (method?: string | null) =>
  method === JscSettleMethodEnum.BUYOUT ? '买单' : method === JscSettleMethodEnum.NORMAL ? '正报' : '-'

const vesselDeparted = computed(() => props.vessel.status !== 'NOT_DEPARTED')

const blGroups = computed<BlGroup[]>(() => {
  const map = new Map<string, BlGroup>()
  ;(props.vessel.containers || []).forEach((c) => {
    const key = c.blNo || '__none__'
    const hit = map.get(key)
    if (hit) hit.containers.push(c)
    else
      map.set(key, {
        key,
        blNo: c.blNo || '',
        containers: [c],
        siStatus: c.blSiStatus || 'NONE',
        hasLoad: false
      })
  })
  map.forEach((g) => (g.hasLoad = g.containers.some((c) => (c.planQtyTotal ?? 0) > 0)))
  // 有提单号的在前，“提单号未填”组排最后
  return [...map.values()].sort((a, b) => (a.blNo ? 0 : 1) - (b.blNo ? 0 : 1))
})

/** 待截单提单号 N（数字卡）：有装货数据、截单状态不是 SUBMITTED 的提单号数 */
const siWaitingCount = computed(
  () => blGroups.value.filter((g) => g.blNo && g.hasLoad && g.siStatus !== 'SUBMITTED').length
)

/** 【截单】置灰原因（空串 = 可点）：提单号为空 → 提示去补提单号；已转出运 → 截单截止 */
const siDisabledTip = (g: BlGroup) => {
  if (!g.blNo) return '先在「船讯与柜子」补提单号'
  if (vesselDeparted.value) return '船讯已转出运，截单截止'
  return ''
}

// ======================== 柜子展开 + 详情 ========================
const openContainers = ref<Set<number>>(new Set())
const detailLoading = reactive<Record<number, boolean>>({})
const details = reactive<Record<number, JscContainerDetailVO>>({})

const toggleContainer = async (id: number) => {
  const s = new Set(openContainers.value)
  if (s.has(id)) {
    s.delete(id)
  } else {
    s.add(id)
    await loadDetail(id)
  }
  openContainers.value = s
}
const isContainerOpen = (id: number) => openContainers.value.has(id)

const loadDetail = async (id: number) => {
  detailLoading[id] = true
  try {
    details[id] = await ContainerApi.getContainerDetail(id)
  } finally {
    detailLoading[id] = false
  }
}

type Block = {
  supplierId: number
  supplierName: string
  paymentDays?: number | null
  settleMethod?: string | null
  rows: JscLoadItemVO[]
}

const blocksOf = (containerId: number): Block[] => {
  const items = [...(details[containerId]?.loadItems || [])].sort(
    (a, b) => (a.supplierSort ?? 0) - (b.supplierSort ?? 0) || a.id - b.id
  )
  const out: Block[] = []
  items.forEach((i) => {
    const last = out[out.length - 1]
    if (last && last.supplierId === i.supplierId) last.rows.push(i)
    else
      out.push({
        supplierId: i.supplierId,
        supplierName: i.supplierName || '',
        paymentDays: i.paymentDays,
        settleMethod: i.settleMethod,
        rows: [i]
      })
  })
  return out
}
const blockCount = (containerId: number) => blocksOf(containerId).length

/** 比对结果：核对后才有；lastCheckDiffQty 非 0 红 / 0 绿 / null 黄 */
const checkDiffState = (row: JscLoadItemVO): boolean | null =>
  row.lastCheckDiffQty == null ? null : row.lastCheckDiffQty !== 0

/** 块里有要商检的行才显示"底账数量"列（第 5 步 needInspection / ledgerQty 真值） */
const rowHasInspection = (block: Block) => block.rows.some((row) => !!row.needInspection)

// ======================== 柜子行操作 ========================
const loadDialogRef = ref<InstanceType<typeof LoadDialog>>()
const dispatchDialogRef = ref<InstanceType<typeof DispatchDialog>>()
const checkDialogRef = ref<InstanceType<typeof CheckDialog>>()
const siDialogRef = ref<InstanceType<typeof SiDialog>>()

/**
 * 【装柜】：拉详情 + 该船讯目的国的候选行 → 弹窗（v1.33：按国家匹配，不按柜子的仓；柜子的仓现在可空、装柜时也用不上）。
 * 候选 = waiting-list 按船讯目的国筛出来的那一组（后端同样校验「采购单目的国家 = 船讯目的国」，不同国的货装不进去）。
 * 船讯没填目的国是异常状态（建船讯必填）：拦住提示去补，不悄悄列全部国家的货——那会把别国的货装进来。
 */
const handleLoad = async (c: JscContainerVO) => {
  const destCountry = props.vessel.destCountry
  if (!destCountry) {
    message.warning('这条船讯没有目的国，先去「编辑船讯」补上再装柜')
    return
  }
  const [detail, groups] = await Promise.all([
    ContainerApi.getContainerDetail(c.id),
    ContainerApi.getWaitingCargoList({ countryCode: destCountry })
  ])
  details[c.id] = detail
  loadDialogRef.value?.open({
    container: detail,
    waiting: (groups[0]?.rows || []) as JscWaitingCargoRowVO[],
    destCountry
  })
}

const handleDispatch = async (c: JscContainerVO) => {
  const detail = await ContainerApi.getContainerDetail(c.id)
  details[c.id] = detail
  dispatchDialogRef.value?.open({ container: detail, vgmDeadline: props.vessel.vgmDeadline })
}

/** 【核对】/【重新核对】：拉详情 → 弹窗（把这条船也带上，弹窗要知道同提单号下还有没有待核对的柜子，v1.28） */
const handleCheck = async (c: JscContainerVO, isRecheck: boolean) => {
  const detail = await ContainerApi.getContainerDetail(c.id)
  details[c.id] = detail
  checkDialogRef.value?.open({ container: detail, isRecheck, vessel: props.vessel })
}

/**
 * 核对成功（v1.28）：先让父组件记住"刚核完的是这条船"（这轮刷新左栏可能已经把它挪去「待出运」，别退回待装柜货物），
 * 再刷新船讯详情，按刷新后的真实状态判"这条船的柜子是不是全部待出运"——
 * 是 → 告诉父组件"跟着这条船走"（左栏切到「待出运」页签、保持选中、右栏不动）；不是 → 父组件这一轮刷新本来就能在「待装柜」里找到它。
 */
const onChecked = () => {
  emit('check-pending', props.vessel.id)
  emit('refresh')
  // 核对后柜子状态变了，详情要重拉
  openContainers.value.forEach((id) => loadDetail(id))
  VesselApi.getVessel(props.vessel.id).then((fresh) => {
    if (shouldFollowToReady(fresh)) emit('follow-ready', fresh.id)
  })
}

/** 【截单】/【重新提交截单】 */
const handleSi = (g: BlGroup) => {
  siDialogRef.value?.open({ vesselId: props.vessel.id, blNo: g.blNo, editable: !vesselDeparted.value })
}

/** 柜子行【复制清单】：整柜清单（不标“贵司”）——直接复制整柜顺序表，供应商块上的【复制清单】才是“贵司”版 */
const copyWhole = async (c: JscContainerVO) => {
  const detail = details[c.id] || (await ContainerApi.getContainerDetail(c.id))
  const items = [...detail.loadItems].sort((a, b) => (a.supplierSort ?? 0) - (b.supplierSort ?? 0) || a.id - b.id)
  const ok = await copyText(formatLoadingList(detail, items, items[0]?.supplierId ?? 0).replace(/贵司/g, ''))
  ok ? message.success('已复制整柜装柜顺序表') : message.warning('复制失败，请手动选择文本复制')
}

/** 【上移】【下移】：调完即保存 */
const handleSort = async (c: JscContainerVO, index: number, delta: number) => {
  const blocks = blocksOf(c.id)
  const ids = blocks.map((b) => b.supplierId)
  const target = index + delta
  ;[ids[index], ids[target]] = [ids[target], ids[index]]
  await ContainerApi.sortContainer({ containerId: c.id, supplierIds: ids })
  await loadDetail(c.id)
  emit('refresh')
}

const refreshAll = () => {
  emit('refresh')
  openContainers.value.forEach((id) => loadDetail(id))
}

/** “去出运”提示：至少一个柜子、全部 = 待出运、航程 = 未出运 */
const showGoVoyage = computed(() => {
  const v = props.vessel
  return (
    v.status === 'NOT_DEPARTED' &&
    (v.containers?.length ?? 0) > 0 &&
    v.containers!.every((c) => c.status === 'READY')
  )
})

watch(
  () => props.vessel.id,
  () => {
    openContainers.value = new Set()
    Object.keys(details).forEach((k) => delete details[Number(k)])
  },
  { immediate: true }
)
</script>
