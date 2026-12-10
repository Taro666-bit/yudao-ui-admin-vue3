<template>
  <!-- 费用弹窗（960px 带明细表；03 的 909～925 行字段表）：关联、原始文件、公司（+新建）、费用行（可增删、汇率带出可改、人民币实时算） -->
  <Dialog
    v-model="dialogVisible"
    :title="formType === 'create' ? '新建费用' : '补录费用'"
    width="960px"
    :loading="formLoading"
    :before-close="closeGuard.beforeClose"
  >
    <el-form ref="formRef" :model="formData" :rules="rules" label-width="100px">
      <el-form-item label="关联" prop="bizType">
        <el-radio-group v-model="formData.bizType" :disabled="formType === 'update'">
          <el-radio value="VESSEL">船讯</el-radio>
          <el-radio value="BULK">直发单</el-radio>
        </el-radio-group>
        <!-- 直发的费用单在这里选关联直发单（03 的 1052 行；v1.32 前叫“散货单”）；船讯默认当前船讯 -->
        <template v-if="formData.bizType === 'VESSEL'">
          <el-select
            v-model="formData.vesselId"
            :disabled="formType === 'update' || vesselLocked"
            filterable
            class="!w-300px ml-12px"
            placeholder="选择船讯"
          >
            <el-option
              v-for="v in vesselOptions"
              :key="v.id"
              :label="`${v.voyage}`"
              :value="v.id"
            />
          </el-select>
        </template>
        <template v-else>
          <el-select
            v-model="formData.bulkOrderId"
            :disabled="formType === 'update'"
            filterable
            class="!w-300px ml-12px"
            placeholder="选择直发单（在途 / 已到仓）"
          >
            <el-option v-for="b in bulkOptions" :key="b.id" :label="b.no" :value="b.id" />
          </el-select>
        </template>
      </el-form-item>
      <el-form-item label="原始文件" prop="sourceFileUrl">
        <UploadFile
          v-model="formData.sourceFileUrl"
          :limit="1"
          :file-type="['pdf', 'png', 'jpg', 'jpeg', 'xls', 'xlsx']"
          :file-size="20"
          :is-show-tip="false"
        />
        <div class="w-full text-12px text-gray-400">费用确认通知书；只存档不解析</div>
      </el-form-item>
      <el-form-item label="公司" prop="serviceProviderId">
        <div class="!w-400px">
          <ArchiveSelect v-model="formData.serviceProviderId" archive="serviceProvider" plus-new />
        </div>
      </el-form-item>
      <el-form-item label="备注">
        <el-input v-model="formData.remark" maxlength="200" placeholder="选填" class="!w-400px" />
      </el-form-item>
    </el-form>

    <!-- 费用行：行表格可增删（03 的 917～923 行） -->
    <el-table :data="formData.items" border size="small">
      <el-table-column label="收费项目名称" min-width="180">
        <template #default="{ $index }">
          <el-form-item :prop="`items.${$index}.itemName`" :rules="rules.itemName" label-width="0" class="!mb-0">
            <el-input v-model="formData.items[$index].itemName" placeholder="手打，不从清单里选" />
          </el-form-item>
        </template>
      </el-table-column>
      <el-table-column label="币种" width="120">
        <template #default="{ $index }">
          <el-form-item :prop="`items.${$index}.currency`" :rules="rules.currency" label-width="0" class="!mb-0">
            <el-select v-model="formData.items[$index].currency" @change="onCurrencyChange($index)">
              <el-option v-for="dict in getStrDictOptions(DICT_TYPE.JSC_CURRENCY)" :key="dict.value" :label="dict.label" :value="dict.value" />
            </el-select>
          </el-form-item>
        </template>
      </el-table-column>
      <el-table-column label="原币金额" width="150">
        <template #default="{ $index }">
          <el-form-item :prop="`items.${$index}.originalAmount`" :rules="rules.originalAmount" label-width="0" class="!mb-0">
            <el-input-number v-model="formData.items[$index].originalAmount" :min="0.01" :precision="2" :controls="false" class="!w-130px" />
          </el-form-item>
        </template>
      </el-table-column>
      <el-table-column label="汇率" width="150">
        <template #default="{ $index }">
          <el-input-number
            v-model="formData.items[$index].exchangeRate"
            :min="0"
            :precision="6"
            :controls="false"
            :disabled="formData.items[$index].currency === 'CNY'"
            class="!w-130px"
            placeholder="留空按配置"
          />
        </template>
      </el-table-column>
      <el-table-column label="对公 / 对私" width="110">
        <template #default="{ $index }">
          <el-form-item :prop="`items.${$index}.payMethod`" :rules="rules.payMethod" label-width="0" class="!mb-0">
            <el-radio-group v-model="formData.items[$index].payMethod">
              <el-radio value="PUBLIC">公</el-radio>
              <el-radio value="PRIVATE">私</el-radio>
            </el-radio-group>
          </el-form-item>
        </template>
      </el-table-column>
      <el-table-column label="人民币金额" width="130" align="right">
        <template #default="{ row }">
          {{ formatAmount(rmbOf(row)) || '-' }}
        </template>
      </el-table-column>
      <el-table-column label="操作" width="70" align="center">
        <template #default="{ $index }">
          <el-button link type="danger" @click="formData.items.splice($index, 1)">删除</el-button>
        </template>
      </el-table-column>
      <template #empty>还没有费用行，点下方【加一行】。</template>
    </el-table>

    <div class="mt-8px flex items-center gap-12px">
      <el-button plain size="small" @click="addItem"><Icon icon="ep:plus" class="mr-3px" />加一行</el-button>
      <span class="text-13px text-gray-500">
        对公合计 {{ formatAmount(publicTotal) || '0' }} · 对私合计 {{ formatAmount(privateTotal) || '0' }}（人民币）
      </span>
    </div>

    <template #footer>
      <el-button @click="closeGuard.close(() => (dialogVisible = false))">取 消</el-button>
      <!-- 暂存（状态“录费用中”） / 确认（转待付款，二次确认）：确认要走 /confirm 接口，按 jsc:logistics-fee:confirm 判显隐（2026-12-02 复查 C3） -->
      <el-button :loading="formLoading" @click="submitForm('save')">暂 存</el-button>
      <el-button v-hasPermi="['jsc:logistics-fee:confirm']" type="primary" :loading="formLoading" @click="submitForm('confirm')">确 认</el-button>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import { ElMessageBox } from 'element-plus'
