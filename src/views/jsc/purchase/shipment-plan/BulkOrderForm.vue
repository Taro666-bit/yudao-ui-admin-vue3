<template>
  <!-- 直发单字段弹窗（720px）：出货弹窗勾了“走货代直发”的第二步 和 直发单【补录】共用（03 出货弹窗；v1.32 前叫“散货单”） -->
  <Dialog
    v-model="dialogVisible"
    :title="dialogTitle"
    width="720px"
    :before-close="closeGuard.beforeClose"
  >
    <!-- 出货第二步：先把这次走直发的行列出来，让采购看清在给哪些货录直发信息 -->
    <el-table v-if="mode === 'ship'" :data="items" border size="small" class="mb-12px">
      <el-table-column label="采购单号" prop="no" width="170" />
      <el-table-column label="SKU" prop="productSku" min-width="140" show-overflow-tooltip />
      <el-table-column label="品名" prop="productName" min-width="140" show-overflow-tooltip />
      <el-table-column label="这次直发数" width="110" align="right">
        <template #default="{ row }">{{ formatNumber(row.qty) }}</template>
      </el-table-column>
    </el-table>

    <el-form :model="formData" label-width="100px">
      <el-row>
        <el-col :span="12">
          <el-form-item label="货代">
            <!-- 货代是运营线下谈好告诉采购的，这里由采购录入；可留空后补 -->
            <ArchiveSelect archive="serviceProvider" v-model="formData.forwarderId" plus-new />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="金额">
            <el-input-number
              v-model="formData.amount"
              :min="0"
              :precision="2"
              :controls="false"
              placeholder="可留空后补"
              class="!w-1/1"
            />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="运输方式">
            <!-- v1.32 加：空运 / 海运拼箱 / 陆运；可留空后补 -->
            <el-select v-model="formData.transportMethod" clearable placeholder="可留空后补" class="!w-1/1">
              <el-option v-for="o in TRANSPORT_METHOD_OPTIONS" :key="o.value" :label="o.label" :value="o.value" />
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="预计到仓日">
            <el-date-picker
              v-model="formData.eta"
              type="date"
              value-format="YYYY-MM-DD"
              placeholder="可留空后补"
              class="!w-1/1"
            />
          </el-form-item>
        </el-col>
      </el-row>
      <el-form-item label="备注">
        <el-input v-model="formData.remark" type="textarea" :rows="2" maxlength="500" placeholder="选填" />
      </el-form-item>
    </el-form>

    <template #footer>
      <el-button @click="closeGuard.close(() => (dialogVisible = false))">取 消</el-button>
      <el-button type="primary" :loading="loading" @click="submitForm">确 定</el-button>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import * as BulkOrderApi from '@/api/jsc/purchase/bulk-order'
import { TRANSPORT_METHOD_OPTIONS } from '@/api/jsc/purchase/bulk-order'
import ArchiveSelect from '@/views/jsc/components/ArchiveSelect.vue'
import { useDirtyClose } from '@/views/jsc/components/useDirtyClose'
import { formatNumber } from '@/views/jsc/components/format'

/** 直发单字段（任务书 §3.2.1 bulkInfo / §3.3 update 同一组字段；v1.32 加运输方式） */
export type BulkOrderFieldForm = {
  forwarderId?: number | null
  amount?: number | null
  transportMethod?: string | null
  eta?: string | null
  remark?: string | null
}

/** 出货第二步带进行来的行（只用来展示） */
type ShipItem = { no?: string; productSku?: string; productName?: string; qty: number }

/**
 * 直发单字段弹窗（v1.32 前叫“散货单”）：
 *   ship   = 出货弹窗勾了“走货代直发”后的第二步，确定后把字段 emit 给父组件（和出货一起提交）
 *   update = 直发单页签【补录】，整张表单语义：传 null = 清空
 * 货代、金额、运输方式、预计到仓日都可留空后补（03：除备注外都可留空后补）。
 */
defineOptions({ name: 'JscShipmentPlanBulkOrderForm' })

const message = useMessage()

const mode = ref<'ship' | 'update'>('ship')
const dialogVisible = ref(false)
const dialogTitle = ref('')
const loading = ref(false)
/** 补录的那张直发单 id */
const bulkOrderId = ref<number>()
const items = ref<ShipItem[]>([])

const formData = ref<BulkOrderFieldForm>({})
const closeGuard = useDirtyClose(() => formData.value)

const emit = defineEmits<{
  /** ship 模式：第二步填完，字段交回出货弹窗 */
  ship: [fields: BulkOrderFieldForm]
  /** update 模式：补录保存成功 */
  success: []
}>()

/** 打开：出货第二步传 mode = 'ship' + 所选行；补录传 mode = 'update' + 这张直发单 */
const open = (type: 'ship' | 'update', payload: { items?: ShipItem[]; bulkOrder?: BulkOrderApi.JscBulkOrderVO }) => {
  mode.value = type
  dialogTitle.value = type === 'ship' ? '直发单' : '补录直发单'
  bulkOrderId.value = payload.bulkOrder?.id
  items.value = payload.items || []
  const b = payload.bulkOrder
  formData.value =
    type === 'update' && b
      ? {
          forwarderId: b.forwarderId ?? undefined,
          amount: b.amount ?? undefined,
          transportMethod: b.transportMethod ?? undefined,
          eta: b.eta ?? undefined,
          remark: b.remark || undefined
        }
      : {}
  closeGuard.reset()
  dialogVisible.value = true
}

/** 整张表单语义：没填的传 null（补录时清空后端原来的值） */
const toPayload = (): BulkOrderFieldForm => ({
  forwarderId: formData.value.forwarderId ?? null,
  amount: formData.value.amount ?? null,
  transportMethod: formData.value.transportMethod || null,
  eta: formData.value.eta || null,
  remark: formData.value.remark?.trim() || null
})

const submitForm = async () => {
  if (mode.value === 'ship') {
    emit('ship', toPayload())
    dialogVisible.value = false
    return
  }
  loading.value = true
  try {
    await BulkOrderApi.updateBulkOrder({ id: bulkOrderId.value!, ...toPayload() })
    message.success('补录成功')
    dialogVisible.value = false
    emit('success')
  } finally {
    loading.value = false
  }
}

defineExpose({ open })
</script>
