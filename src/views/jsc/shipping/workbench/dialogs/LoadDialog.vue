<template>
  <!-- 装柜弹窗（带明细表，960px 以上；03「装柜弹窗」）：顶部仓 / 容量 / 重量；候选行只列该仓；load-calc 实时；超容量红 + 【返回修改】【仍然要装】 -->
  <Dialog
    v-model="dialogVisible"
    title="装柜"
    width="1100px"
    :before-close="closeGuard.beforeClose"
  >
    <!-- 顶部：该柜的海外仓、总容量、重量上限 -->
    <div class="mb-12px flex flex-wrap items-center gap-x-24px gap-y-6px text-14px">
      <span>海外仓：<b>{{ container?.warehouseName || '-' }}</b></span>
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

    <div class="mb-8px flex flex-wrap items-center gap-8px">
      <el-input v-model="keyword" placeholder="供应商 / SKU" clearable class="!w-220px" size="small" />
      <span class="text-12px text-gray-400">候选行只列目的海外仓 = 本柜仓、待装柜数 &gt; 0 的采购单行（走散货、已关闭的不出现）</span>
    </div>

    <el-table :data="visibleRows" border size="small" max-height="420">
      <el-table-column label="采购单号" prop="purchaseOrderNo" width="150" show-overflow-tooltip />
      <el-table-column label="供应商" prop="supplierName" min-width="120" show-overflow-tooltip />
      <el-table-column label="项目" prop="projectName" min-width="100" show-overflow-tooltip />
      <el-table-column label="SKU" prop="productSku" width="120" show-overflow-tooltip />
      <el-table-column label="品名" prop="productName" min-width="130" show-overflow-tooltip />
      <el-table-column label="账期" width="70" align="right">
        <template #default="{ row }">{{ row.paymentDays ?? '-' }}</template>
      </el-table-column>
      <el-table-column label="结算方式" width="80" align="center">
        <template #default="{ row }">{{ settleMethodText(row.settleMethod) }}</template>
      </el-table-column>
      <el-table-column label="采购数" width="80" align="right">
        <template #default="{ row }">{{ formatNumber(row.qty) }}</template>
      </el-table-column>
      <el-table-column label="已出数" width="80" align="right">
        <template #default="{ row }">{{ formatNumber(row.shippedQty) }}</template>
      </el-table-column>
      <el-table-column label="已装柜数" width="80" align="right">
        <template #default="{ row }">{{ formatNumber(row.loadedQty) }}</template>
      </el-table-column>
      <el-table-column label="已走散货数" width="90" align="right">
        <template #default="{ row }">{{ formatNumber(row.bulkQty) }}</template>
      </el-table-column>
      <el-table-column label="待装柜数" width="90" align="right">
        <template #default="{ row }">{{ formatNumber(row.waitLoadQty) }}</template>
      </el-table-column>
      <el-table-column label="单件体积" width="90" align="right">
        <template #default="{ row }">{{ formatNumber(row.unitVolume) }}</template>
      </el-table-column>
      <el-table-column label="单件毛重" width="90" align="right">
        <template #default="{ row }">{{ row.unitGrossWeight == null ? '未填' : formatNumber(row.unitGrossWeight) }}</template>
      </el-table-column>
      <el-table-column label="本次装柜数" width="150">
        <!-- 单行本次装柜数 > 待装柜数（含本柜原本次装柜数）→ 红、拦 -->
        <template #default="{ row }">
          <el-input-number
            v-model="row.planQty"
            :min="0"
            :precision="0"
            :controls="false"
            size="small"
            :class="{ 'jsc-load-dialog__over': isOver(row) }"
            class="!w-1/1"
            @change="recalc"
          />
          <div v-if="isOver(row)" class="text-12px leading-16px text-red-500">超过待装柜数 {{ formatNumber(limitOf(row)) }}</div>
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
      <el-table-column label="行重量" width="90" align="right">
        <template #default="{ row }">{{ rowWeight(row).missing ? '未填' : formatNumber(rowWeight(row).value) }}</template>
      </el-table-column>
      <el-table-column label="操作" width="110" align="center" fixed="right">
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
          <!-- 已装进这个柜的行：可移出柜子（移出 = 这行的待装柜数加回来） -->
          <el-button
            v-if="row.loadItemId"
            link
            type="danger"
            @click="removeRow(row)"
          >
            移出
          </el-button>
        </template>
      </el-table-column>
      <template #empty>
        <span class="text-13px text-gray-500">这个仓没有等装柜的货</span>
      </template>
    </el-table>

    <!-- 底部实时：已用体积 / 总容量、已用重量 / 重量上限，带百分比 -->
    <div class="mt-12px flex flex-wrap items-center gap-x-24px gap-y-6px text-14px">
      <span :class="{ 'text-red-500': calc?.volumeOver }">
        已用体积 <b>{{ formatNumber(calc?.volumeUsed) }}</b> / {{ formatNumber(calc?.volumeLimit) }} m³
        <el-tag v-if="calc" :type="calc.volumeOver ? 'danger' : 'info'" size="small" class="ml-4px">{{ formatPercent(calc.volumePercent) }}</el-tag>
      </span>
      <span :class="{ 'text-red-500': calc?.weightOver }">
        已用重量 <b>{{ formatNumber(calc?.weightUsed) }}</b> / {{ formatNumber(calc?.weightLimit) }} kg
        <el-tag v-if="calc" :type="calc.weightOver ? 'danger' : 'info'" size="small" class="ml-4px">{{ formatPercent(calc.weightPercent) }}</el-tag>
      </span>
      <span v-if="calc?.missingGrossCount" class="text-12px text-gray-400">
        有 {{ calc.missingGrossCount }} 行没填毛重，未校验重量
      </span>
      <span v-if="calc?.estimatedVolumeCount" class="text-12px text-orange-500">
        有 {{ calc.estimatedVolumeCount }} 行商品没填外箱尺寸，体积是估算的（去商品页补外箱尺寸才是准确值）
      </span>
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
import * as ContainerApi from '@/api/jsc/shipping/container'
import type {
  JscContainerDetailVO,
  JscLoadCalcVO,
  JscLoadItemVO,
  JscPackParams,
  JscWaitingCargoRowVO
} from '@/api/jsc/shipping/container'
import { JscSettleMethodEnum } from '@/api/jsc/purchase/order'
import { formatNumber, formatPercent } from '@/views/jsc/components/format'
import { rowVolume as calcVolume, rowWeight as calcWeight } from '@/views/jsc/components/loadCalc'
import { useDirtyClose } from '@/views/jsc/components/useDirtyClose'

