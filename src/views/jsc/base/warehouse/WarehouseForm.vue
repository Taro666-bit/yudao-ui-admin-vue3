<template>
  <Dialog v-model="dialogVisible" :title="dialogTitle" width="720px" :before-close="closeGuard.beforeClose">
    <el-form
      ref="formRef"
      v-loading="formLoading"
      :model="formData"
      :rules="formRules"
      label-width="110px"
    >
      <el-row>
        <el-col :span="24">
          <el-form-item label="仓库名称" prop="name">
            <el-input v-model="formData.name" placeholder="请输入仓库名称" maxlength="100" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="所在国家/地区" prop="countryCode">
            <el-select v-model="formData.countryCode" filterable placeholder="请选择国家/地区" class="w-1/1">
              <el-option
                v-for="dict in getStrDictOptions(DICT_TYPE.JSC_COUNTRY)"
                :key="dict.value"
                :label="dict.label"
                :value="dict.value"
              />
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="类型" prop="type">
            <el-radio-group v-model="formData.type">
              <el-radio v-for="opt in typeOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</el-radio>
            </el-radio-group>
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="状态" prop="status">
            <el-switch
              v-model="formData.status"
              :active-value="CommonStatusEnum.ENABLE"
              :inactive-value="CommonStatusEnum.DISABLE"
              active-text="启用"
              inactive-text="停用"
            />
            <div class="w-full text-12px leading-18px text-gray-400">停用后柜子不能再去这个仓</div>
          </el-form-item>
        </el-col>
      </el-row>
    </el-form>
    <template #footer>
      <el-button @click="closeGuard.close(() => (dialogVisible = false))">取 消</el-button>
      <el-button type="primary" :loading="formLoading" @click="submitForm">确 定</el-button>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import { DICT_TYPE, getStrDictOptions } from '@/utils/dict'
import { CommonStatusEnum } from '@/utils/constants'
import * as WarehouseApi from '@/api/jsc/basedata/warehouse'
import { JscWarehouseTypeEnum } from '@/api/jsc/common/enums'
import { useDirtyClose } from '@/views/jsc/components/useDirtyClose'

/** 海外仓 新增 / 编辑弹窗 */
defineOptions({ name: 'JscWarehouseForm' })

const message = useMessage()

const dialogVisible = ref(false)
const dialogTitle = ref('')
const formLoading = ref(false)
const formType = ref('')
const formRef = ref()

const typeOptions = [
  { label: '自营海外仓', value: JscWarehouseTypeEnum.SELF },
  { label: '平台仓', value: JscWarehouseTypeEnum.PLATFORM }
]

const defaultFormData = (): WarehouseApi.JscWarehouseVO => ({
  id: undefined,
  name: '',
  countryCode: undefined,
  type: JscWarehouseTypeEnum.SELF,
  status: CommonStatusEnum.ENABLE
})
const formData = ref<WarehouseApi.JscWarehouseVO>(defaultFormData())
const closeGuard = useDirtyClose(() => formData.value)

const formRules = reactive({
  name: [{ required: true, message: '仓库名称不能为空', trigger: 'blur' }],
  countryCode: [{ required: true, message: '所在国家/地区不能为空', trigger: 'change' }],
  type: [{ required: true, message: '类型不能为空', trigger: 'change' }],
  status: [{ required: true, message: '状态不能为空', trigger: 'change' }]
})

/** 打开弹窗 */
const open = async (type: string, id?: number) => {
  dialogVisible.value = true
  dialogTitle.value = type === 'create' ? '新建海外仓' : '编辑海外仓'
  formType.value = type
  resetForm()
  if (id) {
    formLoading.value = true
    try {
      formData.value = { ...(await WarehouseApi.getWarehouse(id)) }
      closeGuard.reset()
    } finally {
      formLoading.value = false
    }
  }
}
defineExpose({ open })

const emit = defineEmits(['success'])
const submitForm = async () => {
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return
  formLoading.value = true
  try {
    const data = formData.value as unknown as WarehouseApi.JscWarehouseVO
    if (formType.value === 'create') {
      await WarehouseApi.createWarehouse(data)
      message.success('新建成功')
    } else {
      await WarehouseApi.updateWarehouse(data)
      message.success('保存成功')
    }
    dialogVisible.value = false
    emit('success')
  } finally {
    formLoading.value = false
  }
}

const resetForm = () => {
  formData.value = defaultFormData()
  formRef.value?.clearValidate()
  closeGuard.reset()
}
</script>
