<template>
  <!-- 截单弹窗（带明细表，960px 以上；03「截单弹窗」；【截单】和【重新提交截单】同一个弹窗） -->
  <Dialog
    v-model="dialogVisible"
    :title="preview?.submitted ? '重新提交截单' : '截单'"
    width="1100px"
    :before-close="closeGuard.beforeClose"
  >
    <div v-loading="loading">
      <!-- 黄条：本提单号下还有 N 个柜子未核对 -->
      <el-alert
        v-if="preview && preview.uncheckedContainerCount > 0"
        type="warning"
        :closable="false"
        show-icon
        class="mb-12px"
        :title="`本提单号下还有 ${preview.uncheckedContainerCount} 个柜子未核对，未核对的柜子将按本次装柜数定格。`"
      />
      <!-- 缺的商品报关字段：顶部列出“以下字段空着”，不拦提交 -->
      <JscMissingFieldAlert v-if="preview" :missing-fields="preview.missingFields" />

      <div class="mb-12px text-14px">
        提单号：<b>{{ blNo }}</b>
        <span class="ml-16px">版本：<b>V{{ preview?.nextVersion }}</b></span>
        <span v-if="preview?.submitted" class="ml-8px text-12px text-gray-400">（上一版 V{{ (preview?.nextVersion ?? 2) - 1 }} 保留不可撤回）</span>
      </div>

      <!-- 货的数据：SKU、数量、箱数、毛重、净重、体积（明细数量不可改） -->
      <el-table :data="preview?.items || []" border size="small" max-height="320">
        <el-table-column label="柜号" prop="containerNo" width="130" show-overflow-tooltip>
          <template #default="{ row }">
            {{ row.containerNo || '待定' }}
            <el-tag v-if="!row.confirmed" type="warning" size="small" class="ml-4px" :disable-transitions="true">未核对</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="SKU" prop="sku" width="130" show-overflow-tooltip />
        <el-table-column label="品名" prop="name" min-width="140" show-overflow-tooltip />
        <el-table-column label="英文品名" prop="englishName" min-width="140" show-overflow-tooltip>
          <template #default="{ row }">{{ row.englishName || '-' }}</template>
        </el-table-column>
        <el-table-column label="数量" width="90" align="right">
          <template #default="{ row }">{{ formatNumber(row.qty) }}</template>
        </el-table-column>
        <el-table-column label="箱数" width="80" align="right">
          <template #default="{ row }">{{ row.boxes == null ? '-' : formatNumber(row.boxes) }}</template>
        </el-table-column>
        <el-table-column label="毛重" width="90" align="right">
          <template #default="{ row }">{{ row.gw == null ? '-' : formatNumber(row.gw) }}</template>
        </el-table-column>
        <el-table-column label="净重" width="90" align="right">
          <template #default="{ row }">{{ row.nw == null ? '-' : formatNumber(row.nw) }}</template>
        </el-table-column>
        <el-table-column label="体积" width="100" align="right">
          <!-- 商品没填外箱尺寸 → 按单件体积估算，标黄（2026-12-03 v1.1） -->
          <template #default="{ row }">
            <el-tooltip v-if="row.volumeEstimated" content="没填外箱尺寸，体积是按单件体积估的" placement="top">
              <span class="text-orange-500">{{ row.volume == null ? '-' : `${formatNumber(row.volume)}≈` }}</span>
            </el-tooltip>
            <span v-else>{{ row.volume == null ? '-' : formatNumber(row.volume) }}</span>
          </template>
        </el-table-column>
      </el-table>
      <div v-if="preview" class="mt-8px text-13px text-gray-500">
        合计：数量 {{ formatNumber(preview.totals.qty) }} · 箱数 {{ preview.totals.boxes == null ? '-' : formatNumber(preview.totals.boxes) }} ·
        毛重 {{ preview.totals.gw == null ? '-' : formatNumber(preview.totals.gw) }} kg ·
        净重 {{ preview.totals.nw == null ? '-' : formatNumber(preview.totals.nw) }} kg ·
        体积 {{ preview.totals.volume == null ? '-' : formatNumber(preview.totals.volume) }} m³
        <span v-if="estimatedCount" class="text-orange-500">（{{ estimatedCount }} 行体积是估算的，≈ 标出；去商品页补外箱尺寸才是准确值）</span>
      </div>

      <!-- 船司信息：从船讯带出，都可改；唛头手填 -->
      <div class="mb-6px mt-16px text-14px"><b>船司信息</b><span class="ml-8px text-12px text-gray-400">（从船讯带出，可改）</span></div>
      <el-form :model="header" label-width="110px">
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="船名/航次">
              <el-input v-model="header.voyage" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="目的港">
              <el-input v-model="header.destPort" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="发货人">
              <el-input v-model="header.shipperName" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="收货人">
              <el-input v-model="header.consigneeName" />
              <div class="w-full text-12px text-gray-400">税号：{{ header.consigneeTaxNo || '未填' }}</div>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="收货人地址">
              <el-input v-model="header.consigneeAddress" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="收货人税号">
              <el-input v-model="header.consigneeTaxNo" />
            </el-form-item>
          </el-col>
          <el-col :span="24">
            <el-form-item label="唛头">
              <el-input v-model="header.marks" type="textarea" :rows="2" placeholder="手填" />
            </el-form-item>
          </el-col>
        </el-row>
      </el-form>

      <!-- 版本列表：版本号、提交时间、提交人；报关数 = 最新一次提交的数量 -->
      <div class="mb-6px mt-8px text-14px"><b>版本列表</b></div>
      <el-table :data="versions" border size="small">
        <el-table-column label="版本" width="80">
          <template #default="{ row }">V{{ row.version }}</template>
        </el-table-column>
        <el-table-column label="状态" width="120" align="center">
          <template #default="{ row }">
            <JscStatusTag domain="si" :value="row.isLatest ? (row.needResubmit ? 'NEED_RESUBMIT' : 'SUBMITTED') : 'NONE'" :text="row.isLatest ? undefined : '历史版本'" />
          </template>
        </el-table-column>
        <el-table-column label="数量" width="100" align="right">
          <template #default="{ row }">{{ formatNumber(row.totalQty) }}</template>
        </el-table-column>
        <el-table-column label="提交时间" width="160">
          <template #default="{ row }">{{ row.submitTime || '-' }}</template>
        </el-table-column>
        <el-table-column label="提交人" min-width="120">
          <template #default="{ row }">{{ row.submitterName || '-' }}</template>
        </el-table-column>
        <el-table-column label="操作" width="90" align="center">
          <template #default="{ row }">
            <!-- 已提交的版本随时可导出（export 不受状态限制） -->
            <el-button link type="primary" @click="handleExport(row)" v-hasPermi="['jsc:si:export']">导出</el-button>
          </template>
        </el-table-column>
        <template #empty>
          <span class="text-13px text-gray-500">还没提交过</span>
        </template>
      </el-table>
    </div>

    <template #footer>
      <el-button @click="closeGuard.close(() => (dialogVisible = false))">取 消</el-button>
      <el-button
        v-if="editable"
        type="primary"
        :loading="submitting"
        :disabled="!preview?.items.length"
        @click="submitForm"
        v-hasPermi="['jsc:si:submit']"
      >
        提 交
      </el-button>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import { ElMessageBox } from 'element-plus'
