<template>
  <!-- 合同 / 结算单弹窗（960px 带明细表；03 的 443 / 455 行）：view 只读、edit 编辑草稿（买单可改行金额）、confirm 结算确认 = edit 的按钮文字换 -->
  <Dialog
    v-model="dialogVisible"
    :title="dialogTitle"
    width="960px"
    :before-close="closeGuard.beforeClose"
  >
    <!-- 黄条：行数量改了和报关单对不上（03 的 443 行“与报关单不一致：N 行”；数据来自 get 的 mismatchLines） -->
    <el-alert v-if="mismatchCount > 0" type="warning" :closable="false" show-icon class="mb-12px">
      <template #title>与报关单不一致：{{ mismatchCount }} 行</template>
      <div class="text-13px leading-20px">
        <span v-for="line in mismatchLines" :key="line.itemId" class="mr-12px">
          {{ line.sku || line.name || line.itemId }}：合同 {{ line.contractQty }} / 报关 {{ line.declareQty }}（差 {{ line.diffQty > 0 ? '+' : '' }}{{ line.diffQty }}）
        </span>
      </div>
      <div class="text-12px text-gray-500">照样能保存（03：只提醒不拦截）</div>
    </el-alert>

    <el-descriptions v-if="detail" :column="3" border size="small" class="mb-12px">
      <el-descriptions-item label="单号">{{ detail.no }}</el-descriptions-item>
      <el-descriptions-item label="供应商">{{ detail.supplierName || '-' }}</el-descriptions-item>
      <el-descriptions-item label="关联">
        {{ detail.sourceType === 'BULK' ? detail.bulkOrderNo || '-' : detail.vesselName || '-' }}
      </el-descriptions-item>
      <el-descriptions-item label="报关单号">
        <span :class="{ 'text-gray-400': declDisplay.gray }" :title="declDisplay.tip">{{ declDisplay.text }}</span>
      </el-descriptions-item>
      <el-descriptions-item label="账期">{{ detail.paymentDays != null ? `${detail.paymentDays} 天` : '-' }}</el-descriptions-item>
      <el-descriptions-item label="到期日">{{ detail.dueDate || '-' }}</el-descriptions-item>
    </el-descriptions>

    <el-form ref="formRef" :model="formData" :rules="rules" label-width="110px">
      <el-form-item v-if="isNormal" label="开票抬头" prop="invoiceTitleId">
        <el-select
          v-model="formData.invoiceTitleId"
          :disabled="!editable"
          filterable
          class="!w-360px"
          placeholder="选供应商档案里的抬头"
        >
          <el-option
            v-for="t in invoiceTitles"
            :key="t.id"
            :label="t.titleName"
            :value="t.id!"
          />
        </el-select>
        <span v-if="editable && !invoiceTitles.length" class="ml-8px text-12px text-warning">
          该供应商还没有开票抬头，去供应商档案补
        </span>
      </el-form-item>
      <el-form-item label="账期起算日" prop="startDate">
        <el-date-picker
          v-model="formData.startDate"
          type="date"
          value-format="YYYY-MM-DD"
          :disabled="!editable"
          placeholder="默认实际开船日"
          class="!w-220px"
        />
        <span class="ml-8px text-12px text-gray-400">到期日 = 起算日 + 账期（保存后重算）</span>
      </el-form-item>
      <el-form-item label="付款方式" prop="payMethod">
        <el-radio-group v-model="formData.payMethod" :disabled="!editable">
          <el-radio value="PUBLIC">对公</el-radio>
          <el-radio value="PRIVATE">对私</el-radio>
        </el-radio-group>
        <span class="ml-8px text-12px text-gray-400">改了会重新带对应付款方式的收款账户</span>
      </el-form-item>
      <el-form-item v-if="editable" label="备注" prop="remark">
        <el-input v-model="formData.remark" maxlength="200" placeholder="选填" class="!w-360px" />
      </el-form-item>
      <!-- view 模式备注只读显示（评审 B9） -->
      <el-form-item v-if="!editable && detail?.remark" label="备注">
        <span class="text-13px">{{ detail.remark }}</span>
      </el-form-item>
    </el-form>

    <!-- 合计（评审 B10）：view 用后端 detail 的合计；edit / confirm 用行上的实时预览 -->
    <div v-if="detail" class="mb-12px text-right text-13px">
      <template v-if="editable">
        合计数量 <b>{{ summaryQty }}</b> · 合计金额 <b>{{ formatAmount(summaryAmount) }}</b>
      </template>
      <template v-else>
        合计数量 <b>{{ detail.totalQty ?? '-' }}</b> · 合计金额 <b>{{ formatAmount(detail.totalAmount) }}</b>
      </template>
    </div>

    <!-- 明细行 -->
    <el-table :data="items" border size="small" show-summary :summary-method="summaryMethod">
      <el-table-column label="SKU" prop="sku" width="140">
        <template #default="{ row }">{{ row.sku || '-' }}</template>
      </el-table-column>
      <el-table-column label="品名" min-width="160" show-overflow-tooltip>
        <template #default="{ row }">{{ row.name || '-' }}</template>
      </el-table-column>
      <el-table-column label="数量" width="140" align="right">
        <template #default="{ row }">
          <el-input-number
            v-if="canEditItems"
            v-model="row.qty"
            :min="0"
            :precision="0"
            :controls="false"
            size="small"
            class="!w-120px"
            @change="recalcRow(row)"
          />
          <span v-else>{{ row.qty }}</span>
        </template>
      </el-table-column>
      <el-table-column label="单价" width="150" align="right">
        <template #default="{ row }">
          <el-input-number
            v-if="canEditItems"
            v-model="row.price"
            :min="0"
            :precision="4"
            :controls="false"
            size="small"
            class="!w-130px"
            @change="recalcRow(row)"
          />
          <span v-else>{{ formatPrice(row.price) || '-' }}</span>
        </template>
      </el-table-column>
      <el-table-column label="金额" width="130" align="right">
        <template #default="{ row }">{{ formatAmount(row.amount) }}</template>
      </el-table-column>
    </el-table>

    <template #footer>
      <el-button @click="closeGuard.close(() => (dialogVisible = false))">取 消</el-button>
      <el-button v-if="mode !== 'view'" type="primary" :loading="formLoading" @click="submitForm">
        {{ mode === 'confirm' ? '结算确认' : '保 存' }}
      </el-button>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import * as ContractApi from '@/api/jsc/purchase/contract'
