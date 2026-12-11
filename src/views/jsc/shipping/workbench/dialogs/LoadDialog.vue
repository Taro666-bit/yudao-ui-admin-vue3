<template>
  <!-- 装柜弹窗（上下结构，1020px；03「装柜弹窗」）：上「本次装柜」全宽表格 + 体积/重量进度条（用户最终要看的），下「候选货」卡片点【加入】进表格，可改本次装柜数 / 移出；load-calc 实时；超容量红 + 【返回修改】【仍然要装】 -->
  <Dialog
    v-model="dialogVisible"
    title="装柜"
    width="1020px"
    :before-close="closeGuard.beforeClose"
  >
    <!-- 顶部：这条船讯的目的国、柜号、总容量、重量上限（v1.33：按国家匹配货，不按柜子的仓） -->
    <div class="mb-12px flex flex-wrap items-center gap-x-24px gap-y-6px border-b border-gray-100 pb-12px text-14px">
      <span>目的国家：<b>{{ destCountryLabel }}</b></span>
      <span v-if="container?.warehouseName">海外仓：<b>{{ container.warehouseName }}</b></span>
      <span>柜号：<b>{{ container?.containerNo || '待定' }}</b></span>
      <span>总容量：<b>{{ formatNumber(container?.capacityVolume) }}</b> m³</span>
      <span>重量上限：<b>{{ formatNumber(container?.weightLimit) }}</b> kg</span>
    </div>

    <!-- 超容量 / 超重量：顶部红条 -->
    <el-alert
      v-if="calc && (calc.volumeOver || calc.weightOver)"
      type="error"
      :closable="false"
      show-icon
      class="mb-12px"
      :title="overTitle"
    />

    <!-- 区块一：本次装柜（全宽表格；初始只有已装进本柜的行；加入 / 移出都在这里改） -->
    <div class="jsc-load-dialog__panel">
      <div class="mb-8px flex items-center justify-between gap-8px">
        <b class="text-15px">本次装柜</b>
        <el-tag size="small" type="info">{{ cartRows.length }} 行 · 共 {{ formatNumber(cartTotalQty) }} 件</el-tag>
      </div>
      <el-table :data="cartRows" border size="small" max-height="320">
        <el-table-column label="SKU" prop="productSku" width="110" show-overflow-tooltip />
        <el-table-column label="品名" prop="productName" min-width="140" show-overflow-tooltip />
        <el-table-column label="采购单号" prop="purchaseOrderNo" width="130" show-overflow-tooltip />
        <el-table-column label="待装柜数" width="90" align="right">
          <template #default="{ row }">{{ formatNumber(row.waitLoadQty) }}</template>
        </el-table-column>
        <el-table-column label="本次装柜数" width="170">
          <!-- 单行本次装柜数 > 待装柜数（含本柜原本次装柜数）→ 红、拦 -->
          <template #default="{ row }">
            <el-input-number
              v-model="row.planQty"
              :min="0"
              :precision="0"
              :controls="false"
              size="small"
              :class="{ 'jsc-load-dialog__over': isOver(row) || isInvalidQty(row) }"
              class="!w-1/1"
              @change="recalc"
            />
            <div v-if="isOver(row)" class="text-12px leading-16px text-red-500">超过待装柜数 {{ formatNumber(limitOf(row)) }}</div>
            <!-- 清空 / 0：拦【确定】，不会当成移出（要移出请点【移出】） -->
            <div v-else-if="isInvalidQty(row)" class="text-12px leading-16px text-red-500">本次装柜数要大于 0</div>
          </template>
        </el-table-column>
        <el-table-column label="行体积" width="100" align="right">
          <!-- 商品没填外箱尺寸 → 按单件体积估算，标黄提示去商品页补（2026-12-03 v1.1） -->
          <template #default="{ row }">
            <el-tooltip v-if="rowVolume(row).estimated" content="没填外箱尺寸，体积是按单件体积估的；去商品页补外箱尺寸才是准确值" placement="top">
              <span class="text-orange-500">{{ formatNumber(rowVolume(row).value) }}≈</span>
            </el-tooltip>
            <span v-else>{{ formatNumber(rowVolume(row).value) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="行重量" width="95" align="right">
          <template #default="{ row }">{{ rowWeight(row).missing ? '未填' : formatNumber(rowWeight(row).value) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="120" align="center">
          <template #default="{ row }">
            <!-- 【改行】：只对已出数 > 0 的行显示 -->
            <el-button
              v-if="row.shippedQty > 0"
              link
              type="primary"
              @click="openAdjust(row)"
              v-hasPermi="['jsc:container:adjust-row']"
            >
              改行
            </el-button>
            <!-- 【移出】：所有行都能移（有 loadItemId 的行退回候选区并登记移出；本次才加的行直接删） -->
            <el-button link type="danger" @click="removeRow(row)">移出</el-button>
          </template>
        </el-table-column>
        <template #empty>
          <span class="text-13px text-gray-500">点下方【加入】把货放进这个柜</span>
        </template>
      </el-table>
    </div>

    <!-- 体积 / 重量进度条（实时，紧贴本次装柜下方）：条封顶 100%，右侧文字显示真实百分比 -->
    <div v-if="calc" class="mt-12px">
      <div class="grid grid-cols-2 gap-x-24px">
        <div>
          <div class="mb-4px flex items-center justify-between gap-8px text-14px" :class="{ 'text-red-500': calc.volumeOver }">
            <span>已用体积</span>
            <span>
              <b>{{ formatNumber(calc.volumeUsed) }}</b> / {{ formatNumber(calc.volumeLimit) }} m³
              <el-tag :type="calc.volumeOver ? 'danger' : 'info'" size="small" class="ml-4px !text-12px">{{ formatPercent(calc.volumePercent) }}</el-tag>
            </span>
          </div>
          <el-progress
            :percentage="Math.min(100, calc.volumePercent)"
            :show-text="false"
            :stroke-width="8"
            :status="calc.volumeOver ? 'exception' : undefined"
          />
        </div>
        <div>
          <div class="mb-4px flex items-center justify-between gap-8px text-14px" :class="{ 'text-red-500': calc.weightOver }">
            <span>已用重量</span>
            <span>
              <b>{{ formatNumber(calc.weightUsed) }}</b> / {{ formatNumber(calc.weightLimit) }} kg
              <el-tag :type="calc.weightOver ? 'danger' : 'info'" size="small" class="ml-4px !text-12px">{{ formatPercent(calc.weightPercent) }}</el-tag>
            </span>
          </div>
          <el-progress
            :percentage="Math.min(100, calc.weightPercent)"
            :show-text="false"
            :stroke-width="8"
            :status="calc.weightOver ? 'exception' : undefined"
          />
        </div>
      </div>
      <div class="mt-4px flex flex-wrap gap-x-24px text-12px">
        <span v-if="calc.missingGrossCount" class="text-gray-400">
          有 {{ calc.missingGrossCount }} 行没填毛重，未校验重量
        </span>
        <span v-if="calc.estimatedVolumeCount" class="text-orange-500">
          有 {{ calc.estimatedVolumeCount }} 行商品没填外箱尺寸，体积是估算的（去商品页补外箱尺寸才是准确值）
        </span>
      </div>
    </div>

    <!-- 区块二：候选货（卡片式；只列目的国家 = 本船讯目的国、待装柜数 > 0 的行；已进表格的行消失） -->
    <div class="jsc-load-dialog__panel mt-12px">
      <div class="mb-4px flex items-center justify-between gap-8px">
        <b class="text-15px">候选货</b>
        <el-input v-model="keyword" placeholder="搜 SKU / 品名 / 供应商" clearable size="small" class="!w-240px" />
      </div>
      <div class="mb-8px text-12px text-gray-400">待装柜 {{ formatNumber(candidateCount) }} 件 · 只列目的国家 = {{ destCountryLabel }}、待装柜数 &gt; 0 的行</div>
      <div class="jsc-load-dialog__cards">
        <div v-for="row in leftRows" :key="row.poItemId" class="jsc-load-dialog__card">
          <div class="flex items-center justify-between gap-8px">
            <div class="min-w-0 flex-1 truncate text-14px font-500">{{ row.productName }}</div>
            <el-button type="primary" size="small" plain class="flex-shrink-0" @click="addToCart(row)">加入</el-button>
          </div>
          <div class="mt-2px truncate text-12px text-gray-500">{{ row.productSku }} · {{ row.supplierName }} · {{ row.purchaseOrderNo }}</div>
          <div class="mt-4px flex gap-x-12px text-12px text-gray-600">
            <span>待装 <b>{{ formatNumber(row.waitLoadQty) }}</b></span>
            <span>{{ row.unitGrossWeight == null ? '未填毛重' : formatNumber(row.unitGrossWeight) + ' kg' }}</span>
            <span>{{ formatNumber(row.unitVolume) }} m³</span>
          </div>
        </div>
        <div v-if="!leftRows.length" class="jsc-load-dialog__empty text-13px text-gray-500">{{ leftEmptyText }}</div>
      </div>
    </div>

    <template #footer>
      <el-button @click="closeGuard.close(() => (dialogVisible = false))">取 消</el-button>
      <el-button type="primary" :loading="loading" :disabled="hasOver" @click="submitForm">确 定</el-button>
    </template>
  </Dialog>

  <!-- 【改行】：物流替采购做出货登记（只能改已出数、货好日期） -->
  <Dialog v-model="adjustVisible" title="改行" width="480px">
    <el-form label-width="90px">
      <el-form-item label="采购单行">
        <span>{{ adjustRow?.productSku }} {{ adjustRow?.productName }}（{{ adjustRow?.purchaseOrderNo }}）</span>
      </el-form-item>
      <el-form-item label="已出数">
        <el-input-number v-model="adjustForm.newShippedQty" :min="0" :precision="0" :controls="false" class="!w-1/1" />
        <div class="w-full text-12px leading-18px" :class="adjustError ? 'text-red-500' : 'text-gray-400'">
          {{ adjustError || '上限：调后已出数 ≤ 采购数；调后已出数 ≥ 已装柜数 + 已走散货数' }}
        </div>
      </el-form-item>
      <el-form-item label="货好日期">
        <el-date-picker v-model="adjustForm.readyDate" type="date" value-format="YYYY-MM-DD" class="!w-1/1" />
      </el-form-item>
      <el-form-item>
        <div class="text-12px text-gray-500">这等于替采购做出货登记，采购会在出货计划里看到。</div>
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="adjustVisible = false">取 消</el-button>
      <el-button type="primary" :disabled="!!adjustError" @click="confirmAdjust">确 定</el-button>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import { ElMessageBox } from 'element-plus'
import { DICT_TYPE, getDictLabel } from '@/utils/dict'
import * as ContainerApi from '@/api/jsc/shipping/container'
import type { JscContainerDetailVO, JscLoadCalcVO, JscWaitingCargoRowVO } from '@/api/jsc/shipping/container'
import { formatNumber, formatPercent } from '@/views/jsc/components/format'
import { rowVolume as calcVolume, rowWeight as calcWeight } from '@/views/jsc/components/loadCalc'
import { useDirtyClose } from '@/views/jsc/components/useDirtyClose'
import {
  addToCartRow,
  buildCartRows,
  buildLoadPayload,
  inCartRow,
  isInvalidQty,
  removeCartRow,
  type LoadRow
} from './loadCart'

/**
 * 装柜弹窗（03 页签②；仅待装柜状态）。上下结构先选后装：下方候选货卡片点【加入】进上方表格（本次装柜数 = 待装柜数），
 * 表格里可改本次装柜数、可移出；超容量 / 超重量：【确定】→ 第一次弹【返回修改】【仍然要装】→ 仍然要装 force = true 放行。
 * 截单冻结：【装柜】按钮已置灰；弹窗里点【确定】被拦（后端 LOAD_SI_FROZEN，force 也不能绕）。
 */
defineOptions({ name: 'JscLoadDialog' })

const message = useMessage()
const emit = defineEmits<{ success: [] }>()

const dialogVisible = ref(false)
const loading = ref(false)
const container = ref<JscContainerDetailVO>()
/** 船讯的目的国（v1.33：货按国家匹配；父组件 LoadingPanel 从 vessel.destCountry 传进来） */
const destCountry = ref<string>('')
const rows = ref<LoadRow[]>([])
const keyword = ref('')
const calc = ref<JscLoadCalcVO>()
/** 改行 */
const adjustVisible = ref(false)
const adjustRow = ref<LoadRow>()
const adjustForm = reactive<{ newShippedQty: number; readyDate?: string | null }>({ newShippedQty: 0, readyDate: null })
/** 改行草稿：poItemId → { newShippedQty, readyDate }，提交时一起发 */
const adjustDrafts = ref<Map<number, { newShippedQty: number; readyDate?: string | null }>>(new Map())
/** 移出的行 id */
const removedIds = ref<number[]>([])

const closeGuard = useDirtyClose(() => ({ rows: rows.value, removedIds: removedIds.value }))

const destCountryLabel = computed(() => getDictLabel(DICT_TYPE.JSC_COUNTRY, destCountry.value) || destCountry.value || '-')

/** 候选区 = 没进表格的行（含移出退回的），再按 SKU / 品名 / 供应商过滤 */
const poolRows = computed(() => rows.value.filter((r) => !inCartRow(r)))
const leftRows = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  if (!kw) return poolRows.value
  return poolRows.value.filter((r) =>
    [r.productSku, r.productName, r.supplierName].some((s) => (s || '').toLowerCase().includes(kw))
  )
})
/** 候选区空态：这个国家真没货 vs 都加到表格了 */
const leftEmptyText = computed(() => (poolRows.value.length ? '都加到上面了' : `这个国家没有等装柜的货`))
/** 表格 = 已装进本柜 + 本次点【加入】的行 */
const cartRows = computed(() => rows.value.filter(inCartRow))
const cartTotalQty = computed(() => cartRows.value.reduce((sum, r) => sum + (r.planQty ?? 0), 0))
/** 左栏标题的待装柜件数（过滤前的候选行合计） */
const candidateCount = computed(() => poolRows.value.reduce((sum, r) => sum + (r.waitLoadQty ?? 0), 0))

