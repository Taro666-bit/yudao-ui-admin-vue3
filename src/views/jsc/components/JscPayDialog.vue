<template>
  <!-- 采购付款回填弹窗（720px 表单弹窗；03 的 1035 行）：抵扣定金默认 0、填了实时重算实际应付、付款日期默认今天、币种默认人民币、金额只读 = 实际应付（2026-12-06 定：一次付清，外币按实付汇率自动折算） -->
  <Dialog v-model="dialogVisible" title="回填付款" width="720px" :before-close="closeGuard.beforeClose">
    <el-alert
      v-if="row?.status === 'UNPAID' && row?.depositBalance != null"
      type="info"
      :closable="false"
      class="mb-12px"
    >
      <template #title>
        供应商当前定金余额：<b>{{ formatAmount(row.depositBalance) || '0' }}</b> 元
      </template>
    </el-alert>

    <el-descriptions v-if="row" :column="2" border size="small" class="mb-12px">
      <el-descriptions-item label="付款单号">{{ row.no }}</el-descriptions-item>
      <el-descriptions-item label="供应商">{{ row.supplierName || '-' }}</el-descriptions-item>
      <el-descriptions-item label="应付金额">{{ formatAmount(row.payableAmount) }}</el-descriptions-item>
      <el-descriptions-item label="付款方式">{{ payMethodText }}</el-descriptions-item>
      <el-descriptions-item label="收款抬头 / 账号" :span="2">
        <template v-if="row.payeeSnapshot">
          {{ row.payeeSnapshot.payeeTitle }} · {{ row.payeeSnapshot.accountNo }}
          <span v-if="row.payeeSnapshot.bankName">（{{ row.payeeSnapshot.bankName }}）</span>
        </template>
        <span v-else>-</span>
      </el-descriptions-item>
    </el-descriptions>

    <el-form ref="formRef" :model="formData" :rules="rules" label-width="110px">
      <el-form-item label="本次抵扣定金" prop="depositDeduct">
        <el-input-number
          v-model="formData.depositDeduct"
          :min="0"
          :max="maxDeduct"
          :precision="2"
          :controls="false"
          class="!w-220px"
          placeholder="默认 0"
          @change="onDeductChange"
        />
        <span class="ml-8px text-12px text-gray-400">实际应付 = 应付 − 抵扣</span>
      </el-form-item>
      <el-form-item label="实际应付">
        <span class="font-bold">{{ formatAmount(actualPayable) }}</span>
      </el-form-item>
      <el-form-item label="付款日期" prop="payTime">
        <el-date-picker
          v-model="formData.payTime"
          type="datetime"
          value-format="YYYY-MM-DD HH:mm:ss"
          placeholder="选择付款时间"
          class="!w-220px"
        />
      </el-form-item>
      <el-form-item label="币种" prop="payCurrency">
        <el-select v-model="formData.payCurrency" class="!w-220px" @change="onCurrencyChange">
          <el-option v-for="dict in getStrDictOptions(DICT_TYPE.JSC_CURRENCY)" :key="dict.value" :label="dict.label" :value="dict.value" />
        </el-select>
      </el-form-item>
      <el-form-item v-if="formData.payCurrency !== 'CNY'" label="汇率" prop="payExchangeRate" required>
        <el-input-number
          v-model="formData.payExchangeRate"
          :min="0"
          :precision="6"
          :controls="false"
          class="!w-220px"
          placeholder="请输入实付汇率"
          @change="recalcPayAmount"
        />
      </el-form-item>
      <el-form-item label="金额" prop="payAmount">
        <el-input-number v-model="formData.payAmount" :min="0.01" :precision="2" :controls="false" class="!w-220px" disabled />
        <span v-if="formData.payCurrency !== 'CNY'" class="ml-8px text-12px text-gray-400">
          约人民币 {{ formatAmount(payRmbPreview) }}
        </span>
      </el-form-item>
      <el-form-item label="凭证" prop="voucherFileUrl">
        <UploadFile
          v-model="formData.voucherFileUrl"
          :limit="1"
          :file-type="['pdf', 'png', 'jpg', 'jpeg']"
          :file-size="20"
          :is-show-tip="false"
        />
      </el-form-item>
    </el-form>

    <template #footer>
      <el-button @click="closeGuard.close(() => (dialogVisible = false))">取 消</el-button>
      <el-button type="primary" :loading="formLoading" @click="submitForm">确 定</el-button>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import * as PaymentApi from '@/api/jsc/finance/payment'
import type { JscPaymentVO } from '@/api/jsc/finance/payment'
import { JscPayMethodEnum } from '@/api/jsc/common/enums'
import { DICT_TYPE, getStrDictOptions } from '@/utils/dict'
import { formatDate } from '@/utils/formatTime'
import { useDirtyClose } from '@/views/jsc/components/useDirtyClose'
import { formatAmount } from '@/views/jsc/components/format'

