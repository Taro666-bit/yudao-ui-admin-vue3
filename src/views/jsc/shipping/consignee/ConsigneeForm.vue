<template>
  <Dialog v-model="dialogVisible" :title="dialogTitle" width="960px" :before-close="closeGuard.beforeClose">
    <el-form
      ref="formRef"
      v-loading="formLoading"
      :model="formData"
      :rules="formRules"
      label-width="120px"
    >
      <el-row>
        <el-col :span="24">
          <el-form-item label="公司名（英文）" prop="nameEn">
            <el-input v-model="formData.nameEn" placeholder="请输入公司名（英文），不记中文名" maxlength="300" />
          </el-form-item>
        </el-col>
        <el-col :span="24">
          <el-form-item label="用在哪些国家" prop="countryCodes">
            <el-select v-model="formData.countryCodes" multiple filterable placeholder="请选择国家/地区" class="w-1/1">
              <el-option
                v-for="dict in getStrDictOptions(DICT_TYPE.JSC_COUNTRY)"
                :key="dict.value"
                :label="dict.label"
                :value="dict.value"
              />
            </el-select>
            <div class="w-full text-12px leading-18px text-gray-400">船讯选收货人时按目的国过滤</div>
          </el-form-item>
        </el-col>
        <el-col :span="24">
          <el-form-item label="地址" prop="address">
            <el-input v-model="formData.address" placeholder="请输入地址" maxlength="500" />
          </el-form-item>
        </el-col>
        <el-col :span="6">
          <el-form-item label="电话" prop="phone">
            <el-input v-model="formData.phone" placeholder="请输入电话" maxlength="64" />
          </el-form-item>
        </el-col>
        <el-col :span="6">
          <el-form-item label="邮箱" prop="email">
            <el-input v-model="formData.email" placeholder="请输入邮箱" maxlength="100" />
          </el-form-item>
        </el-col>
        <el-col :span="6">
          <el-form-item label="联系人" prop="contact">
            <el-input v-model="formData.contact" placeholder="请输入联系人" maxlength="100" />
          </el-form-item>
        </el-col>
      </el-row>

      <!-- 税号子表：按国家一套（04 表 11）。目的国不同要求不同；提单收货人要带税号 -->
      <el-form-item label="税号" label-width="120px" class="!mb-0">
        <div class="w-full">
          <div class="mb-8px flex items-center justify-between">
            <span class="text-13px">按国家一套</span>
            <el-button type="primary" plain size="small" @click="addTax">
              <Icon icon="ep:plus" class="mr-5px" />新增
            </el-button>
          </div>
          <el-table :data="formData.taxes" border size="small">
            <el-table-column label="国家/地区" min-width="180">
              <template #default="{ $index }">
                <el-form-item :prop="`taxes.${$index}.countryCode`" :rules="taxRules.countryCode" label-width="0" class="!mb-0">
                  <el-select v-model="formData.taxes[$index].countryCode" filterable placeholder="请选择国家/地区">
                    <el-option
                      v-for="dict in getStrDictOptions(DICT_TYPE.JSC_COUNTRY)"
                      :key="dict.value"
                      :label="dict.label"
                      :value="dict.value"
                    />
                  </el-select>
                </el-form-item>
              </template>
            </el-table-column>
            <el-table-column label="CR 号" min-width="160">
              <template #default="{ $index }">
                <el-form-item label-width="0" class="!mb-0">
                  <el-input v-model="formData.taxes[$index].crNo" placeholder="请输入 CR 号" maxlength="64" />
                </el-form-item>
              </template>
            </el-table-column>
            <el-table-column label="VAT 号" min-width="160">
              <template #default="{ $index }">
                <el-form-item label-width="0" class="!mb-0">
                  <el-input v-model="formData.taxes[$index].vatNo" placeholder="请输入 VAT 号" maxlength="64" />
                </el-form-item>
              </template>
            </el-table-column>
            <el-table-column label="进口号" min-width="160">
              <template #default="{ $index }">
                <el-form-item label-width="0" class="!mb-0">
                  <el-input v-model="formData.taxes[$index].importNo" placeholder="请输入进口号" maxlength="64" />
                </el-form-item>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="70" align="center">
              <template #default="{ $index }">
                <el-button link type="danger" @click="formData.taxes.splice($index, 1)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
          <div class="mt-6px text-12px text-gray-400">税号子表为空的收货人在列表里会标黄（提单收货人要带税号）</div>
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
import { DICT_TYPE, getStrDictOptions } from '@/utils/dict'
import { CommonStatusEnum } from '@/utils/constants'
import * as ConsigneeApi from '@/api/jsc/basedata/consignee'
import { useDirtyClose } from '@/views/jsc/components/useDirtyClose'

/** 收货人抬头 新增 / 编辑弹窗：公司名（英文）+ 税号子表（按国家一套） */
defineOptions({ name: 'JscConsigneeForm' })

const message = useMessage()

const dialogVisible = ref(false)
const dialogTitle = ref('')
const formLoading = ref(false)
const formType = ref('')
const formRef = ref()

/** 弹窗里的表单：两个数组在弹窗里始终存在（打开即 []），模板里直接用，不再判空 */
type ConsigneeForm = Omit<ConsigneeApi.JscConsigneeVO, 'countryCodes' | 'taxes'> & {
  countryCodes: string[]
  taxes: ConsigneeApi.JscConsigneeTaxVO[]
}

const defaultFormData = (): ConsigneeForm => ({
  id: undefined,
  status: CommonStatusEnum.ENABLE, // 新建默认启用；编辑时带出原状态原样提交（第 14 批 #4）
  nameEn: '',
  address: '',
  phone: '',
  email: '',
  contact: '',
  countryCodes: [],
  taxes: []
})
const formData = ref<ConsigneeForm>(defaultFormData())
const closeGuard = useDirtyClose(() => formData.value)

const formRules = reactive({
  nameEn: [{ required: true, message: '公司名（英文）不能为空', trigger: 'blur' }],
  countryCodes: [{ required: true, type: 'array', min: 1, message: '用在哪些国家不能为空', trigger: 'change' }],
  email: [{ type: 'email', message: '请输入正确的邮箱地址', trigger: ['blur', 'change'] }]
})
const taxRules = {
  countryCode: [{ required: true, message: '国家/地区不能为空', trigger: 'change' }]
}

const addTax = () => {
  formData.value.taxes.push({ countryCode: '', crNo: '', vatNo: '', importNo: '' })
}

/** 打开弹窗 */
const open = async (type: string, id?: number) => {
  dialogVisible.value = true
  dialogTitle.value = type === 'create' ? '新建收货人抬头' : '编辑收货人抬头'
  formType.value = type
  resetForm()
  if (id) {
    formLoading.value = true
    try {
      const data = await ConsigneeApi.getConsignee(id)
      formData.value = {
        ...data,
        countryCodes: data.countryCodes || [],
        taxes: (data.taxes || []).map((item) => ({ ...item }))
      }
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
    const data = formData.value as unknown as ConsigneeApi.JscConsigneeVO
    if (formType.value === 'create') {
      await ConsigneeApi.createConsignee(data)
      message.success('新建成功')
    } else {
      await ConsigneeApi.updateConsignee(data)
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