/** 行上限 = 待装柜数 + 本柜原本次装柜数 */
const limitOf = (row: LoadRow) => row.waitLoadQty + row.originPlanQty
const isOver = (row: LoadRow) => (row.planQty ?? 0) > limitOf(row)
/** 【确定】拦两类：单行超上限 / 右栏行数量无效（清空或 0，必须填数或点移出，避免被当成移出悄悄删明细） */
const hasOver = computed(() => rows.value.some(isOver) || rows.value.some(isInvalidQty))
/** 行体积 / 行重量：公式同后端（外箱优先，没外箱按单件估），见 loadCalc.ts */
const rowVolume = (row: LoadRow) => calcVolume(row, row.planQty ?? 0)
const rowWeight = (row: LoadRow) => calcWeight(row, row.planQty ?? 0)

const overTitle = computed(() => {
  if (!calc.value) return ''
  const parts: string[] = []
  if (calc.value.volumeOver) parts.push('已超容量')
  if (calc.value.weightOver) parts.push('超重量')
  return parts.join(' / ')
})

/** 打开：传柜子详情 + 该船讯目的国的候选行（waiting-list 已按国家取）；初始化见 buildCartRows（只有已装行在右栏）。
 *  destCountry 是船讯的目的国（v1.33）：柜子的仓可空，货按国家匹配，弹窗顶部显示它 */
