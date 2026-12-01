<template>
  <!-- 定金流水新建 / 编辑弹窗（480px 小弹窗；03 的 1062～1074 行字段表）：日期、供应商、金额（正数）、经办人、备注 -->
  <Dialog
    v-model="dialogVisible"
    :title="formType === 'create' ? '新建定金流水' : '编辑定金流水'"
    width="480px"
    :before-close="closeGuard.beforeClose"
  >
    <el-form ref="formRef" :model="formData" :rules="rules" label-width="80px">
      <el-form-item label="日期" prop="payDate">
        <el-date-picker
          v-model="formData.payDate"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="选择日期"
          class="!w-220px"
        />
      </el-form-item>
      <el-form-item label="供应商" prop="supplierId">
        <ArchiveSelect v-model="formData.supplierId" archive="supplier" :disabled="formType === 'update'" class="!w-220px" />
        <div v-if="formType === 'update'" class="w-full text-12px text-gray-400">手录流水不能换供应商（要换就删了重录）</div>
      </el-form-item>
      <el-form-item label="金额" prop="amount">
        <el-input-number v-model="formData.amount" :min="0.01" :precision="2" :controls="false" class="!w-220px" />
        <div class="w-full text-12px text-gray-400">只录正数；负数（抵扣）由付款回填自动生成</div>
      </el-form-item>
      <el-form-item label="经办人" prop="handlerId">
        <el-select v-model="formData.handlerId" filterable class="!w-220px" placeholder="默认当前登录人">
          <el-option v-for="user in users" :key="user.id" :label="user.nickname" :value="user.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="备注" prop="remark">
        <el-input v-model="formData.remark" type="textarea" :rows="2" maxlength="200" placeholder="选填，如“首次定金”" />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="closeGuard.close(() => (dialogVisible = false))">取 消</el-button>
      <el-button type="primary" :loading="formLoading" @click="submitForm">确 定</el-button>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import * as DepositApi from '@/api/jsc/finance/deposit'
import type { JscDepositRecordVO } from '@/api/jsc/finance/deposit'
import * as UserApi from '@/api/system/user'
import { useUserStore } from '@/store/modules/user'
import { formatDate } from '@/utils/formatTime'
import ArchiveSelect from '@/views/jsc/components/ArchiveSelect.vue'
import { useDirtyClose } from '@/views/jsc/components/useDirtyClose'

/** 定金流水【新建】【编辑】共用（03 的 1062～1074 行字段表；编辑不许改供应商，§3.3） */
defineOptions({ name: 'JscDepositForm' })

const message = useMessage()
const emit = defineEmits<{ success: [] }>()

const dialogVisible = ref(false)
const formLoading = ref(false)
const formType = ref<'create' | 'update'>('create')
const formRef = ref()
const users = ref<{ id: number; nickname: string }[]>([])

const formData = reactive({
  supplierId: undefined as number | undefined,
  payDate: '',
  amount: undefined as number | undefined,
  handlerId: undefined as number | undefined,
  remark: ''
})

const rules = {
  payDate: [{ required: true, message: '日期不能为空', trigger: 'change' }],
  supplierId: [{ required: true, message: '供应商不能为空', trigger: 'change' }],
  amount: [{ required: true, message: '金额不能为空', trigger: 'blur' }],
  handlerId: [{ required: true, message: '经办人不能为空', trigger: 'change' }]
}

const closeGuard = useDirtyClose(() => formData)

const open = async (payload?: { row: JscDepositRecordVO }) => {
  formType.value = payload?.row ? 'update' : 'create'
  editingId.value = payload?.row?.id
  formData.supplierId = payload?.row?.supplierId
  formData.payDate = payload?.row?.payDate || formatDate(new Date(), 'YYYY-MM-DD')
  formData.amount = payload?.row?.amount != null && payload.row.amount > 0 ? payload.row.amount : undefined
  formData.handlerId = payload?.row?.handlerId ?? undefined
  formData.remark = payload?.row?.remark || ''
  dialogVisible.value = true
  if (!users.value.length) {
    try {
      users.value = (await UserApi.getSimpleUserList()) || []
    } catch {
      users.value = []
    }
  }
  nextTick(() => {
    formRef.value?.resetFields()
    if (!payload?.row) {
      // 默认当前登录人（03 字段表：经办人“带出当前用户，可改”）
      const { user } = useUserStore()
      formData.handlerId = formData.handlerId ?? user.id
    }
    closeGuard.reset()
  })
}

const submitForm = async () => {
  await formRef.value?.validate()
  formLoading.value = true
  try {
    if (formType.value === 'create') {
      await DepositApi.createDeposit({
        supplierId: formData.supplierId!,
        payDate: formData.payDate,
        amount: Number(formData.amount),
        handlerId: formData.handlerId,
        remark: formData.remark || undefined
      })
      message.success('已新增')
    } else {
      await DepositApi.updateDeposit({
        id: editingId.value!,
        payDate: formData.payDate,
        amount: Number(formData.amount),
        handlerId: formData.handlerId,
        remark: formData.remark || undefined
      })
      message.success('已保存')
    }
    dialogVisible.value = false
    emit('success')
  } finally {
    formLoading.value = false
  }
}

/** 编辑行的 id（评审 B6：open 里直接记，不再搞 openOriginal / openWithId 包装） */
const editingId = ref<number>()

defineExpose({ open })
</script>
