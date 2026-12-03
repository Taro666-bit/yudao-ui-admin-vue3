<template>
  <!-- 编辑汇率（2026-12-03 v1.6）：币种不可改，只填一个数 -->
  <Dialog v-model="dialogVisible" :title="`编辑汇率 · ${row?.currencyName ?? ''}（${row?.currency ?? ''}）`" width="500px">
    <el-form ref="formRef" v-loading="formLoading" :model="formData" :rules="formRules" label-position="top">
      <el-form-item label="汇率（1 外币 = ? 人民币）" prop="rate">
        <el-input-number
          v-model="formData.rate"
          :precision="6"
          :min="0.000001"
          :controls="false"
          class="!w-1/1"
          placeholder="请输入，最多 6 位小数"
        />
        <div class="w-full text-12px leading-18px text-gray-400">改了只影响之后的单据；用过的汇率记在各单据行上</div>
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="dialogVisible = false">取 消</el-button>
      <el-button type="primary" :loading="formLoading" @click="submitForm">确 定</el-button>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import * as BaseParamApi from '@/api/jsc/basedata/base-param'

/** 汇率编辑弹窗（基础数据 > 汇率） */
defineOptions({ name: 'JscExchangeRateForm' })

const message = useMessage()

const dialogVisible = ref(false)
const formLoading = ref(false)
const formRef = ref()
const row = ref<BaseParamApi.JscExchangeRateVO | null>(null)

const formData = ref<{ rate?: number }>({})
const formRules = reactive({
  rate: [{ required: true, message: '汇率不能为空', trigger: 'blur' }]
})

/** 打开弹窗（row 必传：汇率页的编辑按钮） */
const open = (target: BaseParamApi.JscExchangeRateVO) => {
  row.value = target
  formData.value = { rate: target.rate ?? undefined }
  dialogVisible.value = true
}
defineExpose({ open })

const emit = defineEmits(['success'])
const submitForm = async () => {
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return
  if (!row.value) return
  formLoading.value = true
  try {
    await BaseParamApi.updateExchangeRate({ currency: row.value.currency, rate: formData.value.rate! })
    message.success('保存成功')
    message.warning('约 1 分钟后生效') // 「提示约 1 分钟后生效」的实现方式：成功后紧跟一条 warning
    dialogVisible.value = false
    emit('success')
  } finally {
    formLoading.value = false
  }
}
</script>
