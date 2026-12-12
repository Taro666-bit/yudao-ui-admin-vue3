<template>
  <Dialog
    v-model="visible"
    :title="`${isRecheck ? '重新核对实装数' : '核对实装数'} · ${containerTitle}`"
    width="880px"
  >
    <el-alert type="info" :closable="false" class="!mb-12px">
      <template #title>
        供应商装完货后按实际装柜数量填写。<b>少装的差量会自动退回「待装柜货物」池</b>；多装不得超过待装池当前余量。确认出运时严格按「实装数」生成采购合同草稿。
      </template>
    </el-alert>

    <el-table :data="rows" border size="small">
      <el-table-column label="站序" width="56" align="center">
        <template #default="{ row }">{{ row.supplierSort }}</template>
      </el-table-column>
      <el-table-column prop="supplierName" label="供应商" width="120" show-overflow-tooltip />
      <el-table-column prop="purchaseOrderNo" label="采购单号" width="140" />
      <el-table-column label="SKU / 品名" min-width="160" show-overflow-tooltip>
        <template #default="{ row }">
          <span class="font-mono font-500">{{ row.productSku }}</span>
          <span class="ml-6px text-gray-500">{{ row.productName }}</span>
        </template>
      </el-table-column>
      <el-table-column label="计划数" width="80" align="right">
        <template #default="{ row }">{{ fmtInt(row.planQty) }}</template>
      </el-table-column>
      <el-table-column label="本次实装数" width="130" align="right">
        <template #default="{ row }">
          <el-input-number
            v-model="row.actualQty"
            :min="0"
            :max="row.maxActual"
            :precision="0"
            size="small"
            controls-position="right"
            class="!w-108px"
          />
        </template>
      </el-table-column>
      <el-table-column label="差异" width="84" align="right">
        <template #default="{ row }">
          <span
            v-if="row.actualQty - row.planQty !== 0"
            :class="row.actualQty - row.planQty < 0 ? 'text-orange-500 font-600' : 'text-blue-500 font-600'"
          >
            {{ row.actualQty - row.planQty > 0 ? '+' : '' }}{{ row.actualQty - row.planQty }}
          </span>
          <span v-else class="text-green-600">一致</span>
        </template>
      </el-table-column>
      <el-table-column label="差异原因（选填）" min-width="150">
        <template #default="{ row }">
          <el-input
            v-model="row.diffReason"
            size="small"
            placeholder="有差异时可说明"
            maxlength="200"
          />
        </template>
      </el-table-column>
    </el-table>

    <div class="mt-10px">
      <el-input
        v-model="feedbackText"
        size="small"
        placeholder="整柜核对备注（选填，如仓库/司机反馈）"
        maxlength="300"
      />
    </div>

    <template #footer>
      <div class="flex items-center justify-between w-full">
        <span class="text-12px text-gray-500">
          计划合计 {{ fmtInt(totalPlan) }} 件 · 实装合计 <b>{{ fmtInt(totalActual) }}</b> 件
        </span>
        <div>
          <el-button @click="visible = false">取消</el-button>
          <el-button type="primary" :loading="submitting" @click="handleSubmit">确认核对完成</el-button>
        </div>
      </div>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import * as SimpleApi from '@/api/jsc/shipping/simple'
import type { SimpleContainerVO } from '@/api/jsc/shipping/simple'
import { fmtInt } from '../simpleHelpers'

defineOptions({ name: 'JscSimpleCheckDialog' })

interface CheckRow {
  loadItemId: number
  supplierSort: number
  supplierName: string
  purchaseOrderNo: string
  productSku: string
  productName: string
  planQty: number
  actualQty: number
  maxActual: number
  diffReason: string
}

const message = useMessage()
const emit = defineEmits<{ success: [] }>()

const visible = ref(false)
const submitting = ref(false)
const containerId = ref(0)
const containerTitle = ref('')
const isRecheck = ref(false)
const feedbackText = ref('')
const rows = ref<CheckRow[]>([])

const totalPlan = computed(() => rows.value.reduce((s, r) => s + r.planQty, 0))
const totalActual = computed(() => rows.value.reduce((s, r) => s + Number(r.actualQty || 0), 0))

const open = (container: SimpleContainerVO) => {
  containerId.value = container.id
  containerTitle.value = `${container.containerNo || '未填柜号'}（${container.containerType}）`
  isRecheck.value = container.status === 'READY'
  feedbackText.value = ''
  rows.value = container.loadItems.map((it) => {
    const baseline = isRecheck.value && it.actualQty != null ? it.actualQty : it.planQty
    return {
      loadItemId: it.id,
      supplierSort: it.supplierSort ?? 1,
      supplierName: it.supplierName || '',
      purchaseOrderNo: it.purchaseOrderNo || '',
      productSku: it.productSku || '',
      productName: it.productName || '',
      planQty: it.planQty,
      actualQty: baseline,
      maxActual: baseline + Number(it.poolRemainQty || 0),
      diffReason: it.diffReason || ''
    }
  })
  visible.value = true
}

const handleSubmit = async () => {
  submitting.value = true
  try {
    await SimpleApi.checkSimpleContainer({
      containerId: containerId.value,
      feedbackText: feedbackText.value.trim() || undefined,
      rows: rows.value.map((r) => ({
        loadItemId: r.loadItemId,
        actualQty: Number(r.actualQty),
        diffReason: r.diffReason.trim() || undefined
      }))
    })
    message.success('已完成实装核对')
    visible.value = false
    emit('success')
  } finally {
    submitting.value = false
  }
}

defineExpose({ open })
</script>
