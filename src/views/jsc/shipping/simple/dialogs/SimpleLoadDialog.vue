<template>
  <Dialog
    v-model="visible"
    :title="`装入货物 · ${containerTitle}`"
    width="1020px"
  >
    <div v-loading="loading">
      <!-- ① 本柜已装货物 + 实时容积/限重双进度条 -->
      <div class="sec-box mb-14px">
        <div class="sec-hd">
          <span class="font-600">① 本柜已装货物（可直接改数量或点【移出】退回待装池）</span>
          <el-tag size="small" type="info" class="ml-8px">
            {{ cartRows.length }} 行 · {{ fmtInt(cartQtyTotal) }} 件
          </el-tag>
          <el-tag v-if="volumeOver" size="small" type="danger" class="ml-auto">体积超容积</el-tag>
          <el-tag v-else-if="weightOver" size="small" type="danger" class="ml-auto">毛重超限重</el-tag>
        </div>
        <div class="cap-bar">
          <div class="cap-item">
            <span class="cap-label">体积</span>
            <el-progress
              :percentage="Math.min(100, volumePercent)"
              :status="volumeOver ? 'exception' : volumePercent >= 90 ? 'warning' : undefined"
              :show-text="false"
              class="flex-1"
            />
            <span class="cap-val" :class="{ 'text-red-500 font-600': volumeOver }">
              {{ fmtNum(cartVolume) }} / {{ fmtNum(capVolume) }} m³（{{ volumePercent }}%）
            </span>
          </div>
          <div class="cap-item">
            <span class="cap-label">毛重</span>
            <el-progress
              :percentage="Math.min(100, weightPercent)"
              :status="weightOver ? 'exception' : weightPercent >= 90 ? 'warning' : undefined"
              :show-text="false"
              class="flex-1"
            />
            <span class="cap-val" :class="{ 'text-red-500 font-600': weightOver }">
              {{ fmtNum(cartWeight, 1) }} / {{ fmtNum(capWeight, 0) }} kg（{{ weightPercent }}%）
            </span>
          </div>
        </div>

        <el-table :data="cartRows" size="small" max-height="230" border empty-text="本柜暂未装货，请在下方候选池点击【+ 加入本柜】">
          <el-table-column prop="purchaseOrderNo" label="采购单号" width="145" />
          <el-table-column prop="supplierName" label="供应商" width="120" show-overflow-tooltip />
          <el-table-column label="SKU / 品名" min-width="180" show-overflow-tooltip>
            <template #default="{ row }">
              <span class="font-mono font-500">{{ row.productSku }}</span>
              <span class="ml-6px text-gray-500">{{ row.productName }}</span>
            </template>
          </el-table-column>
          <el-table-column label="结算" width="70" align="center">
            <template #default="{ row }">
              <el-tag size="small" :type="row.settleMethod === 'BUYOUT' ? 'warning' : 'primary'">
                {{ settleLabel(row.settleMethod) }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="本次装柜数" width="135" align="right">
            <template #default="{ row }">
              <el-input-number
                v-model="row.planQty"
                :min="1"
                :max="row.maxAllowed"
                :precision="0"
                size="small"
                controls-position="right"
                class="!w-110px"
              />
            </template>
          </el-table-column>
          <el-table-column label="待装池剩余" width="95" align="right">
            <template #default="{ row }">
              <span class="text-gray-500">{{ fmtInt(row.maxAllowed - (row.planQty || 0)) }} 件</span>
            </template>
          </el-table-column>
          <el-table-column label="占体积 m³" width="90" align="right">
            <template #default="{ row }">
              {{ fmtNum(calcRowVolume(row.planQty, row)) }}
            </template>
          </el-table-column>
          <el-table-column label="毛重 kg" width="90" align="right">
            <template #default="{ row }">
              {{ fmtNum(calcRowWeight(row.planQty, row), 1) }}
            </template>
          </el-table-column>
          <el-table-column label="操作" width="72" align="center">
            <template #default="{ row }">
              <el-button link type="danger" size="small" @click="removeFromCart(row.poItemId)">移出</el-button>
            </template>
          </el-table-column>
        </el-table>
      </div>

      <!-- ② 同目的国待装柜候选池 -->
      <div class="sec-box">
        <div class="sec-hd">
          <span class="font-600">② 待装柜候选货（{{ destCountryLabel }} · 可填部分数量再点【+ 加入本柜】）</span>
          <el-input
            v-model="poolKeyword"
            size="small"
            clearable
            placeholder="搜 SKU / 品名 / 供应商 / 采购单号"
            class="!w-240px ml-auto"
          />
        </div>
        <el-table :data="filteredPoolRows" size="small" max-height="240" border empty-text="当前目的国没有可装的待装柜货物">
          <el-table-column prop="purchaseOrderNo" label="采购单号" width="145" />
          <el-table-column prop="supplierName" label="供应商" width="120" show-overflow-tooltip />
          <el-table-column label="SKU / 品名" min-width="180" show-overflow-tooltip>
            <template #default="{ row }">
              <span class="font-mono font-500">{{ row.productSku }}</span>
              <span class="ml-6px text-gray-500">{{ row.productName }}</span>
            </template>
          </el-table-column>
          <el-table-column label="结算" width="70" align="center">
            <template #default="{ row }">
              <el-tag size="small" :type="row.settleMethod === 'BUYOUT' ? 'warning' : 'primary'">
                {{ settleLabel(row.settleMethod) }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="待装池剩余" width="95" align="right">
            <template #default="{ row }">
              <span class="font-500">{{ fmtInt(row.remainQty) }} 件</span>
            </template>
          </el-table-column>
          <el-table-column label="要装多少件" width="130" align="right">
            <template #default="{ row }">
              <el-input-number
                v-model="poolAddQty[row.poItemId]"
                :min="1"
                :max="row.remainQty"
                :precision="0"
                size="small"
                controls-position="right"
                class="!w-105px"
              />
            </template>
          </el-table-column>
          <el-table-column label="预计体积" width="90" align="right">
            <template #default="{ row }">
              {{ fmtNum(calcRowVolume(poolAddQty[row.poItemId] || row.remainQty, row)) }} m³
            </template>
          </el-table-column>
          <el-table-column label="操作" width="105" align="center">
            <template #default="{ row }">
              <el-button type="primary" link size="small" @click="addToCart(row)">+ 加入本柜</el-button>
            </template>
          </el-table-column>
        </el-table>
      </div>

      <div class="mt-8px text-12px text-gray-400">
        支持部分装柜：修改「要装多少件」后点【+ 加入本柜】，其余件数保留在待装池供其他柜子装入；上方本柜列表也可随时增减数量或移出。
      </div>
    </div>

    <template #footer>
      <div class="flex items-center justify-between w-full">
        <span class="text-12px text-gray-500">保存后同步更新本柜明细与「待装柜货物」余量</span>
        <div>
          <el-button @click="visible = false">取消</el-button>
          <el-button type="primary" :loading="submitting" @click="handleSave">保存装柜</el-button>
        </div>
      </div>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import * as SimpleApi from '@/api/jsc/shipping/simple'
import type {
  SimpleContainerVO,
  SimpleVesselDetailRespVO,
  SimpleWaitingCargoRow
} from '@/api/jsc/shipping/simple'
import { calcRowVolume, calcRowWeight, fmtInt, fmtNum, settleLabel } from '../simpleHelpers'

defineOptions({ name: 'JscSimpleLoadDialog' })

interface CartRow {
  loadItemId?: number
  poItemId: number
  purchaseOrderNo: string
  supplierName: string
  productSku: string
  productName: string
  settleMethod?: string
  planQty: number
  /** 当前池剩余 + 本柜原装数量 = 本柜对该采购单行的最大可装上限 */
  maxAllowed: number
  unitVolume?: number
  unitGrossWeight?: number
  packQty?: number
  hasOuterPack?: boolean
  boxLength?: number
  boxWidth?: number
  boxHeight?: number
  boxGrossWeight?: number
}

const message = useMessage()
const emit = defineEmits<{ success: [] }>()

const visible = ref(false)
const loading = ref(false)
const submitting = ref(false)

const containerId = ref(0)
const containerTitle = ref('')
const destCountry = ref('')
const destCountryLabel = ref('')
const capVolume = ref(67.7)
const capWeight = ref(26500)
const originalLoadIds = ref<Map<number, number>>(new Map())

const cartRows = ref<CartRow[]>([])
const basePoolMap = ref<Map<number, SimpleWaitingCargoRow>>(new Map())
const poolAddQty = reactive<Record<number, number>>({})
const poolKeyword = ref('')

const cartQtyTotal = computed(() => cartRows.value.reduce((s, r) => s + Number(r.planQty || 0), 0))
const cartVolume = computed(() =>
  cartRows.value.reduce((s, r) => s + calcRowVolume(r.planQty, r), 0)
)
const cartWeight = computed(() =>
  cartRows.value.reduce((s, r) => s + calcRowWeight(r.planQty, r), 0)
)
const volumePercent = computed(() =>
  capVolume.value > 0 ? Math.round((cartVolume.value / capVolume.value) * 1000) / 10 : 0
)
const weightPercent = computed(() =>
  capWeight.value > 0 ? Math.round((cartWeight.value / capWeight.value) * 1000) / 10 : 0
)
const volumeOver = computed(() => capVolume.value > 0 && cartVolume.value > capVolume.value)
const weightOver = computed(() => capWeight.value > 0 && cartWeight.value > capWeight.value)

/** 动态计算下区候选池每一行的实时剩余可装数 */
const filteredPoolRows = computed(() => {
  const kw = poolKeyword.value.trim().toLowerCase()
  const cartByPo = new Map<number, CartRow>()
  for (const c of cartRows.value) cartByPo.set(c.poItemId, c)

  const list: (SimpleWaitingCargoRow & { remainQty: number })[] = []
  for (const [poItemId, raw] of basePoolMap.value.entries()) {
    const inCart = cartByPo.get(poItemId)
    const remainQty = inCart
      ? Math.max(0, inCart.maxAllowed - Number(inCart.planQty || 0))
      : raw.waitLoadQty
    if (remainQty <= 0) continue
    if (kw) {
      const hit =
        (raw.productSku || '').toLowerCase().includes(kw) ||
        (raw.productName || '').toLowerCase().includes(kw) ||
        (raw.supplierName || '').toLowerCase().includes(kw) ||
        (raw.purchaseOrderNo || '').toLowerCase().includes(kw)
      if (!hit) continue
    }
    list.push({ ...raw, remainQty })
    if (!poolAddQty[poItemId] || poolAddQty[poItemId] > remainQty) {
      poolAddQty[poItemId] = remainQty
    }
  }
  return list
})

const open = async (vessel: SimpleVesselDetailRespVO, container: SimpleContainerVO) => {
  containerId.value = container.id
  containerTitle.value = `${container.containerNo || '未填柜号'}（${container.containerType}）`
  destCountry.value = vessel.destCountry
  destCountryLabel.value = vessel.destCountryLabel || vessel.destCountry
  capVolume.value = Number(container.capacityVolume || 67.7)
  capWeight.value = Number(container.weightLimit || 26500)
  poolKeyword.value = ''
  visible.value = true
  loading.value = true

  originalLoadIds.value = new Map()
  cartRows.value = container.loadItems.map((it) => {
    originalLoadIds.value.set(it.poItemId, it.id)
    return {
      loadItemId: it.id,
      poItemId: it.poItemId,
      purchaseOrderNo: it.purchaseOrderNo,
      supplierName: it.supplierName,
      productSku: it.productSku,
      productName: it.productName,
      settleMethod: it.settleMethod,
      planQty: it.planQty,
      maxAllowed: it.planQty + Number(it.poolRemainQty || 0),
      unitVolume: it.unitVolume,
      unitGrossWeight: it.unitGrossWeight,
      packQty: it.packQty,
      hasOuterPack: it.hasOuterPack,
      boxLength: it.boxLength,
      boxWidth: it.boxWidth,
      boxHeight: it.boxHeight,
      boxGrossWeight: it.boxGrossWeight
    }
  })

  try {
    const resp = await SimpleApi.getWaitingCargo({ countryCode: vessel.destCountry })
    const map = new Map<number, SimpleWaitingCargoRow>()
    for (const g of resp.groups || []) {
      for (const r of g.rows || []) {
        map.set(r.poItemId, r)
      }
    }
    // 本柜已装但待装池恰好已归 0 的行，也补进 basePoolMap（方便用户移出后还能重新装回）
    for (const c of cartRows.value) {
      if (!map.has(c.poItemId)) {
        map.set(c.poItemId, {
          poItemId: c.poItemId,
          purchaseOrderId: 0,
          purchaseOrderNo: c.purchaseOrderNo,
          supplierId: 0,
          supplierName: c.supplierName,
          settleMethod: c.settleMethod,
          productId: 0,
          productSku: c.productSku,
          productName: c.productName,
          waitLoadQty: c.maxAllowed,
          unitVolume: c.unitVolume,
          unitGrossWeight: c.unitGrossWeight,
          packQty: c.packQty,
          hasOuterPack: c.hasOuterPack,
          boxLength: c.boxLength,
          boxWidth: c.boxWidth,
          boxHeight: c.boxHeight,
          boxGrossWeight: c.boxGrossWeight,
          waitDays: 0,
          stagnant: false
        })
      } else {
        // 如果行既在待装池又有本柜原装，把 totalAvailable 校准到 maxAllowed
        const existing = map.get(c.poItemId)!
        c.maxAllowed = c.planQty + existing.waitLoadQty
      }
    }
    basePoolMap.value = map
    Object.keys(poolAddQty).forEach((k) => delete poolAddQty[Number(k)])
    for (const [poItemId, r] of map.entries()) {
      const inCart = cartRows.value.find((c) => c.poItemId === poItemId)
      const remain = inCart ? Math.max(0, inCart.maxAllowed - inCart.planQty) : r.waitLoadQty
      if (remain > 0) poolAddQty[poItemId] = remain
    }
  } finally {
    loading.value = false
  }
}

const addToCart = (row: SimpleWaitingCargoRow & { remainQty: number }) => {
  const qty = Math.min(Math.max(1, Number(poolAddQty[row.poItemId] || row.remainQty)), row.remainQty)
  const existing = cartRows.value.find((c) => c.poItemId === row.poItemId)
  if (existing) {
    existing.planQty = Math.min(existing.maxAllowed, existing.planQty + qty)
  } else {
    cartRows.value.push({
      loadItemId: originalLoadIds.value.get(row.poItemId),
      poItemId: row.poItemId,
      purchaseOrderNo: row.purchaseOrderNo,
      supplierName: row.supplierName,
      productSku: row.productSku,
      productName: row.productName,
      settleMethod: row.settleMethod,
      planQty: qty,
      maxAllowed: row.remainQty,
      unitVolume: row.unitVolume,
      unitGrossWeight: row.unitGrossWeight,
      packQty: row.packQty,
      hasOuterPack: row.hasOuterPack,
      boxLength: row.boxLength,
      boxWidth: row.boxWidth,
      boxHeight: row.boxHeight,
      boxGrossWeight: row.boxGrossWeight
    })
  }
  const newRemain = row.remainQty - qty
  if (newRemain > 0) poolAddQty[row.poItemId] = newRemain
}

const removeFromCart = (poItemId: number) => {
  const idx = cartRows.value.findIndex((c) => c.poItemId === poItemId)
  if (idx >= 0) {
    const removed = cartRows.value[idx]
    cartRows.value.splice(idx, 1)
    // 把 maxAllowed 反映到 basePoolMap 以便立即可重加
    const raw = basePoolMap.value.get(poItemId)
    if (raw) {
      raw.waitLoadQty = removed.maxAllowed
      poolAddQty[poItemId] = removed.maxAllowed
    }
  }
}

const handleSave = async () => {
  submitting.value = true
  try {
    const keptPoSet = new Set(cartRows.value.map((c) => c.poItemId))
    const removedLoadItemIds: number[] = []
    for (const [poItemId, loadId] of originalLoadIds.value.entries()) {
      if (!keptPoSet.has(poItemId)) removedLoadItemIds.push(loadId)
    }
    await SimpleApi.saveSimpleLoad({
      containerId: containerId.value,
      items: cartRows.value.map((c) => ({
        loadItemId: c.loadItemId,
        poItemId: c.poItemId,
        planQty: Number(c.planQty)
      })),
      removedLoadItemIds
    })
    message.success('已保存本柜装柜明细')
    visible.value = false
    emit('success')
  } finally {
    submitting.value = false
  }
}

defineExpose({ open })
</script>

<style scoped lang="scss">
.sec-box {
  border: 1px solid var(--el-border-color-light);
  border-radius: 6px;
  overflow: hidden;
  background: var(--el-bg-color);
}
.sec-hd {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 12px;
  background: var(--el-fill-color-light);
  border-bottom: 1px solid var(--el-border-color-light);
  font-size: 13px;
}
.cap-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  padding: 8px 12px;
  border-bottom: 1px solid var(--el-border-color-lighter);
  background: var(--el-fill-color-blank);
  font-size: 12px;
}
.cap-item {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  min-width: 240px;
}
.cap-label {
  color: var(--el-text-color-secondary);
  white-space: nowrap;
}
.cap-val {
  white-space: nowrap;
  color: var(--el-text-color-regular);
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}
</style>
