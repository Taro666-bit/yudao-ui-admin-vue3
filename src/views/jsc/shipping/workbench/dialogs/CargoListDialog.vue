<template>
  <!-- 货物清单弹窗（询价用；03「货物清单弹窗」）：一个 SKU 一行、不分供应商；末尾合计总体积、总重量；【复制】→ 格式化文本 -->
  <Dialog v-model="dialogVisible" :title="`货物清单 · ${warehouseName}`" width="960px">
    <el-table :data="merged" border size="small" max-height="420">
      <el-table-column label="SKU" prop="sku" width="140" show-overflow-tooltip />
      <el-table-column label="品名" prop="name" min-width="160" show-overflow-tooltip />
      <el-table-column label="待装柜数" width="100" align="right">
        <template #default="{ row }">{{ formatNumber(row.waitLoadQty) }}</template>
      </el-table-column>
      <el-table-column label="单件体积" width="100" align="right">
        <template #default="{ row }">{{ row.unitVolume == null ? '-' : formatNumber(row.unitVolume) }}</template>
      </el-table-column>
      <el-table-column label="单件毛重" width="100" align="right">
        <template #default="{ row }">{{ row.unitGrossWeight == null ? '未填' : formatNumber(row.unitGrossWeight) }}</template>
      </el-table-column>
      <el-table-column label="体积合计" width="110" align="right">
        <!-- 商品没填外箱尺寸 → 按单件体积估算，标黄；货代报价靠这个数（2026-12-03 v1.1） -->
        <template #default="{ row }">
          <el-tooltip v-if="row.volumeEstimated" content="没填外箱尺寸，体积是按单件体积估的" placement="top">
            <span class="text-orange-500">{{ row.volumeTotal == null ? '-' : `${formatNumber(row.volumeTotal)}≈` }}</span>
          </el-tooltip>
          <span v-else>{{ row.volumeTotal == null ? '-' : formatNumber(row.volumeTotal) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="重量合计" width="110" align="right">
        <template #default="{ row }">{{ row.weightTotal == null ? '-' : formatNumber(row.weightTotal) }}</template>
      </el-table-column>
      <template #empty>
        <span class="text-13px text-gray-500">{{ JSC_EMPTY_HINT.noWaitingCargo }}</span>
      </template>
    </el-table>
    <div class="mt-12px text-13px">
      合计：体积 <b>{{ formatNumber(group?.volumeTotal) }}</b> m³，重量 <b>{{ formatNumber(group?.weightTotal) }}</b> kg
      <span v-if="estimatedCount" class="text-orange-500">（{{ estimatedCount }} 行体积是估算的，≈ 标出；复制出去的文本里体积后面带 ≈）</span>
    </div>
    <template #footer>
      <el-button @click="dialogVisible = false">关 闭</el-button>
      <el-button type="primary" @click="handleCopy">
        <Icon :icon="copied ? 'ep:check' : 'ep:copyDocument'" class="mr-5px" />{{ copied ? '已复制' : '复制' }}
      </el-button>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import type { JscWaitingCargoGroupVO } from '@/api/jsc/shipping/container'
import { JSC_EMPTY_HINT } from '@/views/jsc/components/list'
import { formatNumber } from '@/views/jsc/components/format'
import { formatCargoList, mergeCargoBySku, useCopyText, type CargoListRow } from '../textFormat'

/** 货物清单（询价用）：发给货代，粘贴到微信；不记“已发送” */
defineOptions({ name: 'JscCargoListDialog' })

const message = useMessage()
const { copyText } = useCopyText()

const dialogVisible = ref(false)
const group = ref<JscWaitingCargoGroupVO>()
const warehouseName = ref('')
const merged = ref<CargoListRow[]>([])
/** 体积是估算的行数（商品没填外箱尺寸；2026-12-03 v1.1） */
const estimatedCount = computed(() => merged.value.filter((r) => r.volumeEstimated).length)
/** 刚复制成功（按钮上短暂显示“已复制”） */
const copied = ref(false)

/** 打开：传一个仓的分组 */
const open = (g: JscWaitingCargoGroupVO) => {
  group.value = g
  warehouseName.value = g.warehouseName || '仓库'
  merged.value = mergeCargoBySku(g.rows || [])
  copied.value = false
  dialogVisible.value = true
}

const handleCopy = async () => {
  if (!group.value) return
  const text = formatCargoList(warehouseName.value, merged.value, {
    volumeTotal: group.value.volumeTotal ?? null,
    weightTotal: group.value.weightTotal ?? null
  })
  const ok = await copyText(text)
  if (ok) {
    copied.value = true
    message.success('已复制，粘贴到微信发给货代')
    setTimeout(() => (copied.value = false), 1500)
  } else {
    message.warning('复制失败，请手动选择文本复制')
  }
}

defineExpose({ open })
</script>
