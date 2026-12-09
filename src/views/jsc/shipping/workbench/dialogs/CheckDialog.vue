<template>
  <!-- 核对弹窗（带明细表，960px 以上；03「核对弹窗」）：上半原文、下半按供应商分块、实装数三色、多装上限提示 -->
  <Dialog
    v-model="dialogVisible"
    :title="isRecheck ? '重新核对' : '核对'"
    width="1100px"
    :before-close="closeGuard.beforeClose"
  >
    <!-- 上半：粘贴供应商微信原文，只存档留证 -->
    <el-form label-width="90px">
      <el-form-item label="供应商原文">
        <el-input
          v-model="feedbackText"
          type="textarea"
          :rows="3"
          placeholder="粘贴供应商微信原文，只存档留证，系统不解析"
        />
      </el-form-item>
    </el-form>

    <!-- 下半：该柜全部 SKU 行，按供应商分块（和装货顺序一致）；超商检底账的行整行标黄（03 857 行，只提醒不拦确认） -->
    <div v-for="(block, bi) in blocks" :key="block.supplierId" class="mb-12px">
      <div class="mb-6px flex items-center text-14px">
        <span class="mr-8px text-gray-400">{{ bi + 1 }}</span>
        <b>{{ block.supplierName }}</b>
        <span class="ml-8px text-12px text-gray-400">
          账期 {{ block.paymentDays ?? '-' }} · {{ settleMethodText(block.settleMethod) }}
        </span>
      </div>
      <el-table
        :data="block.rows"
        border
        size="small"
        :row-class-name="({ row }: { row: CheckRow }) => (overLedger(row) ? 'jsc-over-ledger' : '')"
      >
        <el-table-column label="SKU" prop="productSku" width="130" show-overflow-tooltip />
        <el-table-column label="品名" prop="productName" min-width="160" show-overflow-tooltip />
        <el-table-column label="采购单号" prop="purchaseOrderNo" width="150" show-overflow-tooltip />
        <el-table-column label="本次装柜数" width="110" align="right">
          <template #default="{ row }">{{ formatNumber(row.planQty) }}</template>
        </el-table-column>
        <el-table-column label="实装数" width="170">
          <!-- 空 黄 / = 本次装柜数 绿 / ≠ 红；超上限 红 + 拦；超商检底账 行标黄（只提醒不拦） -->
          <template #default="{ row }">
            <el-input-number
              v-model="row.actualQty"
              :min="0"
              :precision="0"
              :controls="false"
              size="small"
              :class="actualClass(row)"
              class="!w-1/1"
            />
            <div v-if="overLimit(row)" class="text-12px leading-16px text-red-500">{{ overLimitText(row) }}</div>
            <div v-if="overLedger(row)" class="text-12px leading-16px text-warning">{{ overLedgerText(row) }}</div>
          </template>
        </el-table-column>
        <el-table-column label="比对结果" width="110" align="center">
          <template #default="{ row }">
            <JscStatusTag domain="checkDiff" :value="diffState(row)" />
          </template>
        </el-table-column>
        <el-table-column label="差异原因" min-width="160">
          <template #default="{ row }">
            <el-input v-model="row.diffReason" size="small" placeholder="可空" />
          </template>
        </el-table-column>
      </el-table>
    </div>

    <!-- 提前提示（2026-12-09 v1.28）：首次核对、这是该提单号下最后一个待核对柜子 → 确定前先打招呼（只提醒不拦） -->
    <el-alert
      v-if="showLastUncheckedTip"
      type="warning"
      :closable="false"
      show-icon
      title="这是本提单号下最后一个待核对的柜子，确定后这条船讯的柜子将全部待出运"
      class="mb-12px"
    />

    <!-- 重新核对：截单已提交过时，确定后截单资料回到“待重新提交” -->
    <el-alert
      v-if="isRecheck && blSiStatus === 'SUBMITTED'"
      type="warning"
      :closable="false"
      show-icon
      title="这个提单号已提交过截单：重新核对后截单资料会回到“待重新提交”，报关资料需要重新生成。"
      class="mb-12px"
    />

    <template #footer>
      <el-button @click="closeGuard.close(() => (dialogVisible = false))">取 消</el-button>
      <el-button type="primary" :loading="loading" :disabled="hasOverLimit" @click="submitForm">确 定</el-button>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import * as ContainerApi from '@/api/jsc/shipping/container'
