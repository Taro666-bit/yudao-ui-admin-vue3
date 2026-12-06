<template>
  <!-- 子付款单回填弹窗（720px；03 的 1054 行：付款时间、币种（默认人民币）、金额（只读 = 应付）、汇率（外币必填）、凭证；收款抬头账号已带出；2026-12-06 定：一次付清，外币按实付汇率自动折算） -->
  <Dialog v-model="dialogVisible" title="回填子付款单" width="720px" :before-close="closeGuard.beforeClose">
    <el-descriptions v-if="row" :column="2" border size="small" class="mb-12px">
      <el-descriptions-item label="子付款单号">{{ row.no }}</el-descriptions-item>
      <el-descriptions-item label="公司">{{ row.serviceProviderName || '-' }}</el-descriptions-item>
      <el-descriptions-item label="应付金额（人民币）">{{ formatAmount(row.payableAmount) }}</el-descriptions-item>
      <el-descriptions-item label="对公 / 对私">{{ row.payMethod === 'PUBLIC' ? '对公' : '对私' }}</el-descriptions-item>
      <el-descriptions-item label="收款抬头 / 账号" :span="2">
        <template v-if="row.payeeSnapshot">
          {{ row.payeeSnapshot.payeeTitle }} · {{ row.payeeSnapshot.accountNo }}
          <span v-if="row.payeeSnapshot.bankName">（{{ row.payeeSnapshot.bankName }}）</span>
        </template>
        <span v-else>-</span>
      </el-descriptions-item>
    </el-descriptions>

    <el-form ref="formRef" :model="formData" :rules="rules" label-width="110px">
      <el-form-item label="付款时间" prop="payTime">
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
        <span v-if="formData.payCurrency !== 'CNY' && payRmbPreview" class="ml-8px text-12px text-gray-400">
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
import { DICT_TYPE, getStrDictOptions } from '@/utils/dict'
import { formatDate } from '@/utils/formatTime'
import { useDirtyClose } from '@/views/jsc/components/useDirtyClose'
import { formatAmount } from '@/views/jsc/components/format'

/** 物流子付款单【回填】：不抵扣定金（§3.2.1 LOGISTICS 的 depositDeduct 必须 0），没有账期起算日 */
defineOptions({ name: 'JscSubPayDialog' })

const message = useMessage()
const emit = defineEmits<{ success: [] }>()

const dialogVisible = ref(false)
const formLoading = ref(false)
const formRef = ref()
const row = ref<JscPaymentVO | null>(null)

const formData = reactive({
  payTime: '',
  payCurrency: 'CNY',
  payExchangeRate: undefined as number | undefined,
  payAmount: undefined as number | undefined,
  voucherFileUrl: '' as string
})

const rules = {
  payTime: [{ required: true, message: '付款时间不能为空', trigger: 'change' }],
  payCurrency: [{ required: true, message: '币种不能为空', trigger: 'change' }],
  payExchangeRate: [{ required: true, message: '外币请填实付汇率', trigger: 'blur' }],
  payAmount: [{ required: true, message: '金额不能为空', trigger: 'blur' }]
}

/** 评审 B5：脏关闭照 JscPayDialog（填了内容点 × / 取消弹确认） */
const closeGuard = useDirtyClose(() => formData)

/** 金额只读（2026-12-06 定：一次付清）：人民币 = 实际应付；外币 = 实际应付 ÷ 实付汇率，保留 2 位 */
const recalcPayAmount = () => {
  const base = Number(row.value?.payableAmount || 0)
  if (formData.payCurrency === 'CNY') {
    formData.payAmount = base || undefined
    return
  }
  const rate = formData.payExchangeRate
  formData.payAmount = rate ? Math.round((base / rate) * 100) / 100 || undefined : undefined
}

/** 切币种 → 汇率清空重算（外币未填汇率时金额置空，等汇率填入 @change 再算） */
const onCurrencyChange = () => {
  formData.payExchangeRate = undefined
  recalcPayAmount()
}

const payRmbPreview = computed(() => {
  const rate = formData.payExchangeRate
  if (!rate || !formData.payAmount) return null
  return Math.round(formData.payAmount * rate * 100) / 100
})

const open = (payment: JscPaymentVO) => {
  row.value = payment
  formData.payTime = formatDate(new Date(), 'YYYY-MM-DD HH:mm:ss')
  formData.payCurrency = 'CNY'
  formData.payExchangeRate = undefined
  formData.payAmount = undefined
  formData.voucherFileUrl = ''
  dialogVisible.value = true
  nextTick(() => {
    formRef.value?.resetFields()
    formData.payAmount = Number(payment.payableAmount || 0) || undefined
    closeGuard.reset()
  })
}

const submitForm = async () => {
  if (!row.value) return
  await formRef.value?.validate()
  formLoading.value = true
  try {
    await PaymentApi.payPayment({
      id: row.value.id,
      version: row.value.version,
      supplierId: null,
      depositDeduct: 0,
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
