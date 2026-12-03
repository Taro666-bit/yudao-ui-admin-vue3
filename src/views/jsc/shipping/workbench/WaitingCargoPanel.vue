<template>
  <!-- 左栏顶部「待装柜货物」→ 右栏全宽清单（03 v1.5）：全公司的货、不依赖船讯、按仓分组、全部仓展开 -->
  <ContentWrap title="待装柜货物">
    <template #header>
      <span class="text-12px text-gray-500">全公司的货，按目的海外仓分组；拿清单去货代询价，回来点下方【新建船讯】</span>
    </template>
    <!-- 筛选：仓、项目、供应商、SKU -->
    <el-form :inline="true" :model="query" size="small" class="-mb-15px">
      <el-form-item label="仓">
        <div class="!w-180px"><ArchiveSelect archive="warehouse" v-model="query.warehouseId" @change="load" /></div>
      </el-form-item>
      <el-form-item label="项目">
        <div class="!w-180px"><ArchiveSelect archive="project" v-model="query.projectId" @change="load" /></div>
      </el-form-item>
      <el-form-item label="供应商">
        <div class="!w-180px"><ArchiveSelect archive="supplier" v-model="query.supplierId" @change="load" /></div>
      </el-form-item>
      <el-form-item label="SKU">
        <el-input v-model="query.keyword" placeholder="SKU / 品名" clearable class="!w-160px" @keyup.enter="load" @clear="load" />
      </el-form-item>
    </el-form>

    <div v-loading="loading">
      <template v-if="groups.length">
        <div v-for="(g, gi) in groups" :key="g.warehouseId" class="mb-12px">
          <!-- 仓分组标题：仓名 + 行数 + 体积重量合计 + 【复制清单】→ 货物清单弹窗（询价用） -->
          <div class="flex items-center py-6px">
            <el-button link @click="toggleGroup(g.warehouseId)">
              <Icon :icon="isExpanded(g.warehouseId) ? 'ep:arrow-down' : 'ep:arrow-right'" class="mr-4px" />
            </el-button>
            <b>{{ g.warehouseName }}</b>
            <span class="ml-8px text-12px text-gray-500">{{ g.rows.length }} 行 · 体积 {{ formatNumber(g.volumeTotal) }} m³ · 重量 {{ formatNumber(g.weightTotal) }} kg</span>
            <el-button link type="primary" class="ml-12px" @click="cargoListRef?.open(g)">
              <Icon icon="ep:document-copy" class="mr-3px" />复制清单
            </el-button>
          </div>
          <el-table v-show="isExpanded(g.warehouseId)" :data="g.rows" size="small" border :show-header="gi === 0">
            <el-table-column label="采购单号" prop="purchaseOrderNo" width="150" show-overflow-tooltip />
            <el-table-column label="供应商" prop="supplierName" min-width="120" show-overflow-tooltip />
            <el-table-column label="项目" prop="projectName" min-width="100" show-overflow-tooltip />
            <el-table-column label="SKU" prop="productSku" width="120" show-overflow-tooltip />
            <el-table-column label="品名" prop="productName" min-width="140" show-overflow-tooltip />
            <el-table-column label="结算方式" width="80" align="center">
              <template #default="{ row }">{{ settleMethodText(row.settleMethod) }}</template>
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
            <el-table-column label="体积合计" width="100" align="right">
              <template #default="{ row }">{{ formatNumber(row.volumeTotal) }}</template>
            </el-table-column>
            <el-table-column label="重量合计" width="100" align="right">
              <template #default="{ row }">{{ row.weightTotal == null ? '-' : formatNumber(row.weightTotal) }}</template>
            </el-table-column>
            <el-table-column label="需求时间" width="90">
              <template #default="{ row }">{{ row.demandMonth || '-' }}</template>
            </el-table-column>
            <el-table-column label="货好日期" width="110">
              <template #default="{ row }">{{ row.readyDate || '-' }}</template>
            </el-table-column>
          </el-table>
        </div>
      </template>
      <JscEmptyState v-else-if="!loading" :text="JSC_EMPTY_HINT.noWaitingCargo" />
    </div>

    <!-- 清单下方：新建船讯（建完父组件自动选中并切到「船讯与柜子」） -->
    <div class="mt-12px flex justify-end">
      <el-button type="primary" @click="emit('create-vessel')" v-hasPermi="['jsc:vessel:create']">
        <Icon icon="ep:plus" class="mr-3px" />新建船讯
      </el-button>
    </div>

    <CargoListDialog ref="cargoListRef" />
  </ContentWrap>
</template>

<script setup lang="ts">
import * as ContainerApi from '@/api/jsc/shipping/container'
import type { JscWaitingCargoGroupVO } from '@/api/jsc/shipping/container'
import { JscSettleMethodEnum } from '@/api/jsc/purchase/order'
import ArchiveSelect from '@/views/jsc/components/ArchiveSelect.vue'
import JscEmptyState from '@/views/jsc/components/JscEmptyState.vue'
import { JSC_EMPTY_HINT } from '@/views/jsc/components/list'
import { formatNumber } from '@/views/jsc/components/format'
import CargoListDialog from './dialogs/CargoListDialog.vue'

/**
 * 「待装柜货物」右栏全宽清单（03 v1.5，从 LoadingPanel 的 A 区拎出来）：
 * 全公司待装柜数 > 0 的采购单行，按目的海外仓分组，全部仓默认展开（没有"当前船讯"了）。
 * 不依赖任何船讯；【复制清单】→ 货物清单弹窗（询价用）；【新建船讯】→ 父组件开弹窗。
 * 摘要（仓数 / 体积合计）通过 emit('loaded') 给父组件显示在左栏固定项上。
 */
defineOptions({ name: 'JscWaitingCargoPanel' })

const emit = defineEmits<{ 'create-vessel': []; loaded: [summary: { warehouseCount: number; volumeTotal: number }] }>()

const loading = ref(false)
const groups = ref<JscWaitingCargoGroupVO[]>([])
const query = reactive<{ warehouseId?: number; projectId?: number; supplierId?: number; keyword?: string }>({})
/** 折叠的仓（默认空 = 全部展开；用户点了才记） */
const collapsed = ref<Set<number>>(new Set())

const load = async () => {
  loading.value = true
  try {
    groups.value = (await ContainerApi.getWaitingCargoList(query)) || []
    emit('loaded', {
      warehouseCount: groups.value.length,
      volumeTotal: groups.value.reduce((s, g) => s + (g.volumeTotal ?? 0), 0)
    })
  } finally {
    loading.value = false
  }
}

const toggleGroup = (id: number) => {
  const s = new Set(collapsed.value)
  s.has(id) ? s.delete(id) : s.add(id)
  collapsed.value = s
}
const isExpanded = (id: number) => !collapsed.value.has(id)

const settleMethodText = (method?: string | null) =>
  method === JscSettleMethodEnum.BUYOUT ? '买单' : method === JscSettleMethodEnum.NORMAL ? '正报' : '-'

const cargoListRef = ref<InstanceType<typeof CargoListDialog>>()

onMounted(load)
defineExpose({ refresh: load })
</script>