import type { JscContainerDetailVO, JscLoadItemVO } from '@/api/jsc/shipping/container'
import type { JscVesselDetailVO } from '@/api/jsc/shipping/vessel'
import { JscSettleMethodEnum } from '@/api/jsc/purchase/order'
import JscStatusTag from '@/views/jsc/components/JscStatusTag.vue'
import { formatNumber } from '@/views/jsc/components/format'
import { useDirtyClose } from '@/views/jsc/components/useDirtyClose'
import { overLimit, overLimitText } from './checkLimit'
import { buildCheckDoneMsg, isLastUncheckedOfBl } from '../checkFollow'

/** 核对弹窗里的一行 */
type CheckRow = Pick<
  JscLoadItemVO,
  | 'id'
  | 'purchaseOrderNo'
  | 'productSku'
  | 'productName'
  | 'planQty'
  | 'actualQty'
  | 'confirmed'
  | 'waitLoadQty'
  | 'qty'
  | 'supplierId'
  | 'supplierName'
  | 'paymentDays'
  | 'settleMethod'
  | 'needInspection'
  | 'ledgerQty'
> & { actualQty: number | null; lastActualQty: number | null; diffReason: string | null }

/** 核对 / 重新核对（03；同一个弹窗）：实装数人工填；少装 / 多装的差量由后端算 */
defineOptions({ name: 'JscCheckDialog' })

const message = useMessage()
const emit = defineEmits<{ success: [result: ContainerApi.JscCheckRespVO] }>()

const dialogVisible = ref(false)
const loading = ref(false)
const isRecheck = ref(false)
const container = ref<JscContainerDetailVO>()
const vessel = ref<Pick<JscVesselDetailVO, 'status' | 'containers'>>()
const blSiStatus = ref<JscContainerDetailVO['blSiStatus']>(null)
const feedbackText = ref('')
const rows = ref<CheckRow[]>([])

const closeGuard = useDirtyClose(() => ({ rows: rows.value, feedbackText: feedbackText.value }))

/** 按供应商分块，块顺序 = 装货顺序（rows 已按 supplierSort, id 排好，相邻同供应商合并） */
const blocks = computed(() => {
  const out: { supplierId: number; supplierName: string; paymentDays?: number | null; settleMethod?: string | null; rows: CheckRow[] }[] = []
  rows.value.forEach((r) => {
    const last = out[out.length - 1]
    if (last && last.supplierId === r.supplierId) last.rows.push(r)
    else
      out.push({
        supplierId: r.supplierId,
        supplierName: r.supplierName || '',
        paymentDays: r.paymentDays,
        settleMethod: r.settleMethod,
        rows: [r]
      })
  })
  return out
})

/** 核对成功后页面要不要跟着切「待出运」（v1.28）：按"当前柜核完变待出运"预判——同船其它柜子都已是待出运才跟 */
const shouldFollowAfterCheck = computed(() => {
  const cs = vessel.value?.containers ?? []
  return (cs.length ?? 0) > 0 && cs.every((c) => c.id === container.value?.id || c.status === 'READY')
})

/** 提前提示（v1.28）：首次核对 + 该提单号下最后一个待核对柜子（重新核对不显示） */
const showLastUncheckedTip = computed(() =>
  isLastUncheckedOfBl({
    isRecheck: isRecheck.value,
    vesselStatus: vessel.value?.status,
    containers: vessel.value?.containers ?? [],
    containerId: container.value?.id ?? 0
  })
)

const settleMethodText = (method?: string | null) =>
  method === JscSettleMethodEnum.BUYOUT ? '买单' : method === JscSettleMethodEnum.NORMAL ? '正报' : '-'

/** 比对结果：实装数空 → 黄（null）；= 本次装柜数 → 绿（false）；≠ → 红（true） */
const diffState = (row: CheckRow): boolean | null =>
  row.actualQty == null ? null : row.actualQty !== row.planQty

/**
 * 多装上限（2026-12-06 v1.10）：见 ./checkLimit.ts（基线 = 重新核对用上次实装数 / 首次核对用本次装柜数，上限 = 基线 + 待装柜数）
 */
const hasOverLimit = computed(() => rows.value.some(overLimit))

const actualClass = (row: CheckRow) => ({
  'jsc-check-dialog__same': row.actualQty != null && row.actualQty === row.planQty,
  'jsc-check-dialog__diff': row.actualQty != null && row.actualQty !== row.planQty,
  'jsc-check-dialog__empty': row.actualQty == null
})