import * as FeeApi from '@/api/jsc/finance/logistics-fee'
import type { JscLogisticsFeeItemVO, JscLogisticsFeeVO } from '@/api/jsc/finance/logistics-fee'
import * as BulkOrderApi from '@/api/jsc/purchase/bulk-order'
import type { JscBulkOrderVO } from '@/api/jsc/purchase/bulk-order'
import { DICT_TYPE, getStrDictOptions } from '@/utils/dict'
import ArchiveSelect from '@/views/jsc/components/ArchiveSelect.vue'
import { useDirtyClose } from '@/views/jsc/components/useDirtyClose'
import { formatAmount } from '@/views/jsc/components/format'
import { loadVesselOptions } from '@/views/jsc/components/financeShared'
import type { JscVesselVO } from '@/api/jsc/shipping/vessel'

/** 「费用」页签【新建费用】和「物流费用付款」页共用（03 的 909 行）；mode='confirm' 时保存后直接点确认。 */
defineOptions({ name: 'JscFeeForm' })

const props = withDefaults(
  defineProps<{
    /** 打开时的默认关联船讯（页签⑤传当前船讯；物流费用付款页不传） */
    defaultVesselId?: number | null
    /** 页签⑤里锁定船讯（费用挂当前船讯，不让换） */
    vesselLocked?: boolean
  }>(),
  { defaultVesselId: null, vesselLocked: false }
)

const message = useMessage()
const emit = defineEmits<{ success: [] }>()

