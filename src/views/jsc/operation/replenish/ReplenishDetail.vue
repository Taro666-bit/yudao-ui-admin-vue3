<template>
  <!-- 补货申请弹窗（带明细表，960px）：查看（只读）/ 审核（通过 / 不通过，原因必填） -->
  <Dialog
    v-model="dialogVisible"
    :title="mode === 'audit' ? '审核补货申请' : '补货申请'"
    width="960px"
    :before-close="closeGuard.beforeClose"
  >
    <div v-loading="formLoading">
      <el-descriptions :column="3" border>
        <el-descriptions-item label="申请单号">{{ detail?.no || '-' }}</el-descriptions-item>
        <el-descriptions-item label="申请类型">
          <el-tag v-if="detail?.applyType === 'NEW_PROJECT'" type="warning" size="small">新品上架</el-tag>
          <el-tag v-else type="info" size="small">补货</el-tag>
        </el-descriptions-item>
        <el-descriptions-item label="申请日期">{{ detail?.applyDate || '-' }}</el-descriptions-item>
        <el-descriptions-item label="申请人">{{ detail?.applicantName || '-' }}</el-descriptions-item>
        <el-descriptions-item label="店铺">{{ detail?.shopName || '-' }}</el-descriptions-item>
        <el-descriptions-item label="项目">{{ detail?.projectName || '-' }}</el-descriptions-item>
        <el-descriptions-item label="目的国家">
          <dict-tag v-if="detail?.countryCode" :type="DICT_TYPE.JSC_COUNTRY" :value="detail.countryCode" />
          <span v-else>-</span>
          <span v-if="detail?.warehouseName" class="ml-6px text-12px text-gray-400">（老单目的仓：{{ detail.warehouseName }}）</span>
        </el-descriptions-item>
        <el-descriptions-item label="状态">
          <JscStatusTag domain="replenish" :value="detail?.status" />
          <span v-if="detail?.convertedCount" class="ml-6px">（已转 {{ detail.convertedCount }} 张采购单）</span>
        </el-descriptions-item>
        <el-descriptions-item label="审核人">
          {{ detail?.auditorName || '—' }}
          {{ detail?.auditTime ? `（${formatDate(detail.auditTime)}）` : '' }}
        </el-descriptions-item>
        <el-descriptions-item label="备注">{{ detail?.remark || '-' }}</el-descriptions-item>
        <el-descriptions-item v-if="detail?.rejectReason" label="不通过原因" :span="3">
          <span class="text-red-500">{{ detail.rejectReason }}</span>
        </el-descriptions-item>
      </el-descriptions>

      <div class="mb-8px mt-16px font-bold">补货明细</div>
      <el-table :data="detail?.items || []" border size="small">
        <el-table-column label="SKU" prop="productSku" min-width="140" />
        <el-table-column label="品名" prop="productName" min-width="200" show-overflow-tooltip />
        <el-table-column label="补货数量" prop="qty" width="110" align="right" />
        <el-table-column label="供应商" min-width="160" show-overflow-tooltip>
          <template #default="{ row }">{{ row.supplierName || '-' }}</template>
        </el-table-column>
        <el-table-column label="采购单" prop="purchaseOrderNo" width="170" />
      </el-table>

      <!-- 审核：结论 + 不通过原因 -->
      <el-form v-if="mode === 'audit'" ref="formRef" :model="formData" :rules="formRules" label-width="110px" class="mt-16px">
        <el-form-item label="审核结论" prop="approve">
          <el-radio-group v-model="formData.approve">
            <el-radio :value="true">通过</el-radio>
            <el-radio :value="false">不通过</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item v-if="formData.approve === false" label="不通过原因" prop="reason">
          <el-input
            v-model="formData.reason"
            type="textarea"
            :rows="3"
            maxlength="500"
            show-word-limit
            placeholder="请输入不通过原因"
          />
        </el-form-item>
      </el-form>
    </div>

    <template #footer>
      <template v-if="mode === 'audit'">
        <el-button @click="closeGuard.close(() => (dialogVisible = false))">取 消</el-button>
        <el-button type="primary" :loading="formLoading" @click="submitForm">确 定</el-button>
      </template>
      <el-button v-else @click="dialogVisible = false">关 闭</el-button>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import { formatDate } from '@/utils/formatTime'
import { DICT_TYPE } from '@/utils/dict'
import * as ReplenishApi from '@/api/jsc/operation/replenish'
import JscStatusTag from '@/views/jsc/components/JscStatusTag.vue'
import { useDirtyClose } from '@/views/jsc/components/useDirtyClose'

/** 补货申请弹窗：view = 查看；audit = 审核（通过 → 已通过；不通过 → 未通过，原因必填） */
defineOptions({ name: 'JscReplenishDetail' })

const message = useMessage()

const dialogVisible = ref(false)
const formLoading = ref(false)
const formRef = ref()
const mode = ref<'view' | 'audit'>('view')
const detail = ref<ReplenishApi.JscReplenishVO>()

const defaultFormData = () => ({ approve: undefined as boolean | undefined, reason: '' })
const formData = ref(defaultFormData())
const closeGuard = useDirtyClose(() => formData.value)

const formRules = {
  approve: [{ required: true, message: '请选择通过或不通过', trigger: 'change' }],
  reason: [
    {
      validator: (_rule: any, value: string, callback: (error?: Error) => void) =>
        formData.value.approve === false && !value.trim()
          ? callback(new Error('不通过原因不能为空'))
          : callback(),
      trigger: 'blur'
    }
  ]
}

/** 打开弹窗 */
const open = async (id: number, openMode: 'view' | 'audit') => {
  mode.value = openMode
  dialogVisible.value = true
  formData.value = defaultFormData()
  formRef.value?.clearValidate()
  formLoading.value = true
  try {
    detail.value = await ReplenishApi.getReplenish(id)
    closeGuard.reset()
  } finally {
    formLoading.value = false
  }
}
defineExpose({ open })

const emit = defineEmits(['success'])
const submitForm = async () => {
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return
  formLoading.value = true
  try {
    await ReplenishApi.auditReplenish({
      id: detail.value!.id!,
      approve: formData.value.approve!,
      reason: formData.value.approve ? undefined : formData.value.reason.trim()
    })
    message.success(formData.value.approve ? '已通过' : '已标记为不通过')
    dialogVisible.value = false
    emit('success')
  } finally {
    formLoading.value = false
  }
}
</script>