/** 采购付款【回填】（§3.2.1）：费用单的 LOGISTICS 回填不放抵扣（传 0），弹窗里也不显示抵扣行 */
defineOptions({ name: 'JscPayDialog' })

const message = useMessage()
const emit = defineEmits<{ success: [] }>()

const dialogVisible = ref(false)
const formLoading = ref(false)
const formRef = ref()
const row = ref<JscPaymentVO | null>(null)

const formData = reactive({
  depositDeduct: 0 as number,
  payTime: '',
  payCurrency: 'CNY',
  payExchangeRate: undefined as number | undefined,
  payAmount: undefined as number | undefined,
  voucherFileUrl: '' as string
})

const rules = {
  payTime: [{ required: true, message: '付款日期不能为空', trigger: 'change' }],
  payCurrency: [{ required: true, message: '币种不能为空', trigger: 'change' }],
  payExchangeRate: [{ required: true, message: '外币请填实付汇率', trigger: 'blur' }],
  payAmount: [{ required: true, message: '金额不能为空', trigger: 'blur' }]
}

const closeGuard = useDirtyClose(() => formData)

/** 实际应付 = 应付 − 抵扣（前端只做显示，后端按库里的重算） */
const actualPayable = computed(() => {
  if (!row.value) return 0
  const payable = Number(row.value.payableAmount || 0)
  const deduct = Number(formData.depositDeduct || 0)
  return Math.max(0, Math.round((payable - deduct) * 100) / 100)
})

/** 抵扣上限 = min(应付金额, 定金余额)（评审 B7：余额没拿到时兜底应付金额；超余额后端还拦一道） */
const maxDeduct = computed(() => {
  const payable = Number(row.value?.payableAmount || 0)
  const balance = row.value?.depositBalance
  return balance != null ? Math.min(payable, Number(balance)) : payable
})

/** 外币的人民币预览：汇率空 = 后端取配置，这里没法算就不显示 */
const payRmbPreview = computed(() => {
  const rate = formData.payExchangeRate
  if (!rate || !formData.payAmount) return null
  return Math.round(formData.payAmount * rate * 100) / 100
})

const payMethodText = computed(() =>
  row.value?.payMethod === JscPayMethodEnum.PUBLIC ? '对公' : row.value?.payMethod === JscPayMethodEnum.PRIVATE ? '对私' : '-'
)

/** 金额只读（2026-12-06 定：一次付清）：人民币 = 实际应付；外币 = 实际应付 ÷ 实付汇率，保留 2 位 */
const recalcPayAmount = () => {
  const base = actualPayable.value
  if (formData.payCurrency === 'CNY') {
    formData.payAmount = base || undefined
    return
  }
  const rate = formData.payExchangeRate
  formData.payAmount = rate ? Math.round((base / rate) * 100) / 100 || undefined : undefined
}

/** 打开弹窗：row 必须是页面行上带 depositBalance 的那一行（§3.2 RespVO） */
const open = (payment: JscPaymentVO) => {
  row.value = payment
  formData.depositDeduct = 0
  formData.payTime = formatDate(new Date(), 'YYYY-MM-DD HH:mm:ss')
  formData.payCurrency = 'CNY'
  formData.payExchangeRate = undefined
  formData.payAmount = undefined
  formData.voucherFileUrl = ''
  dialogVisible.value = true
  nextTick(() => {
    formRef.value?.resetFields()
    // 金额默认 = 实际应付（抵扣默认 0 → 就是应付金额）
    formData.payAmount = Number(payment.payableAmount || 0) || undefined
    closeGuard.reset()
  })
}

/** 改抵扣 → 金额跟着实际应付走（金额只读，2026-12-06 定：一次付清） */
const onDeductChange = () => {
  if (formData.depositDeduct == null) formData.depositDeduct = 0
  recalcPayAmount()
}

/** 切外币 → 清汇率重算（外币未填汇率时金额置空，等汇率填入 @change 再算）；切回人民币 → 汇率恒 1 不显示 */
const onCurrencyChange = () => {
  formData.payExchangeRate = undefined
  recalcPayAmount()
}

const submitForm = async () => {
  if (!row.value) return
  await formRef.value?.validate()
  if (row.value.paymentType === 'LOGISTICS' && Number(formData.depositDeduct || 0) > 0) {
    message.warning('物流费用回填不能抵扣定金')
    return
  }
  formLoading.value = true
  try {
    await PaymentApi.payPayment({
      id: row.value.id,
      version: row.value.version,
      supplierId: row.value.supplierId ?? null,
      depositDeduct: Number(formData.depositDeduct || 0),
      payTime: formData.payTime,
      payCurrency: formData.payCurrency,
      payAmount: Number(formData.payAmount || 0),
      payExchangeRate: formData.payCurrency === 'CNY' ? null : formData.payExchangeRate ?? null,
      voucherFileUrl: formData.voucherFileUrl || null
    })
    message.success('已回填')
    dialogVisible.value = false
    emit('success')
  } finally {
    formLoading.value = false
  }
}

defineExpose({ open })
</script>