const open = (payload: { container: JscContainerDetailVO; waiting: JscWaitingCargoRowVO[]; destCountry?: string }) => {
  container.value = payload.container
  destCountry.value = payload.destCountry || ''
  rows.value = buildCartRows(payload.container, payload.waiting)
  removedIds.value = []
  adjustDrafts.value = new Map()
  keyword.value = ''
  dialogVisible.value = true
  closeGuard.reset()
  recalc()
}

/** 【加入】：该行进右栏；本会话里点过移出又反悔加回来的，从移出名单里撤回 */
const addToCart = (row: LoadRow) => {
  addToCartRow(row)
  if (row.loadItemId) removedIds.value = removedIds.value.filter((id) => id !== row.loadItemId)
  recalc()
}

/** 【移出】：退回左栏（已装行登记 removedLoadItemIds 保存时真删，本次才加的行只是退回） */
const removeRow = (row: LoadRow) => {
  removeCartRow(removedIds.value, row)
  recalc()
}

/** 实时算体积 / 重量：后端 load-calc 按“库里已保存的明细”算，看不到弹窗里没保存的改动，所以这里按行自己算（公式同后端，见 loadCalc.ts） */
const recalc = () => {
  if (!container.value) return
  const items = rows.value.filter((r) => (r.planQty ?? 0) > 0)
  let volume = 0
  let weight = 0
  let missing = 0
  let estimated = 0
  items.forEach((r) => {
    const v = rowVolume(r)
    volume += v.value
    if (v.estimated) estimated++
    const w = rowWeight(r)
    if (w.missing) missing++
    else weight += w.value
  })
  const limitV = container.value.capacityVolume ?? 0
  const limitW = container.value.weightLimit ?? 0
  calc.value = {
    volumeUsed: Number(volume.toFixed(4)),
    volumeLimit: limitV,
    weightUsed: Number(weight.toFixed(4)),
    weightLimit: limitW,
    volumeOver: limitV > 0 && volume > limitV,
    weightOver: limitW > 0 && weight > limitW,
    volumePercent: limitV > 0 ? Number(((volume / limitV) * 100).toFixed(1)) : 0,
    weightPercent: limitW > 0 ? Number(((weight / limitW) * 100).toFixed(1)) : 0,
    missingGrossCount: missing,
    estimatedVolumeCount: estimated
  }
}