/**
 * 超商检底账提前提醒（03 857 行 / 第 20 批 §3.13 倒数第 3 行，第 4 步留的本步补）：
 * 需要商检的行、实装数 > 底账数量 → 行标黄 + 文案提示"报关时会被拦住"，不拦确认。
 */
const overLedger = (row: CheckRow) =>
  !!row.needInspection && row.ledgerQty != null && row.actualQty != null && row.actualQty > row.ledgerQty
const overLedgerText = (row: CheckRow) => `超过商检底账数量 ${formatNumber(row.ledgerQty)}，报关时会被拦住，请先重新生成商检单加量`

/** 打开：传柜子详情 + 是否重新核对；vessel = 这条船（状态 + 柜子列表），提前提示要知道同提单号下还有没有待核对的柜子（v1.28） */
const open = (payload: {
  container: JscContainerDetailVO
  isRecheck: boolean
  vessel: Pick<JscVesselDetailVO, 'status' | 'containers'>
}) => {
  container.value = payload.container
  vessel.value = payload.vessel
  isRecheck.value = payload.isRecheck
  blSiStatus.value = payload.container.blSiStatus ?? null
  feedbackText.value = ''
  rows.value = [...payload.container.loadItems]
    .sort((a, b) => (a.supplierSort ?? 0) - (b.supplierSort ?? 0) || a.id - b.id)
    .map((i) => ({
      id: i.id,
      purchaseOrderNo: i.purchaseOrderNo,
      productSku: i.productSku,
      productName: i.productName,
      planQty: i.planQty,
      // 打开时点上一次的实装数（首次核对为空）：既做重新核对的预填值，也做多装上限的基线（v1.10）
      lastActualQty: i.confirmed ? i.actualQty ?? null : null,
      confirmed: i.confirmed,
      waitLoadQty: i.waitLoadQty,
      qty: i.qty,
      supplierId: i.supplierId,
      supplierName: i.supplierName,
      paymentDays: i.paymentDays,
      settleMethod: i.settleMethod,
      needInspection: !!i.needInspection,
      ledgerQty: i.ledgerQty ?? null,
      // 重新核对预填上次的实装数（数量不变也可以直接确定）；首次核对空着（必须人工填）
      actualQty: payload.isRecheck ? i.actualQty ?? null : null,
      diffReason: i.diffReason ?? null
    }))
  dialogVisible.value = true
  closeGuard.reset()
}

const submitForm = async () => {
  if (!container.value) return
  const empty = rows.value.filter((r) => r.actualQty == null).length
  if (empty) {
    message.warning(`还有 ${empty} 行没填实装数`)
    return
  }
  loading.value = true
  try {
    const req: ContainerApi.JscCheckReqVO = {
      containerId: container.value.id,
      version: container.value.version,
      feedbackText: feedbackText.value || null,
      rows: rows.value.map((r) => ({
        loadItemId: r.id,
        actualQty: r.actualQty!,
        diffReason: r.diffReason || null
      }))
    }
    const result = isRecheck.value ? await ContainerApi.recheck(req) : await ContainerApi.confirmCheck(req)
    dialogVisible.value = false
    // 响应行 diffQty = actual − 本次装柜数（后端 load 行口径），不是“本次基线差”：重核不变时它非 0、能如实提示
    const diffCount = result.rows.filter((r) => r.diffQty !== 0).length
    // v1.28：这条船的柜子核完全部待出运 → 页面跟着切到「待出运」（LoadingPanel 用刷新后的详情再判一次，这里只按当前数据预估提示语）
    const followed = shouldFollowAfterCheck.value
    message.success(
      buildCheckDoneMsg({ isRecheck: isRecheck.value, followed, diffCount, siNeedResubmit: result.siNeedResubmit })
    )
    emit('success', result)
  } finally {
    loading.value = false
  }
}

defineExpose({ open })
</script>

<style lang="scss" scoped>
/* 实装数三色：= 绿 / ≠ 红 / 空 黄 */
.jsc-check-dialog__same :deep(.el-input__inner) {
  color: var(--el-color-success);
}
.jsc-check-dialog__diff :deep(.el-input__inner) {
  color: var(--el-color-danger);
}
.jsc-check-dialog__empty :deep(.el-input__inner) {
  color: var(--el-color-warning);
}

/* 超商检底账的行标黄（03 857 行：只提醒，核对照样能确认） */
:deep(.el-table .jsc-over-ledger > td.el-table__cell) {
  background-color: var(--el-color-warning-light-9);
}
</style>
