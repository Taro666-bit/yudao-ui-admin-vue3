<template>
  <Dialog v-model="dialogVisible" :title="dialogTitle" width="720px" :before-close="closeGuard.beforeClose">
    <el-form
      ref="formRef"
      v-loading="formLoading"
      :model="formData"
      :rules="formRules"
      label-width="130px"
    >
      <el-row>
        <el-col :span="24">
          <el-form-item label="中文公司名" prop="nameCn">
            <el-input v-model="formData.nameCn" placeholder="请输入中文公司名" maxlength="200" />
          </el-form-item>
        </el-col>
        <el-col :span="24">
          <el-form-item label="英文公司名" prop="nameEn">
            <el-input v-model="formData.nameEn" placeholder="请输入英文公司名（报关、截单都用英文）" maxlength="300" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="境内 / 境外" prop="regionType">
            <el-radio-group v-model="formData.regionType">
              <el-radio :value="JscRegionTypeEnum.DOMESTIC">境内</el-radio>
              <el-radio :value="JscRegionTypeEnum.OVERSEAS">境外</el-radio>
            </el-radio-group>
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="电话" prop="phone">
            <el-input v-model="formData.phone" placeholder="请输入电话" maxlength="32" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="开户行" prop="bankName">
            <el-input v-model="formData.bankName" placeholder="请输入开户行" maxlength="100" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="银行账号" prop="accountNo">
            <el-input v-model="formData.accountNo" placeholder="请输入银行账号" maxlength="64" />
          </el-form-item>
        </el-col>
        <el-col :span="24">
          <el-form-item label="地址" prop="address">
            <el-input v-model="formData.address" placeholder="请输入地址" maxlength="500" />
          </el-form-item>
        </el-col>
        <el-col :span="24">
          <el-form-item label="地址（英文）" prop="addressEn">
            <el-input v-model="formData.addressEn" placeholder="请输入地址（英文）" maxlength="500" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="统一社会信用代码" prop="creditCode">
            <el-input v-model="formData.creditCode" placeholder="请输入统一社会信用代码" maxlength="32" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="海关注册编码" prop="customsCode">
            <el-input v-model="formData.customsCode" placeholder="请输入海关注册编码" maxlength="32" />
          </el-form-item>
        </el-col>
      </el-row>
      <div class="text-12px text-gray-400">
        标“境外”的那条（如香港公司）= 船讯“报关境外收货人”的默认值；缺英文名或信用代码的抬头报关时会用到，列表里会标黄。
      </div>
    </el-form>
    <template #footer>
      <el-button @click="closeGuard.close(() => (dialogVisible = false))">取 消</el-button>
      <el-button type="primary" :loading="formLoading" @click="submitForm">确 定</el-button>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import * as OurHeaderApi from '@/api/jsc/basedata/our-header'
import { JscRegionTypeEnum } from '@/api/jsc/common/enums'
import { useDirtyClose } from '@/views/jsc/components/useDirtyClose'

/** 我方抬头 新增 / 编辑弹窗 */
defineOptions({ name: 'JscOurHeaderForm' })

const message = useMessage()

const dialogVisible = ref(false)
const dialogTitle = ref('')
const formLoading = ref(false)
const formType = ref('')
const formRef = ref()

const defaultFormData = (): OurHeaderApi.JscOurHeaderVO => ({
  id: undefined,
  nameCn: '',
  nameEn: '',
  regionType: JscRegionTypeEnum.DOMESTIC,
  address: '',
  addressEn: '',
  creditCode: '',
  customsCode: '',
  phone: '',
  bankName: '',
  accountNo: ''
})
const formData = ref<OurHeaderApi.JscOurHeaderVO>(defaultFormData())
const closeGuard = useDirtyClose(() => formData.value)

const formRules = reactive({
  nameCn: [{ required: true, message: '中文公司名不能为空', trigger: 'blur' }],
  nameEn: [{ required: true, message: '英文公司名不能为空', trigger: 'blur' }],
  regionType: [{ required: true, message: '境内 / 境外不能为空', trigger: 'change' }]
})

/** 打开弹窗 */
const open = async (type: string, id?: number) => {
  dialogVisible.value = true
  dialogTitle.value = type === 'create' ? '新建我方抬头' : '编辑我方抬头'
  formType.value = type
  resetForm()
  if (id) {
    formLoading.value = true
    try {
      formData.value = { ...(await OurHeaderApi.getOurHeader(id)) }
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
    const data = formData.value as unknown as OurHeaderApi.JscOurHeaderVO
    if (formType.value === 'create') {
      await OurHeaderApi.createOurHeader(data)
      message.success('新建成功')
    } else {
      await OurHeaderApi.updateOurHeader(data)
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
