<template>
  <Dialog v-model="visible" :title="`调整装货顺序 · ${containerTitle}`" width="480px">
    <div class="mb-10px text-12px text-gray-500">
      按装柜上门顺序排列供应商（第 1 站最先装入里侧），发装柜清单时按此顺序输出。
    </div>
    <div class="flex flex-col gap-8px">
      <div v-for="(s, idx) in suppliers" :key="s.supplierId" class="sort-row">
        <span class="sort-idx">{{ idx + 1 }}</span>
        <div class="flex-1 min-w-0">
          <div class="font-500 text-13px">{{ s.supplierName }}</div>
          <div class="text-12px text-gray-500">{{ s.rowCount }} 行 · {{ fmtInt(s.qtyTotal) }} 件</div>
        </div>
        <el-button-group size="small">
          <el-button :disabled="idx === 0" @click="move(idx, -1)">上移</el-button>
          <el-button :disabled="idx === suppliers.length - 1" @click="move(idx, 1)">下移</el-button>
        </el-button-group>
      </div>
    </div>
    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="primary" :loading="submitting" @click="handleSave">保存顺序</el-button>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import * as SimpleApi from '@/api/jsc/shipping/simple'
import type { SimpleContainerVO } from '@/api/jsc/shipping/simple'
import { fmtInt } from '../simpleHelpers'

defineOptions({ name: 'JscSimpleSortSupplierDialog' })

interface SupplierEntry {
  supplierId: number
  supplierName: string
  sort: number
  rowCount: number
  qtyTotal: number
}

const message = useMessage()
const emit = defineEmits<{ success: [] }>()

const visible = ref(false)
const submitting = ref(false)
const containerId = ref(0)
const containerTitle = ref('')
const suppliers = ref<SupplierEntry[]>([])

const open = (container: SimpleContainerVO) => {
  containerId.value = container.id
  containerTitle.value = `${container.containerNo || '未填柜号'}（${container.containerType}）`
  const map = new Map<number, SupplierEntry>()
  for (const it of container.loadItems) {
    const entry = map.get(it.supplierId)
    if (entry) {
      entry.rowCount += 1
      entry.qtyTotal += it.planQty
    } else {
      map.set(it.supplierId, {
        supplierId: it.supplierId,
        supplierName: it.supplierName || `供应商#${it.supplierId}`,
        sort: it.supplierSort ?? 99,
        rowCount: 1,
        qtyTotal: it.planQty
      })
    }
  }
  suppliers.value = [...map.values()].sort((a, b) => a.sort - b.sort)
  visible.value = true
}

const move = (idx: number, delta: number) => {
  const target = idx + delta
  if (target < 0 || target >= suppliers.value.length) return
  const arr = [...suppliers.value]
  ;[arr[idx], arr[target]] = [arr[target], arr[idx]]
  suppliers.value = arr
}

const handleSave = async () => {
  submitting.value = true
  try {
    await SimpleApi.sortSimpleContainer({
      containerId: containerId.value,
      supplierIds: suppliers.value.map((s) => s.supplierId)
    })
    message.success('已保存供应商装货顺序')
    visible.value = false
    emit('success')
  } finally {
    submitting.value = false
  }
}

defineExpose({ open })
</script>

<style scoped lang="scss">
.sort-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 12px;
  border-radius: 6px;
  border: 1px solid var(--el-border-color-light);
  background: var(--el-fill-color-blank);
}
.sort-idx {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: var(--el-color-primary);
  color: #fff;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 600;
}
</style>
