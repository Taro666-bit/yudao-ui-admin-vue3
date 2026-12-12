<template>
  <div>
    <ContentWrap>
      <el-alert type="info" :closable="false" class="!mb-14px">
        <template #title>
          全公司「已出货、还没装完柜」的货，自动按目的国家分组。点【复制询价清单】找货代订舱，订好船点【新建出运】建船加柜；超过
          <b>{{ data.stagnantThresholdDays }} 天</b>未装柜标红预警（阈值可配置）。
        </template>
      </el-alert>

      <div class="flex flex-wrap items-center gap-12px">
        <div class="flex items-center gap-8px text-13px">
          <span class="text-gray-500">目的国</span>
          <el-select
            v-model="query.countryCode"
            clearable
            filterable
            placeholder="全部国家"
            class="!w-150px"
            @change="loadData"
          >
            <el-option
              v-for="d in countryOptions"
              :key="d.value"
              :label="d.label"
              :value="d.value"
            />
          </el-select>
        </div>

        <div class="flex items-center gap-8px text-13px">
          <span class="text-gray-500">SKU / 品名 / 供应商</span>
          <el-input
            v-model="query.keyword"
            clearable
            placeholder="如 SF00009 或 滑滑梯"
            class="!w-210px"
            @keyup.enter="loadData"
            @clear="loadData"
          />
        </div>

        <el-checkbox v-model="query.onlyStagnant" @change="loadData">
          仅看滞留超 {{ data.stagnantThresholdDays }} 天
          <span class="text-red-500 font-600">（{{ data.stagnantCount }}）</span>
        </el-checkbox>

        <el-button @click="loadData">查询</el-button>
        <el-button @click="resetFilter">重置</el-button>

        <el-button
          v-if="canCreate"
          type="primary"
          class="!ml-auto"
          @click="openCreateVessel('')"
        >
          <Icon icon="ep:plus" class="mr-4px" />新建出运
        </el-button>
      </div>
    </ContentWrap>

    <ContentWrap v-loading="loading">
      <template v-if="data.groups.length > 0">
        <div
          v-for="group in data.groups"
          :key="group.countryCode"
          class="country-group"
        >
          <div class="group-hd" @click="toggleGroup(group.countryCode)">
            <span class="group-arrow">{{ isExpanded(group.countryCode) ? '▼' : '▶' }}</span>
            <span class="text-14px font-600">{{ group.countryLabel }}</span>
            <el-tag size="small" type="info">{{ group.rowCount }} 行</el-tag>
            <el-tag v-if="group.stagnantCount > 0" size="small" type="danger">
              滞留 {{ group.stagnantCount }} 行
            </el-tag>
            <span class="text-12px text-gray-500">
              合计 {{ fmtInt(group.totalQty) }} 件 · {{ fmtNum(group.totalVolume) }} m³ ·
              {{ fmtNum(group.totalWeight, 1) }} kg
            </span>
            <div class="ml-auto flex items-center gap-8px" @click.stop>
              <el-button size="small" plain @click="openInquiry(group)">复制询价清单</el-button>
              <el-button
                v-if="canCreate"
                size="small"
                type="primary"
                plain
                @click="openCreateVessel(group.countryCode)"
              >
                + 新建该国出运
              </el-button>
            </div>
          </div>

          <el-table
            v-show="isExpanded(group.countryCode)"
            :data="group.rows"
            size="small"
            border
            :row-class-name="({ row }) => (row.stagnant ? 'stagnant-row' : '')"
          >
            <el-table-column prop="purchaseOrderNo" label="采购单号" width="148" />
            <el-table-column label="供应商 / 账期" min-width="140" show-overflow-tooltip>
              <template #default="{ row }">
                <span>{{ row.supplierName }}</span>
                <span v-if="row.paymentDays != null" class="ml-4px text-12px text-gray-400">
                  {{ row.paymentDays }}天
                </span>
              </template>
            </el-table-column>
            <el-table-column prop="projectName" label="项目" width="120" show-overflow-tooltip />
            <el-table-column label="SKU / 品名" min-width="190" show-overflow-tooltip>
              <template #default="{ row }">
                <span class="font-mono font-500">{{ row.productSku }}</span>
                <span class="ml-6px text-gray-500">{{ row.productName }}</span>
              </template>
            </el-table-column>
            <el-table-column label="结算" width="72" align="center">
              <template #default="{ row }">
                <el-tag size="small" :type="row.settleMethod === 'BUYOUT' ? 'warning' : 'primary'">
                  {{ settleLabel(row.settleMethod) }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="待装件数" width="95" align="right">
              <template #default="{ row }">
                <span class="font-600">{{ fmtInt(row.waitLoadQty) }}</span>
              </template>
            </el-table-column>
            <el-table-column label="预计体积 m³" width="105" align="right">
              <template #default="{ row }">
                <span>{{ row.volumeTotal != null ? fmtNum(row.volumeTotal) : '-' }}</span>
              </template>
            </el-table-column>
            <el-table-column label="预计毛重 kg" width="105" align="right">
              <template #default="{ row }">
                <span>{{ row.weightTotal != null ? fmtNum(row.weightTotal, 1) : '-' }}</span>
              </template>
            </el-table-column>
            <el-table-column prop="demandMonth" label="需求月" width="88" align="center">
              <template #default="{ row }">{{ row.demandMonth || '-' }}</template>
            </el-table-column>
            <el-table-column label="货好日期" width="102" align="center">
              <template #default="{ row }">{{ fmtDate(row.readyDate) || '-' }}</template>
            </el-table-column>
            <el-table-column label="待装天数" width="96" align="center">
              <template #default="{ row }">
                <el-tag v-if="row.stagnant" size="small" type="danger">
                  滞留 {{ row.waitDays }} 天
                </el-tag>
                <span v-else class="text-12px text-gray-500">{{ row.waitDays }} 天</span>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </template>
      <el-empty v-else description="当前没有待装柜货物" />

      <div class="mt-12px text-12px text-gray-400">
        注：标红行 = 货好已出货超过 {{ data.stagnantThresholdDays }} 天仍未装柜。少装核对后的差量也会自动退回这里，等待下一次拼柜。
      </div>
    </ContentWrap>

    <VesselCreateDialog ref="createDialogRef" @success="onVesselCreated" />
    <CopyListDialog ref="copyDialogRef" />
  </div>
</template>

<script setup lang="ts">
import { DICT_TYPE, getStrDictOptions } from '@/utils/dict'
import { checkPermi } from '@/utils/permission'
import * as SimpleApi from '@/api/jsc/shipping/simple'
import type {
  SimpleWaitingCargoRespVO,
  SimpleWaitingCountryGroup
} from '@/api/jsc/shipping/simple'
import VesselCreateDialog from '../dialogs/VesselCreateDialog.vue'
import CopyListDialog from '../dialogs/CopyListDialog.vue'
import { buildInquiryText, fmtDate, fmtInt, fmtNum, settleLabel } from '../simpleHelpers'

defineOptions({ name: 'JscShippingWaitingCargo' })

const route = useRoute()
const router = useRouter()
const canCreate = checkPermi(['jsc:simple-shipping:create'])
const countryOptions = computed(() => getStrDictOptions(DICT_TYPE.JSC_COUNTRY))

const loading = ref(false)
const query = reactive({
  countryCode: '',
  keyword: '',
  onlyStagnant: false
})

const data = ref<SimpleWaitingCargoRespVO>({
  stagnantThresholdDays: 7,
  stagnantCount: 0,
  totalRowCount: 0,
  groups: []
})

const expandedMap = reactive<Record<string, boolean>>({})
const createDialogRef = ref<InstanceType<typeof VesselCreateDialog>>()
const copyDialogRef = ref<InstanceType<typeof CopyListDialog>>()

const isExpanded = (code: string) => expandedMap[code] !== false
const toggleGroup = (code: string) => {
  expandedMap[code] = !isExpanded(code)
}

const loadData = async () => {
  loading.value = true
  try {
    const resp = await SimpleApi.getWaitingCargo({
      countryCode: query.countryCode || undefined,
      keyword: query.keyword.trim() || undefined,
      onlyStagnant: query.onlyStagnant || undefined
    })
    data.value = resp
    // 默认展开所有目的国分组
    for (const g of resp.groups || []) {
      if (expandedMap[g.countryCode] === undefined) {
        expandedMap[g.countryCode] = true
      }
    }
  } finally {
    loading.value = false
  }
}

const resetFilter = () => {
  query.countryCode = ''
  query.keyword = ''
  query.onlyStagnant = false
  loadData()
}

const openInquiry = (group: SimpleWaitingCountryGroup) => {
  copyDialogRef.value?.open({
    title: `待装柜询价清单 · ${group.countryLabel}`,
    desc: '可直接复制发给货代订舱询价。',
    content: buildInquiryText(group)
  })
}

const openCreateVessel = (countryCode: string) => {
  createDialogRef.value?.openCreate(countryCode || undefined)
}

const onVesselCreated = (vesselId: number) => {
  // 新建出运成功后直达「简版出运」对应出运单详情
  router.push({ path: '/jsc/shipping/simple', query: { detailId: String(vesselId) } })
}

const syncQueryFromRoute = () => {
  if (route.query.onlyStagnant === '1' || route.query.onlyStagnant === 'true') {
    query.onlyStagnant = true
  }
  if (typeof route.query.countryCode === 'string' && route.query.countryCode) {
    query.countryCode = route.query.countryCode
  }
}

onMounted(() => {
  syncQueryFromRoute()
  loadData()
})

onActivated(() => {
  syncQueryFromRoute()
  loadData()
})
</script>

<style scoped lang="scss">
.country-group {
  border: 1px solid var(--el-border-color-light);
  border-radius: 6px;
  overflow: hidden;
  margin-bottom: 14px;

  &:last-of-type {
    margin-bottom: 0;
  }
}
.group-hd {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  padding: 10px 14px;
  background: var(--el-fill-color-light);
  cursor: pointer;
  user-select: none;
}
.group-arrow {
  font-size: 11px;
  color: var(--el-text-color-secondary);
  width: 14px;
  text-align: center;
}
:deep(.stagnant-row) {
  background-color: var(--el-color-danger-light-9) !important;
}
</style>
