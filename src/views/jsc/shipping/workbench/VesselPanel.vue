<template>
  <!-- 页签 ① 船讯与柜子（03）：船讯信息 → 这条船下的柜子 → 这次用的服务商清单；只放基本信息，柜子状态只显示不可改 -->
  <div v-if="vessel">
    <!-- 区块 1：船讯信息（只读；改走【编辑船讯】） -->
    <ContentWrap title="船讯信息">
      <el-descriptions :column="3" border size="small">
        <el-descriptions-item label="船名/航次">{{ vessel.voyage }}</el-descriptions-item>
        <el-descriptions-item label="起运港">{{ vessel.pol || '-' }}</el-descriptions-item>
        <el-descriptions-item label="目的港">{{ vessel.pod || '-' }}</el-descriptions-item>
        <el-descriptions-item label="目的国">
          <dict-tag v-if="vessel.destCountry" :type="DICT_TYPE.JSC_COUNTRY" :value="vessel.destCountry" />
          <span v-else>-</span>
        </el-descriptions-item>
        <el-descriptions-item label="装货日期">{{ vessel.loadingDate || '-' }}</el-descriptions-item>
        <el-descriptions-item label="开船日期">{{ vessel.etd || '-' }}</el-descriptions-item>
        <el-descriptions-item label="到港日期">{{ vessel.eta || '-' }}</el-descriptions-item>
        <el-descriptions-item label="放货方式">{{ releaseMethodText }}</el-descriptions-item>
        <el-descriptions-item label="船司名称">{{ vessel.shippingCompany || '-' }}</el-descriptions-item>
        <!-- 5 个截止时间：没填的标黄 -->
        <el-descriptions-item label="开港"><span :class="{ 'jsc-cell-warn': !vessel.openTime }">{{ vessel.openTime || '未填' }}</span></el-descriptions-item>
        <el-descriptions-item label="截单"><span :class="{ 'jsc-cell-warn': !vessel.siDeadline }">{{ vessel.siDeadline || '未填' }}</span></el-descriptions-item>
        <el-descriptions-item label="截 VGM"><span :class="{ 'jsc-cell-warn': !vessel.vgmDeadline }">{{ vessel.vgmDeadline || '未填' }}</span></el-descriptions-item>
        <el-descriptions-item label="截港"><span :class="{ 'jsc-cell-warn': !vessel.cyDeadline }">{{ vessel.cyDeadline || '未填' }}</span></el-descriptions-item>
        <el-descriptions-item label="截关"><span :class="{ 'jsc-cell-warn': !vessel.customsDeadline }">{{ vessel.customsDeadline || '未填' }}</span></el-descriptions-item>
        <el-descriptions-item label="我方抬头">{{ vessel.ourHeaderName || '-' }}</el-descriptions-item>
        <el-descriptions-item label="报关境外收货人">{{ vessel.overseasConsigneeHeaderName || '-' }}</el-descriptions-item>
        <el-descriptions-item label="提单收货人">
          {{ vessel.consigneeName || '-' }}
          <span v-if="vessel.consigneeTaxNo" class="text-12px text-gray-400">（税号 {{ vessel.consigneeTaxNo }}）</span>
        </el-descriptions-item>
      </el-descriptions>
      <div class="mt-8px text-right">
        <el-button
          v-if="vessel.editable"
          type="primary"
          plain
          size="small"
          @click="emit('edit-vessel')"
          v-hasPermi="['jsc:vessel:update']"
        >
          编辑船讯
        </el-button>
        <!-- 删船讯：没挂柜子的可以删（挂了柜子后端拦 VESSEL_DELETE_HAS_CONTAINER） -->
        <el-button
          v-if="vessel.editable && !vessel.containers?.length"
          type="danger"
          plain
          size="small"
          @click="handleDeleteVessel"
          v-hasPermi="['jsc:vessel:delete']"
        >
          删除船讯
        </el-button>
      </div>
    </ContentWrap>

    <!-- 区块 2：这条船下的柜子 -->
    <ContentWrap title="这条船下的柜子">
      <div class="mb-8px text-right">
        <!-- 添加柜子 → 船讯未出运才显示 -->
        <el-button
          v-if="vessel.editable"
          type="primary"
          size="small"
          @click="handleAddContainer"
          v-hasPermi="['jsc:container:create']"
        >
          <Icon icon="ep:plus" class="mr-3px" />添加柜子
        </el-button>
      </div>
      <el-table :data="vessel.containers || []" v-loading="loading" size="small" border>
        <!-- 提单号、柜号空的单元格标黄；可点到「装柜与核对」页签对应柜子 -->
        <el-table-column label="提单号" min-width="150">
          <template #default="{ row }">
            <el-link v-if="row.blNo" type="primary" :underline="false" @click="emit('go-container', row.id)">{{ row.blNo }}</el-link>
            <span v-else class="jsc-cell-warn">未填</span>
          </template>
        </el-table-column>
        <el-table-column label="柜号" min-width="130">
          <template #default="{ row }">
            <el-link v-if="row.containerNo" type="primary" :underline="false" @click="emit('go-container', row.id)">{{ row.containerNo }}</el-link>
            <span v-else class="jsc-cell-warn">未填</span>
          </template>
        </el-table-column>
        <el-table-column label="柜型" prop="containerType" width="80" />
        <el-table-column label="总容量" width="100" align="right">
          <template #default="{ row }">{{ formatNumber(row.capacityVolume) }} m³</template>
        </el-table-column>
        <el-table-column label="重量上限" width="110" align="right">
          <template #default="{ row }">{{ formatNumber(row.weightLimit) }} kg</template>
        </el-table-column>
        <!-- 海外仓（v1.33 起非必填：货到目的国才知道放哪个仓）：没填显示“未定”，不标黄 -->
        <el-table-column label="海外仓" min-width="130" show-overflow-tooltip>
          <template #default="{ row }">{{ row.warehouseName || '未定' }}</template>
        </el-table-column>
        <el-table-column label="VGM 重量" width="100" align="right">
          <template #default="{ row }">{{ row.vgmWeight == null ? '-' : formatNumber(row.vgmWeight) }}</template>
        </el-table-column>
        <el-table-column label="送柜信息" min-width="180" show-overflow-tooltip>
          <template #default="{ row }">
            <template v-if="row.dispatchTime || row.driverPhone || row.driverPlate">
              {{ row.dispatchTime ? row.dispatchTime.slice(0, 16) : '' }}
              <template v-if="row.driverPhone"> · {{ row.driverPhone }}</template>
              <template v-if="row.driverPlate"> · {{ row.driverPlate }}</template>
            </template>
            <span v-else>-</span>
          </template>
        </el-table-column>
        <el-table-column label="供应商数 / SKU 数" width="120" align="center">
          <template #default="{ row }">{{ row.supplierCount ?? 0 }} / {{ row.skuCount ?? 0 }}</template>
        </el-table-column>
        <el-table-column label="本次装柜数合计" width="120" align="right">
          <template #default="{ row }">{{ formatNumber(row.planQtyTotal) }}</template>
        </el-table-column>
        <!-- 实装数合计（差异红标） -->
        <el-table-column label="实装数合计" width="110" align="right">
          <template #default="{ row }">
            <span v-if="row.actualQtyTotal == null">-</span>
            <span v-else :class="{ 'text-red-500': (row.lastDiffQty ?? 0) !== 0 }">{{ formatNumber(row.actualQtyTotal) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="柜子状态" width="90" align="center">
          <template #default="{ row }"><JscStatusTag domain="container" :value="row.status" /></template>
        </el-table-column>
        <el-table-column label="操作" width="110" align="center" fixed="right">
          <template #default="{ row }">
            <!-- 编辑柜子 → 未出运 -->
            <el-button
              v-if="vessel.editable"
              link
              type="primary"
              @click="handleEditContainer(row)"
              v-hasPermi="['jsc:container:update']"
            >
              编辑
            </el-button>
            <!-- 删除柜子 → 柜里没有装货数据（后端拦 CONTAINER_DELETE_HAS_LOAD） -->
            <el-button
              v-if="vessel.editable && !(row.planQtyTotal > 0)"
              link
              type="danger"
              @click="handleDeleteContainer(row)"
              v-hasPermi="['jsc:container:delete']"
            >
              删除
            </el-button>
          </template>
        </el-table-column>
        <template #empty>
          <JscEmptyState :text="JSC_EMPTY_HINT.noContainer">
            <el-button v-if="vessel.editable" type="primary" @click="handleAddContainer" v-hasPermi="['jsc:container:create']">添加柜子</el-button>
          </JscEmptyState>
        </template>
      </el-table>
    </ContentWrap>

    <!-- 区块 3：这次用的服务商清单（随时可增改删，转出运后也可加） -->
    <ContentWrap title="这次用的服务商清单">
      <div class="mb-8px text-right">
        <el-button type="primary" size="small" @click="handleAddProvider" v-hasPermi="['jsc:vessel:update']">
          <Icon icon="ep:plus" class="mr-3px" />添加
        </el-button>
      </div>
      <el-table :data="vessel.providers || []" size="small" border>
        <el-table-column label="服务公司" prop="serviceProviderName" min-width="160" show-overflow-tooltip />
        <el-table-column label="这次的服务项目" min-width="200">
          <template #default="{ row }">
            <el-tag v-for="item in row.serviceItems || []" :key="item" size="small" class="mr-4px" :disable-transitions="true">
              {{ getDictLabel(DICT_TYPE.JSC_SERVICE_ITEM, item) || item }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="报价" width="120" align="right">
          <template #default="{ row }">{{ row.quoteAmount == null ? '-' : formatAmount(row.quoteAmount) }}</template>
        </el-table-column>
        <el-table-column label="备注" prop="remark" min-width="160" show-overflow-tooltip>
          <template #default="{ row }">{{ row.remark || '-' }}</template>
        </el-table-column>
        <el-table-column label="操作" width="110" align="center" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="handleEditProvider(row)" v-hasPermi="['jsc:vessel:update']">编辑</el-button>
            <el-button link type="danger" @click="handleDeleteProvider(row)" v-hasPermi="['jsc:vessel:update']">删除</el-button>
          </template>
        </el-table-column>
        <template #empty>
          <JscEmptyState :text="JSC_EMPTY_HINT.noProvider">
            <el-button type="primary" @click="handleAddProvider" v-hasPermi="['jsc:vessel:update']">添加</el-button>
          </JscEmptyState>
        </template>
      </el-table>
    </ContentWrap>

    <!-- 添加 / 编辑柜子弹窗 -->
    <ContainerForm ref="containerFormRef" @success="emit('refresh')" />
    <!-- 服务商清单：添加 / 编辑（小表单，480px） -->
    <ProviderFormDialog ref="providerFormRef" :vessel-id="vessel.id" @success="emit('refresh')" />
  </div>
  <!-- 右侧未选船讯 -->
  <ContentWrap v-else>
    <JscEmptyState :text="JSC_EMPTY_HINT.noVessel">
      <el-button type="primary" @click="emit('create-vessel')" v-hasPermi="['jsc:vessel:create']">新建船讯</el-button>
    </JscEmptyState>
  </ContentWrap>
</template>

<script setup lang="ts">
import { DICT_TYPE, getDictLabel } from '@/utils/dict'
import { ElMessageBox } from 'element-plus'
import * as VesselApi from '@/api/jsc/shipping/vessel'
import type { JscContainerVO, JscVesselDetailVO, JscVesselProviderVO } from '@/api/jsc/shipping/vessel'
import * as ContainerApi from '@/api/jsc/shipping/container'
import JscStatusTag from '@/views/jsc/components/JscStatusTag.vue'
import JscEmptyState from '@/views/jsc/components/JscEmptyState.vue'
import { JSC_EMPTY_HINT } from '@/views/jsc/components/list'
import { formatAmount, formatNumber } from '@/views/jsc/components/format'
import ContainerForm from './dialogs/ContainerForm.vue'
import ProviderFormDialog from './dialogs/ProviderFormDialog.vue'

/** 页签 ①（03）：船讯信息只读 + 柜子列表 + 服务商清单。柜子状态只显示不可改；没有截单 / 报关 / 出运按钮 */
defineOptions({ name: 'JscVesselPanel' })

const props = defineProps<{ vessel?: JscVesselDetailVO | null }>()
const emit = defineEmits<{
  'edit-vessel': []
  'create-vessel': []
  refresh: []
  'go-container': [containerId: number]
}>()

const message = useMessage()
const loading = ref(false)
const containerFormRef = ref<InstanceType<typeof ContainerForm>>()
const providerFormRef = ref<InstanceType<typeof ProviderFormDialog>>()

const releaseMethodText = computed(() =>
  props.vessel?.releaseMethod === 'TELEX' ? '电放' : props.vessel?.releaseMethod === 'ORIGINAL' ? '正本提单' : '-'
)

// ======================== 柜子 ========================
const handleAddContainer = () => {
  containerFormRef.value?.open({ vesselId: props.vessel!.id, containers: props.vessel!.containers })
}

/** 编辑柜子：先 get-detail 拿 version（列表行上也有 version，但详情更全） */
const handleEditContainer = async (row: JscContainerVO) => {
  loading.value = true
  try {
    const detail = await ContainerApi.getContainerDetail(row.id)
    containerFormRef.value?.open({ container: detail })
  } finally {
    loading.value = false
  }
}

/** 删除柜子：二次确认 → 删（柜里有装货数据后端拦） */
const handleDeleteContainer = async (row: JscContainerVO) => {
  try {
    await message.confirm(`确定删除柜子 ${row.containerNo || row.blNo || ''}？`, '删除柜子')
    await ContainerApi.deleteContainer(row.id)
    message.success('已删除')
    emit('refresh')
  } catch {}
}

/** 删船讯：没挂柜子的才能删 */
const handleDeleteVessel = async () => {
  try {
    await message.confirm('确定删除这条船讯？', '删除船讯')
    await VesselApi.deleteVessel(props.vessel!.id)
    message.success('已删除')
    emit('refresh')
  } catch {}
}

// ======================== 服务商清单 ========================
const handleAddProvider = () => {
  providerFormRef.value?.open()
}
const handleEditProvider = (row: JscVesselProviderVO) => {
  providerFormRef.value?.open(row)
}
const handleDeleteProvider = async (row: JscVesselProviderVO) => {
  try {
    await ElMessageBox.confirm(`确定从清单里移除「${row.serviceProviderName}」？`, '删除', { type: 'warning' })
    await VesselApi.deleteVesselProvider(row.id)
    message.success('已删除')
    emit('refresh')
  } catch {}
}
</script>

<style lang="scss" scoped>
/* 提单号 / 柜号空、截止时间没填：黄（03 的状态与提示） */
.jsc-cell-warn {
  color: var(--el-color-warning);
}
</style>