import type { JscPurchaseContractItemVO, JscPurchaseContractVO } from '@/api/jsc/purchase/contract'
import * as SupplierApi from '@/api/jsc/basedata/supplier'
import type { JscSupplierInvoiceTitleVO } from '@/api/jsc/basedata/supplier'
import { checkPermi } from '@/utils/permission'
import { useDirtyClose } from '@/views/jsc/components/useDirtyClose'
import { formatAmount, formatPrice } from '@/views/jsc/components/format'
import { declNoDisplay } from '@/views/jsc/components/financeShared'

/** 查看 / 编辑 / 结算确认共用一个弹窗，按 mode（任务书 §5 前端第 3 条）：
 *  view 只读；edit 保存（update）；confirm 保存并确认（update → confirm）。买单（BUYOUT）行可改数量单价；正报（NORMAL）行只读。 */
defineOptions({ name: 'JscContractDialog' })

const message = useMessage()
const emit = defineEmits<{ success: [] }>()

const dialogVisible = ref(false)
const formLoading = ref(false)
const mode = ref<'view' | 'edit' | 'confirm'>('view')
const detail = ref<JscPurchaseContractVO | null>(null)
const items = ref<JscPurchaseContractItemVO[]>([])
const invoiceTitles = ref<JscSupplierInvoiceTitleVO[]>([])
const formRef = ref()

const formData = reactive({
  startDate: undefined as string | undefined,
  payMethod: 'PUBLIC' as 'PUBLIC' | 'PRIVATE',
  invoiceTitleId: undefined as number | undefined,
  remark: '' as string
})

const rules = {
  startDate: [{ required: true, message: '账期起算日不能为空', trigger: 'change' }],
  payMethod: [{ required: true, message: '付款方式不能为空', trigger: 'change' }]
}

const closeGuard = useDirtyClose(() => ({ ...formData, items: items.value.map((i) => [i.id, i.qty, i.price]) }))

const editable = computed(() => mode.value !== 'view')
const isNormal = computed(() => detail.value?.billType === 'NORMAL')
/** 只有买单（BUYOUT）的行能改（03 的 455 行“弹窗可改金额”；NORMAL 的行不许改，传了后端也忽略） */
const canEditItems = computed(() => editable.value && detail.value?.billType === 'BUYOUT')