const dialogVisible = ref(false)
const formLoading = ref(false)
const formType = ref<'create' | 'update'>('create')
const formRef = ref()
const vesselOptions = ref<JscVesselVO[]>([])
const bulkOptions = ref<JscBulkOrderVO[]>([])
const editingId = ref<number>()
const editingVersion = ref<number>()

const formData = reactive({
  bizType: 'VESSEL' as 'VESSEL' | 'BULK',
  vesselId: undefined as number | undefined,
  bulkOrderId: undefined as number | undefined,
  serviceProviderId: undefined as number | undefined,
  sourceFileUrl: '' as string,
  remark: '' as string,
  items: [] as JscLogisticsFeeItemVO[]
})

const rules = {
  bizType: [{ required: true, message: '关联不能为空', trigger: 'change' }],
  vesselId: [{ required: true, message: '船讯不能为空', trigger: 'change' }],
  bulkOrderId: [{ required: true, message: '直发单不能为空', trigger: 'change' }],
  serviceProviderId: [{ required: true, message: '公司不能为空', trigger: 'change' }],
  sourceFileUrl: [{ required: true, message: '原始文件不能为空', trigger: 'change' }],
  itemName: [{ required: true, message: '收费项目名称不能为空', trigger: 'blur' }],
  currency: [{ required: true, message: '币种不能为空', trigger: 'change' }],
  originalAmount: [{ required: true, message: '原币金额不能为空', trigger: 'blur' }],
  payMethod: [{ required: true, message: '对公 / 对私不能为空', trigger: 'change' }]
}

const closeGuard = useDirtyClose(() => formData)

const addItem = () => {
  formData.items.push({
    itemName: '',
    currency: 'CNY',
    originalAmount: undefined as unknown as number,
    exchangeRate: undefined,
    payMethod: 'PUBLIC',
    remark: null
  })
}

/** 人民币 = 原币 × 汇率（实时算，展示用；后端按配置/单上汇率重算） */
const rmbOf = (row: JscLogisticsFeeItemVO): number | null => {
  const amount = Number(row.originalAmount || 0)
  if (!amount) return null
  const rate = row.currency === 'CNY' ? 1 : Number(row.exchangeRate || 0)
  if (!rate) return null
  return Math.round(amount * rate * 100) / 100
}

const publicTotal = computed(() =>
  formData.items.reduce((sum, i) => (i.payMethod === 'PUBLIC' ? sum + (rmbOf(i) || 0) : sum), 0)
)
const privateTotal = computed(() =>
  formData.items.reduce((sum, i) => (i.payMethod === 'PRIVATE' ? sum + (rmbOf(i) || 0) : sum), 0)
)

/** 切币种：CNY 汇率恒 1；其它清空（空 = 取配置） */
const onCurrencyChange = (index: number) => {
  formData.items[index].exchangeRate = formData.items[index].currency === 'CNY' ? 1 : undefined
}

/** 船讯下拉（评审 A8 / B13：走 financeShared 共用 loader，自带 checkPermi 防御、不筛 status） */
const loadVesselOptionsIfNeeded = async () => {
  if (vesselOptions.value.length) return
  vesselOptions.value = await loadVesselOptions()
}

const loadBulkOptions = async () => {
  if (bulkOptions.value.length) return
  try {
    // §7 取舍 7：直发下拉用第 3 步已有的 /jsc/bulk-order/page（只列在途 / 已到仓）
    const data = await BulkOrderApi.getBulkOrderPage({ pageNo: 1, pageSize: 100 })
    bulkOptions.value = (data.list || []).filter((b) => b.status === 'IN_TRANSIT' || b.status === 'ARRIVED')
  } catch {
    bulkOptions.value = []
  }
}

/** 打开：create 传默认船讯；update 传列表行（评审 A4：page 行不带 items → 必须先 get 详情再回填，
 *  不然暂存会把原行全删）。详情加载期间弹窗先开着、表单区 loading。 */
