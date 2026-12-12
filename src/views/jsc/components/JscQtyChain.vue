<template>
  <!-- 待出数格：已关闭的行不显示数字，显示“已关闭”+ 悬停“关闭作废 X 件（含取消出货登记 Y 件）；原因：...” -->
  <el-tooltip v-if="isClosed && isWait" :content="closedTip" placement="top">
    <span class="cursor-help text-gray-400">已关闭</span>
  </el-tooltip>
  <!-- 已关闭的行待装柜数恒为 0（关闭时已取消未装柜部分的出货登记），显示“-” -->
  <span v-else-if="isClosed && field === 'waitLoadQty'" class="text-gray-400">-</span>
  <span v-else>{{ formatNumber(value) }}</span>
</template>

<script setup lang="ts">
import { formatNumber } from './format'
import { formatClosedTip, type ClosedRowTipInput } from './qtyChain'

/** 数量链里的哪一格 */
export type JscQtyChainField = 'qty' | 'shippedQty' | 'waitQty' | 'loadedQty' | 'waitLoadQty' | 'bulkQty'

/**
 * 数量链的一格（采购单表单 / 出货计划 / 货进度三处共用）：采购数 / 已出数 / 待出数 / 已装柜数 / 待装柜数。
 * 已关闭的行：待出数格显示“已关闭”并悬停实际作废未发数及原因；待装柜数格显示“-”。
 * 待出数 = 采购数 − 已出数（已关闭的行后端仍返回这个数，这里不显示它）。
 */
defineOptions({ name: 'JscQtyChain' })

const props = defineProps<{
  row: ClosedRowTipInput & {
    closed?: boolean
  }
  field: JscQtyChainField
}>()

const isClosed = computed(() => !!props.row.closed)
const isWait = computed(() => props.field === 'waitQty')

const value = computed(() => {
  const { qty, shippedQty = 0, loadedQty = 0, bulkQty = 0 } = props.row
  switch (props.field) {
    case 'qty':
      return qty
    case 'shippedQty':
      return shippedQty
    case 'loadedQty':
      return loadedQty
    case 'bulkQty':
      return bulkQty
    case 'waitQty':
      return (qty ?? 0) - shippedQty
    default:
      return shippedQty - loadedQty - bulkQty
  }
})

const closedTip = computed(() => formatClosedTip(props.row))
</script>