const dialogTitle = computed(() => {
  const name = detail.value?.billType === 'BUYOUT' ? '结算单' : '采购合同'
  if (mode.value === 'view') return `查看${name}`
  if (mode.value === 'confirm') return `结算确认 · ${detail.value?.no || ''}`
  return `编辑${name}草稿`
})

const mismatchLines = computed(() => detail.value?.mismatchLines || [])
const mismatchCount = computed(() => mismatchLines.value.length)

const declDisplay = computed(() => declNoDisplay(detail.value?.declNos))

/** NORMAL 合同：开票抬头从供应商档案的子表取（§3.1 update 校验“属于该供应商”）。
 *  评审 A7：getSupplier 要 jsc:supplier:query（运营主管没有）→ 只在能编辑的正报合同里调，view 只读不调。 */
const loadInvoiceTitles = async (supplierId?: number | null) => {
  invoiceTitles.value = []
  if (!supplierId) return
  if (!checkPermi(['jsc:supplier:query'])) return
  try {
    const supplier = await SupplierApi.getSupplier(supplierId)
    invoiceTitles.value = supplier.invoiceTitles || []
  } catch {
    invoiceTitles.value = []
  }
}

const open = async (payment: { id: number; mode: 'view' | 'edit' | 'confirm' }) => {
  mode.value = payment.mode
  dialogVisible.value = true
  formLoading.value = true
  try {
    const data = await ContractApi.getPurchaseContract(payment.id)
    detail.value = data
    items.value = (data.items || []).map((i) => ({ ...i }))
    formData.startDate = data.startDate || undefined
    formData.payMethod = (data.payMethod as 'PUBLIC' | 'PRIVATE') || 'PUBLIC'
    formData.invoiceTitleId = data.invoiceTitleId ?? undefined
    formData.remark = data.remark || ''
    // 评审 A7：抬头下拉只在可编辑的正报合同里加载（view 模式 / 运营主管没有 jsc:supplier:query 都不调）
    if (editable.value && data.billType === 'NORMAL') await loadInvoiceTitles(data.supplierId)
    nextTick(() => closeGuard.reset())
  } finally {
    formLoading.value = false
  }
}

/** 买单行改数量 / 单价 → 金额 = 数量 × 单价（保留 2 位；后端按 qty × price 重算、不信前端） */
const recalcRow = (row: JscPurchaseContractItemVO) => {
  row.amount = Math.round(Number(row.qty || 0) * Number(row.price || 0) * 100) / 100
}

/** 合计行（编辑明细表里的“合计”行） */
const summaryMethod = () => {
  return ['合计', '', `${summaryQty.value}`, '', formatAmount(summaryAmount.value)]
}

/** 实时合计（评审 B10 的 edit / confirm 预览） */
const summaryQty = computed(() => items.value.reduce((sum, i) => sum + Number(i.qty || 0), 0))
const summaryAmount = computed(() => items.value.reduce((sum, i) => sum + Number(i.amount || 0), 0))

const submitForm = async () => {
  if (!detail.value) return
  await formRef.value?.validate()
  formLoading.value = true
  try {
    await ContractApi.updatePurchaseContract({
      id: detail.value.id,
      version: detail.value.version,
      startDate: formData.startDate || null,
      payMethod: formData.payMethod,
      invoiceTitleId: detail.value.billType === 'NORMAL' ? formData.invoiceTitleId ?? null : null,
      remark: formData.remark || null,
      items: canEditItems.value
        ? items.value.map((i) => ({ id: i.id, qty: Number(i.qty || 0), price: Number(i.price || 0), amount: Number(i.amount || 0) }))
        : undefined
    })
    if (mode.value === 'confirm') {
      // 评审 A2：update 会 bump version，拿旧 version 点 confirm 必撞并发 → 重取详情拿新 version
      const latest = await ContractApi.getPurchaseContract(detail.value.id)
      detail.value = latest
      const confirmed = await ContractApi.confirmPurchaseContract({ id: latest.id, version: latest.version })
      message.success(`已确认，付款单已生成（${confirmed.no || ''}）`)
    } else {
      message.success('已保存')
    }
    dialogVisible.value = false
    emit('success')
  } finally {
    formLoading.value = false
  }
}

defineExpose({ open })
</script>