/**
 * 装柜弹窗（03 页签②；仅待装柜状态）。已装进这个柜的行可改本次装柜数、可移出；
 * 候选行只列待装柜数 > 0 且目的仓 = 柜子的仓；超容量 / 超重量：【确定】→ 第一次弹【返回修改】【仍然要装】。
 * 截单冻结：【装柜】按钮已置灰；弹窗里点【确定】被拦（后端 LOAD_SI_FROZEN，force 也不能绕）。
 */
defineOptions({ name: 'JscLoadDialog' })

const message = useMessage()
const emit = defineEmits<{ success: [] }>()

/** 弹窗里的一行 = 候选行 / 已装行 + 可改的 planQty；包装参数来自 JscPackParams（按外箱实时算行体积 / 重量） */
type LoadRow = JscPackParams & {
  loadItemId?: number
  poItemId: number
  purchaseOrderNo: string
  supplierName?: string | null
  projectName?: string | null
  productSku?: string | null
  productName?: string | null
  paymentDays?: number | null
  settleMethod?: string | null
  qty: number
  shippedQty: number
  loadedQty: number
  bulkQty: number
  readyDate?: string | null
  /** 整行待装柜数（不含本柜原本次装柜数） */
  waitLoadQty: number
  /** 本柜原本次装柜数（已在本柜的行才有；新行 0） */
  originPlanQty: number
  planQty: number
}

const dialogVisible = ref(false)
const loading = ref(false)
const container = ref<JscContainerDetailVO>()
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

const settleMethodText = (method?: string | null) =>
  method === JscSettleMethodEnum.BUYOUT ? '买单' : method === JscSettleMethodEnum.NORMAL ? '正报' : '-'

const visibleRows = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  if (!kw) return rows.value
  return rows.value.filter(
    (r) =>
      (r.supplierName || '').toLowerCase().includes(kw) || (r.productSku || '').toLowerCase().includes(kw)
  )
})

/** 行上限 = 待装柜数 + 本柜原本次装柜数 */
const limitOf = (row: LoadRow) => row.waitLoadQty + row.originPlanQty
const isOver = (row: LoadRow) => (row.planQty ?? 0) > limitOf(row)
const hasOver = computed(() => rows.value.some(isOver))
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

