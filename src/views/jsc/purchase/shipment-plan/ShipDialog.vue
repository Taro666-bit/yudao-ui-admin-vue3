<template>
  <!-- 出货弹窗（带明细表，960px）：所选行，每行可改不含税单价、数量（默认 = 待出数）、货好日期；数量 > 待出数 → 红、拦住 -->
  <Dialog
    v-model="dialogVisible"
    title="出货"
    width="960px"
    :before-close="closeGuard.beforeClose"
  >
    <el-form label-width="90px">
      <!-- 上方：走货代直发勾选框（默认不勾；v1.32 前叫“走散货”）；走直发和不走直发的行要分两次操作。
           什么时候勾：货不够一柜、物流不为它单独订舱；或者货急、等不了凑柜和船期。勾不勾和采购单单头的结算方式（正报 / 买单）无关 -->
      <el-form-item label="走货代直发">
        <el-checkbox v-model="isBulk">货不够一柜，或者货急等不了凑柜和船期</el-checkbox>
        <span v-if="isBulk" class="ml-8px text-12px text-gray-400">确定后再填货代、金额、运输方式、预计到仓日</span>
      </el-form-item>
    </el-form>

    <el-table :data="rows" border size="small">
      <el-table-column label="采购单号" prop="no" width="160" />
      <el-table-column label="SKU" prop="productSku" min-width="130" show-overflow-tooltip />
      <el-table-column label="品名" prop="productName" min-width="130" show-overflow-tooltip />
      <el-table-column label="采购数" width="80" align="right">
        <template #default="{ row }">{{ formatNumber(row.qty) }}</template>
      </el-table-column>
      <el-table-column label="已出数" width="80" align="right">
        <template #default="{ row }">{{ formatNumber(row.shippedQty) }}</template>
      </el-table-column>
      <el-table-column label="待出数" width="80" align="right">
        <template #default="{ row }">{{ formatNumber(row.waitQty) }}</template>
      </el-table-column>
      <el-table-column label="不含税单价" width="140">
        <template #default="{ row }">
          <el-input-number
            v-model="row.price"
            :min="0"
            :precision="4"
            :controls="false"
            placeholder="不改"
            class="!w-1/1"
          />
        </template>
      </el-table-column>
      <el-table-column label="数量" width="130">
        <!-- 数量 > 待出数 → 标红、拦住（03 〇节“拦”的那一列） -->
        <template #default="{ row }">
          <el-input-number
            v-model="row.shipQty"
            :min="1"
            :precision="0"
            :controls="false"
            :class="{ 'jsc-ship-dialog__over': isOver(row) }"
            class="!w-1/1"
          />
          <div v-if="isOver(row)" class="text-12px leading-18px text-red-500">超过待出数</div>
        </template>
      </el-table-column>
      <el-table-column label="货好日期" width="160">
        <template #default="{ row }">
          <el-date-picker
            v-model="row.readyDate"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="未填"
            class="!w-1/1"
          />
        </template>
      </el-table-column>
    </el-table>

    <template #footer>
      <el-button @click="closeGuard.close(() => (dialogVisible = false))">取 消</el-button>
      <el-button type="primary" :loading="loading" :disabled="hasOver" @click="submitForm">确 定</el-button>
    </template>
  </Dialog>

  <!-- 勾了走货代直发：确定后接着弹直发单字段（第二步） -->
  <BulkOrderForm ref="bulkFormRef" @ship="onBulkFields" />
</template>

<script setup lang="ts">
import * as ShipPlanApi from '@/api/jsc/purchase/ship-plan'
import type { JscShipPlanItemVO } from '@/api/jsc/purchase/ship-plan'
import { useDirtyClose } from '@/views/jsc/components/useDirtyClose'
import { formatNumber } from '@/views/jsc/components/format'
import BulkOrderForm, { type BulkOrderFieldForm } from './BulkOrderForm.vue'

/** 弹窗里的行：接口的行 + 可改的 price / qty / readyDate */
type ShipRow = Pick<
  JscShipPlanItemVO,
  'id' | 'no' | 'productSku' | 'productName' | 'qty' | 'shippedQty' | 'waitQty' | 'readyDate'