const open = async (payload?: { row?: JscLogisticsFeeVO }) => {
  formType.value = payload?.row ? 'update' : 'create'
  dialogVisible.value = true
  formLoading.value = true
  try {
    let row = payload?.row
    if (row?.id) {
      row = await FeeApi.getLogisticsFee(row.id)
      editingVersion.value = row.version
    }
    editingId.value = row?.id
    formData.bizType = row?.bizType || 'VESSEL'
    formData.vesselId = row?.vesselId ?? props.defaultVesselId ?? undefined
    formData.bulkOrderId = row?.bulkOrderId ?? undefined
    formData.serviceProviderId = row?.serviceProviderId ?? undefined
    formData.sourceFileUrl = row?.sourceFileUrl || ''
    formData.remark = row?.remark || ''
    if (row?.items?.length) {
      // 汇率带出可改：CNY 恒 1，其它用单上留存的汇率
      formData.items = row.items.map((i) => ({
        ...i,
        exchangeRate: i.currency === 'CNY' ? 1 : i.exchangeRate ?? undefined
      }))
    } else {
      formData.items = []
      addItem()
    }
    if (formData.bizType === 'VESSEL') await loadVesselOptionsIfNeeded()
    else await loadBulkOptions()
    nextTick(() => {
      formRef.value?.resetFields()
      closeGuard.reset()
    })
  } finally {
    formLoading.value = false
  }
}

const buildSaveReq = () => ({
  bizType: formData.bizType,
  vesselId: formData.bizType === 'VESSEL' ? formData.vesselId ?? null : null,
  bulkOrderId: formData.bizType === 'BULK' ? formData.bulkOrderId ?? null : null,
  serviceProviderId: formData.serviceProviderId!,
  sourceFileUrl: formData.sourceFileUrl || null,
  sourceFileName: formData.sourceFileUrl
    ? (() => {
        try {
          return decodeURIComponent(formData.sourceFileUrl.split('/').pop() || '') || null
        } catch {
          return null
        }
      })()
    : null,
  remark: formData.remark || null,
  items: formData.items.map((i) => ({
    itemName: i.itemName,
    currency: i.currency,
    originalAmount: Number(i.originalAmount || 0),
    exchangeRate: i.currency === 'CNY' ? 1 : i.exchangeRate ?? null,
    payMethod: i.payMethod,
    remark: i.remark ?? null
  }))
})

const submitForm = async (action: 'save' | 'confirm') => {
  await formRef.value?.validate()
  if (!formData.items.length) {
    message.warning('至少录一行费用')
    return
  }
  if (action === 'confirm') {
    try {
      await ElMessageBox.confirm('确认后生成付款申请单和子付款单，进财务「物流费用付款」页，费用单转“待付款”。', '确认费用', {
        type: 'warning'
      })
    } catch {
      return
    }
  }
  formLoading.value = true
  try {
    if (formType.value === 'create') {
      const id = await FeeApi.createLogisticsFee(buildSaveReq())
      if (action === 'confirm') await FeeApi.confirmLogisticsFee({ id, version: 0 })
    } else {
      const id = editingId.value
      const version = editingVersion.value
      if (id == null || version == null) return
      await FeeApi.updateLogisticsFee({ ...buildSaveReq(), id, version })
      // 评审 A3：update 会 bump version → 重取详情拿新 version 再确认，旧 version 必撞并发
      let confirmVersion = version
      if (action === 'confirm') {
        const latest = await FeeApi.getLogisticsFee(id)
        confirmVersion = latest.version
      }
      // 暂存后状态不变（REJECTED 还是 REJECTED）；确认直接转待付款
      if (action === 'confirm') {
        await FeeApi.confirmLogisticsFee({ id, version: confirmVersion })
      }
    }
    message.success(action === 'confirm' ? '已确认，转财务待付款' : '已暂存')
    dialogVisible.value = false
    emit('success')
  } finally {
    formLoading.value = false
  }
}

defineExpose({ open })
</script>