// ======================== 改行 ========================
const adjustError = computed(() => {
  const r = adjustRow.value
  if (!r) return ''
  const next = adjustForm.newShippedQty ?? 0
  if (next > r.qty) return `调后已出数不能超过采购数 ${formatNumber(r.qty)}`
  if (next < r.loadedQty + r.bulkQty) return `调后已出数不能低于已装柜数 + 已走散货数 ${formatNumber(r.loadedQty + r.bulkQty)}`
  if (next > r.shippedQty && !adjustForm.readyDate) return '调大时要先填货好日期'
  return ''
})

const openAdjust = (row: LoadRow) => {
  adjustRow.value = row
  adjustForm.newShippedQty = row.shippedQty
  adjustForm.readyDate = row.readyDate ?? null
  adjustVisible.value = true
}

const confirmAdjust = () => {
  if (adjustError.value || !adjustRow.value) return
  adjustDrafts.value.set(adjustRow.value.poItemId, { ...adjustForm })
  adjustRow.value.shippedQty = adjustForm.newShippedQty
  // 待装柜数 = 调后已出数 − 已装柜数 − 已走散货数（§3.10 不变量 loaded + bulk <= shipped <= qty；上面 adjustError 已保证不为负）
  adjustRow.value.waitLoadQty = adjustForm.newShippedQty - adjustRow.value.loadedQty - adjustRow.value.bulkQty
  adjustVisible.value = false
  recalc()
}