> & {
  /** 这次要出的数（默认 = 待出数，可改小） */
  shipQty: number
  price?: number | null
}

/** 出货弹窗（03）：勾选了货好日期已填的行 → 改单价 / 数量 / 货好日期 → 确定（勾了走货代直发再填直发单字段） */
defineOptions({ name: 'JscShipmentPlanShipDialog' })

const message = useMessage()

const dialogVisible = ref(false)
const loading = ref(false)
const rows = ref<ShipRow[]>([])
/** 走货代直发（弹窗级勾选） */
const isBulk = ref(false)
/** 第二步填好的直发单字段（只在 isBulk 时有） */
const bulkFields = ref<BulkOrderFieldForm | null>(null)
const bulkFormRef = ref<InstanceType<typeof BulkOrderForm>>()

const closeGuard = useDirtyClose(() => ({ rows: rows.value, isBulk: isBulk.value }))

const emit = defineEmits<{ success: [] }>()

/** 打开：传勾选的行 */
const open = (items: JscShipPlanItemVO[]) => {
  isBulk.value = false
  bulkFields.value = null
  rows.value = items.map((item) => ({
    id: item.id,
    no: item.no,
    productSku: item.productSku,
    productName: item.productName,
    qty: item.qty,
    shippedQty: item.shippedQty,
    waitQty: item.waitQty,
    readyDate: item.readyDate || undefined,
    shipQty: item.waitQty,
    price: item.price ?? undefined
  }))
  closeGuard.reset()
  dialogVisible.value = true
}

/** 数量 > 待出数 → 红、拦住 */
const isOver = (row: ShipRow) => (row.shipQty ?? 0) > row.waitQty
const hasOver = computed(() => rows.value.some(isOver))

/** 第二步填完 → 带着直发字段一起提交 */
const onBulkFields = async (fields: BulkOrderFieldForm) => {
  bulkFields.value = fields
  await doShip()
}

const submitForm = async () => {
  if (hasOver.value) return
  if (rows.value.some((row) => !row.shipQty || row.shipQty <= 0)) {
    message.warning('每行数量必须大于 0')
    return
  }
  if (isBulk.value) {
    // 勾了走货代直发：先弹直发单字段，填完在 onBulkFields 里提交
    bulkFormRef.value?.open('ship', {
      items: rows.value.map((row) => ({
        no: row.no,
        productSku: row.productSku,
        productName: row.productName,
        qty: row.shipQty
      }))
    })
    return
  }
  await doShip()
}

const doShip = async () => {
  loading.value = true
  try {
    const data = await ShipPlanApi.shipPlan({
      items: rows.value.map((row) => ({
        itemId: row.id,
        qty: row.shipQty,
        price: row.price ?? undefined,
        readyDate: row.readyDate || undefined
      })),
      isBulk: isBulk.value,
      bulkInfo: isBulk.value && bulkFields.value ? { ...bulkFields.value } : undefined
    })
    dialogVisible.value = false
    // 出货成功的提示：走货代直发带直发单号；供应商没开票抬头 / 商品缺中文品名的不拦出货，只在提示里列出缺什么
    const lines: string[] = []
    if (isBulk.value && data?.bulkOrderNo) lines.push(`直发单 ${data.bulkOrderNo} 已生成（在途）`)
    if (data?.missingFields?.length) {
      const invoice = data.missingFields.filter((f) => f.type === 'INVOICE_TITLE').map((f) => f.supplierName)
      const cnName = data.missingFields.filter((f) => f.type === 'CN_NAME').map((f) => f.sku)
      if (invoice.length) lines.push(`缺开票抬头：${[...new Set(invoice)].join('、')}`)
      if (cnName.length) lines.push(`缺中文品名：${[...new Set(cnName)].join('、')}（采购结算页这张草稿行标黄）`)
    }
    message.success(lines.length ? `出货成功。${lines.join('；')}` : '出货成功')
    emit('success')
  } finally {
    loading.value = false
  }
}

defineExpose({ open })
</script>

<style lang="scss" scoped>
/* 数量超过待出数：输入框标红 */
.jsc-ship-dialog__over :deep(.el-input__inner) {
  color: var(--el-color-danger);
}
</style>