import download from '@/utils/download'
import * as SiApi from '@/api/jsc/shipping/si'
import type { JscSiHeaderVO, JscSiPreviewVO, JscSiVersionVO } from '@/api/jsc/shipping/si'
import JscStatusTag from '@/views/jsc/components/JscStatusTag.vue'
import JscMissingFieldAlert from '@/views/jsc/components/JscMissingFieldAlert.vue'
import { formatNumber } from '@/views/jsc/components/format'
import { useDirtyClose } from '@/views/jsc/components/useDirtyClose'

/**
 * 截单弹窗（03；【截单】/【重新提交截单】同一个按钮同一个弹窗）：点开 ≠ 提交，没点提交不产生任何数据。
 * 二次确认：首次“确定提交截单？”；改单提交“将生成新版本 V{n}，旧版本保留不可撤回”。
 */
defineOptions({ name: 'JscSiDialog' })

const message = useMessage()
const emit = defineEmits<{ success: [] }>()

const dialogVisible = ref(false)
const loading = ref(false)
const submitting = ref(false)
const vesselId = ref<number>()
const blNo = ref('')
const editable = ref(true)
const preview = ref<JscSiPreviewVO>()
/** 体积是估算的行数（商品没填外箱尺寸；2026-12-03 v1.1） */
const estimatedCount = computed(() => (preview.value?.items ?? []).filter((i) => i.volumeEstimated).length)
const header = ref<JscSiHeaderVO>(emptyHeader())
const versions = ref<JscSiVersionVO[]>([])

const closeGuard = useDirtyClose(() => header.value)

function emptyHeader(): JscSiHeaderVO {
  return { voyage: '', shipperName: '', consigneeName: '', consigneeAddress: null, consigneeTaxNo: null, destPort: '', marks: '' }
}

/** 打开：传船讯 id、提单号；转出运后 editable = false（按钮置灰，提示后端给） */
const open = async (payload: { vesselId: number; blNo: string; editable: boolean }) => {
  vesselId.value = payload.vesselId
  blNo.value = payload.blNo
  editable.value = payload.editable
  preview.value = undefined
  versions.value = []
  header.value = emptyHeader()
  dialogVisible.value = true
  if (!payload.editable) return
  loading.value = true
  try {
    const [p, list] = await Promise.all([
      SiApi.getSiPreview({ vesselId: payload.vesselId, blNo: payload.blNo }),
      SiApi.getSiVersionList({ vesselId: payload.vesselId, blNo: payload.blNo }).catch(() => [])
    ])
    preview.value = p
    header.value = { ...p.header }
    versions.value = list || []
    closeGuard.reset()
  } finally {
    loading.value = false
  }
}

const submitForm = async () => {
  if (!preview.value || !vesselId.value) return
  try {
    if (preview.value.submitted) {
      // 改单提交：版本 +1，旧版本保留不可撤回
      await ElMessageBox.confirm(
        `将生成新版本 V${preview.value.nextVersion}，旧版本保留不可撤回。`,
        '重新提交截单',
        { confirmButtonText: '确定提交', cancelButtonText: '取消', type: 'warning' }
      )
    } else {
      await ElMessageBox.confirm('确定提交截单？提交后报关数同时定格。', '截单', {
        confirmButtonText: '确定提交',
        cancelButtonText: '取消',
        type: 'warning'
      })
    }
  } catch {
    return
  }
  submitting.value = true
  try {
    await SiApi.submitSi({ vesselId: vesselId.value, blNo: blNo.value, header: header.value })
    message.success(`截单已提交，版本 V${preview.value.nextVersion}`)
    dialogVisible.value = false
    emit('success')
  } finally {
    submitting.value = false
  }
}

const handleExport = async (row: JscSiVersionVO) => {
  const res = await SiApi.exportSi(row.siId)
  download.excel(res, `截单-${row.voyage || ''}-V${row.version}.xlsx`)
}

defineExpose({ open })
</script>
