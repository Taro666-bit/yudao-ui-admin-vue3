<template>
  <Dialog v-model="dialogVisible" :title="dialogTitle" width="960px" :before-close="closeGuard.beforeClose">
    <el-form
      ref="formRef"
      v-loading="formLoading"
      :model="formData"
      :rules="formRules"
      label-width="100px"
    >
      <el-row>
        <el-col :span="12">
          <el-form-item label="公司名称" prop="name">
            <el-input v-model="formData.name" placeholder="请输入公司名称" maxlength="200" />
            <div class="w-full text-12px leading-18px text-gray-400">货代、拖车、清关公司都在这一张名单里，不分类型</div>
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="国内/国外" prop="regionType">
            <el-radio-group v-model="formData.regionType">
              <el-radio :value="JscRegionTypeEnum.DOMESTIC">国内</el-radio>
              <el-radio :value="JscRegionTypeEnum.OVERSEAS">国外</el-radio>
            </el-radio-group>
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="联系人" prop="contact">
            <el-input v-model="formData.contact" placeholder="请输入联系人" maxlength="100" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="联系方式" prop="mobile">
            <el-input v-model="formData.mobile" placeholder="请输入联系方式" maxlength="30" />
          </el-form-item>
        </el-col>
        <el-col :span="24">
          <el-form-item label="服务港口" prop="servicePort">
            <el-input v-model="formData.servicePort" placeholder="请输入服务港口" maxlength="255" />
          </el-form-item>
        </el-col>
      </el-row>
      <el-form-item label="收款抬头账号" label-width="100px" class="!mb-0">
        <div class="w-full">
          <JscPayeeAccountTable v-model="formData.payeeAccounts" prop-prefix="payeeAccounts" />
          <div class="mt-6px text-12px text-gray-400">物流费用对私也要付到具体账号；没有收款账户的服务商在列表里会标黄</div>
        </div>
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="closeGuard.close(() => (dialogVisible = false))">取 消</el-button>
      <el-button type="primary" :loading="formLoading" @click="submitForm">确 定</el-button>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import { CommonStatusEnum } from '@/utils/constants'
import * as ServiceProviderApi from '@/api/jsc/basedata/service-provider'
import { JscRegionTypeEnum, type JscPayeeAccountVO } from '@/api/jsc/common/enums'
import JscPayeeAccountTable from '@/views/jsc/components/JscPayeeAccountTable.vue'
import { useDirtyClose } from '@/views/jsc/components/useDirtyClose'

/** 服务商 新增 / 编辑弹窗：只录公司，不分类型；收款账户子表 */
defineOptions({ name: 'JscServiceProviderForm' })

const message = useMessage()

const dialogVisible = ref(false)
const dialogTitle = ref('')
const formLoading = ref(false)
const formType = ref('')
const formRef = ref()

type ServiceProviderForm = Omit<ServiceProviderApi.JscServiceProviderVO, 'payeeAccounts'> & {
  payeeAccounts: JscPayeeAccountVO[]
}

const defaultFormData = (): ServiceProviderForm => ({
  id: undefined,
  status: CommonStatusEnum.ENABLE, // 新建默认启用；编辑时带出原状态原样提交（第 14 批 #4）
  name: '',
  contact: '',
  mobile: '',
  servicePort: '',
  regionType: JscRegionTypeEnum.DOMESTIC,
  payeeAccounts: []
})
const formData = ref<ServiceProviderForm>(defaultFormData())
const closeGuard = useDirtyClose(() => formData.value)

const formRules = reactive({
  name: [{ required: true, message: '公司名称不能为空', trigger: 'blur' }],
  regionType: [{ required: true, message: '国内/国外不能为空', trigger: 'change' }]
})

/** 打开弹窗 */
const open = async (type: string, id?: number) => {
  dialogVisible.value = true
  dialogTitle.value = type === 'create' ? '新建服务商' : '编辑服务商'
  formType.value = type
  resetForm()
  if (id) {
    formLoading.value = true
    try {
      const data = await ServiceProviderApi.getServiceProvider(id)
      formData.value = { ...data, payeeAccounts: (data.payeeAccounts || []).map((item) => ({ ...item })) }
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
    const data = formData.value as unknown as ServiceProviderApi.JscServiceProviderVO
    if (formType.value === 'create') {
      await ServiceProviderApi.createServiceProvider(data)
      message.success('新建成功')
    } else {
      await ServiceProviderApi.updateServiceProvider(data)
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