/** 打开：传柜子详情 + 该仓候选行（waiting-list 已按仓取） */
const open = (payload: { container: JscContainerDetailVO; waiting: JscWaitingCargoRowVO[] }) => {
  container.value = payload.container
  const inContainer = new Map(payload.container.loadItems.map((i) => [i.poItemId, i]))
  const merged: LoadRow[] = payload.waiting.map((w) => {
    const hit = inContainer.get(w.id)
    if (hit) inContainer.delete(w.id)
    // 数量链：已在本柜的行用 loadItems 里的四格；新行 waiting-list 没返回 qty / shippedQty，按 待装柜数 + 已装柜数 推
    const loadedQty = hit?.loadedQty ?? 0
    const bulkQty = hit?.bulkQty ?? 0
    return {
      loadItemId: hit?.id,
      poItemId: w.id,
      purchaseOrderNo: w.purchaseOrderNo,
      supplierName: w.supplierName,
      projectName: w.projectName,
      productSku: w.productSku,
      productName: w.productName,
      paymentDays: w.paymentDays,
      settleMethod: w.settleMethod,
      qty: hit?.qty ?? w.waitLoadQty + loadedQty + bulkQty,
      shippedQty: hit?.shippedQty ?? w.waitLoadQty + loadedQty,
      loadedQty,
      bulkQty,
      unitVolume: w.unitVolume,
      unitGrossWeight: w.unitGrossWeight,
      packQty: w.packQty,
      hasOuterPack: w.hasOuterPack,
      boxLength: w.boxLength,
      boxWidth: w.boxWidth,
      boxHeight: w.boxHeight,
      boxGrossWeight: w.boxGrossWeight,
      readyDate: hit?.readyDate ?? w.readyDate ?? null,
      waitLoadQty: w.waitLoadQty,
      originPlanQty: hit?.planQty ?? 0,
      planQty: hit?.planQty ?? w.waitLoadQty
    }
  })
  // 已在本柜、但整行待装柜数 = 0 的行（候选列表里不出现）也要列出来，才能改本次装柜数 / 移出
  payload.container.loadItems.forEach((i) => {
    if (!inContainer.has(i.poItemId)) return
    merged.push(fromLoadItem(inContainer.get(i.poItemId)!))
  })
  rows.value = merged
  removedIds.value = []
  adjustDrafts.value = new Map()
  keyword.value = ''
  dialogVisible.value = true
  closeGuard.reset()
  recalc()
}

const fromLoadItem = (i: JscLoadItemVO): LoadRow => ({
  loadItemId: i.id,
  poItemId: i.poItemId,
  purchaseOrderNo: i.purchaseOrderNo,
  supplierName: i.supplierName,
  projectName: i.projectName,
  productSku: i.productSku,
  productName: i.productName,
  paymentDays: i.paymentDays,
  settleMethod: i.settleMethod,
  qty: i.qty,
  shippedQty: i.shippedQty,
  loadedQty: i.loadedQty,
  bulkQty: i.bulkQty,
  unitVolume: i.unitVolume,
  unitGrossWeight: i.unitGrossWeight,
  packQty: i.packQty,
  hasOuterPack: i.hasOuterPack,
  boxLength: i.boxLength,
  boxWidth: i.boxWidth,
  boxHeight: i.boxHeight,
  boxGrossWeight: i.boxGrossWeight,
  readyDate: i.readyDate ?? null,
  waitLoadQty: i.waitLoadQty,
  originPlanQty: i.planQty,
  planQty: i.planQty
})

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

const removeRow = (row: LoadRow) => {
  if (!row.loadItemId) {
    rows.value = rows.value.filter((r) => r !== row)
    return
  }
  removedIds.value = [...removedIds.value, row.loadItemId]
  rows.value = rows.value.filter((r) => r !== row)
  recalc()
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
const buildPayload = (force: boolean): ContainerApi.JscSaveLoadReqVO => {
  const items = rows.value
    .filter((r) => (r.planQty ?? 0) > 0)
    .map((r) => ({ loadItemId: r.loadItemId, poItemId: r.poItemId, planQty: r.planQty }))
  // 已在本柜但本次装柜数改成 0 = 移出
  const zeroRows = rows.value.filter((r) => r.loadItemId && (r.planQty ?? 0) === 0)
  const removed = [...removedIds.value, ...zeroRows.map((r) => r.loadItemId!)]
  return {
    containerId: container.value!.id,
    items,
    removedLoadItemIds: removed,
    adjustRows: [...adjustDrafts.value.entries()].map(([poItemId, a]) => ({
      poItemId,
      newShippedQty: a.newShippedQty,
      readyDate: a.readyDate ?? undefined
    })),
    force
  }
}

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
/* 本次装柜数超过待装柜数：输入框标红 */
.jsc-load-dialog__over :deep(.el-input__inner) {
  color: var(--el-color-danger);
}
</style>