// ======================== 提交 ========================
const buildPayload = (force: boolean): ContainerApi.JscSaveLoadReqVO =>
  buildLoadPayload(
    container.value!,
    rows.value,
    removedIds.value,
    [...adjustDrafts.value.entries()].map(([poItemId, a]) => ({
      poItemId,
      newShippedQty: a.newShippedQty,
      readyDate: a.readyDate ?? null
    })),
    force
  )

/**
 * 【确定】：弹窗里实时算出来超容量 / 超重量 → 第一次弹“已超容量/超重量”，【返回修改】【仍然要装】→ 仍然要装 force = true 放行。
 * 后端 LOAD_OVER_CAPACITY 是兜底（它在弹窗之外提交的才拦，比如弹窗开着时别人也在装）；
 * 全局 axios 拦截器只透出 msg、不透出 data，所以这里不用后端错误里的 volumeUsed 等，用本地算的。
 */
const submitForm = async () => {
  if (!container.value || hasOver.value) return
  const over = !!(calc.value?.volumeOver || calc.value?.weightOver)
  if (over) {
    try {
      await ElMessageBox.confirm(`${overTitle.value}。仍然要装？`, '超容量 / 超重量', {
        confirmButtonText: '仍然要装',
        cancelButtonText: '返回修改',
        type: 'warning'
      })
    } catch {
      return
    }
  }
  loading.value = true
  try {
    const data = await ContainerApi.saveContainerLoad(buildPayload(over))
    afterSave(data)
  } finally {
    loading.value = false
  }
}

const afterSave = (data: ContainerApi.JscSaveLoadRespVO) => {
  dialogVisible.value = false
  const lines: string[] = ['装柜已保存']
  if (data?.missingGrossCount) lines.push(`有 ${data.missingGrossCount} 行没填毛重，未校验重量`)
  message.success(lines.join('；'))
  if (data?.estimatedVolumeCount) {
    message.notifyWarning(`有 ${data.estimatedVolumeCount} 行商品没填外箱尺寸，体积是估算的；去商品页补外箱尺寸才是准确值`)
  }
  if (data?.missingFields?.length) {
    message.notifyWarning(`以下字段空着：${data.missingFields.map((f) => `${f.sku} 缺${f.field}`).join('、')}`)
  }
  emit('success')
}

defineExpose({ open })
</script>

<style lang="scss" scoped>
/* 区块面板：本次装柜 / 候选货 各一个，有边界感 */
.jsc-load-dialog__panel {
  padding: 12px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;
  background: var(--el-fill-color-lighter);
}

/* 候选货卡片网格：自适应列宽，超过 6 张容器内滚动 */
.jsc-load-dialog__cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 10px;
  max-height: 240px;
  overflow-y: auto;
}

/* 候选货卡片 */
.jsc-load-dialog__card {
  padding: 10px 12px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;
  background: var(--el-bg-color);
  &:hover {
    border-color: var(--el-color-primary);
  }
}

/* 候选区空态：在卡片网格里居中 */
.jsc-load-dialog__empty {
  grid-column: 1 / -1;
  padding: 24px 0;
  text-align: center;
}

/* 本次装柜数超过待装柜数：输入框标红 */
.jsc-load-dialog__over :deep(.el-input__inner) {
  color: var(--el-color-danger);
}
</style>
