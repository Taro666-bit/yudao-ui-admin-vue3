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
          <el-form-item label="供应商名称" prop="name">
            <el-input v-model="formData.name" placeholder="请输入供应商名称" maxlength="200" />
          </el-form-item>
        </el-col>
        <el-col :span="6">
          <el-form-item label="联系人" prop="contact">
            <el-input v-model="formData.contact" placeholder="请输入联系人" maxlength="100" />
          </el-form-item>
        </el-col>
        <el-col :span="6">
          <el-form-item label="联系方式" prop="mobile">
            <el-input v-model="formData.mobile" placeholder="请输入联系方式" maxlength="30" />
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="税点(%)" prop="taxPercent">
            <el-input-number
              v-model="formData.taxPercent"
              :min="0"
              :max="100"
              :precision="2"
              controls-position="right"
              class="!w-1/1"
            />
            <div class="w-full text-12px leading-18px text-gray-400">13 = 13%；所有供货商品统一一个</div>
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="账期" prop="paymentDays">
            <el-input-number
              v-model="formData.paymentDays"
              :min="0"
              :precision="0"
              controls-position="right"
              class="!w-1/1"
            />
            <div class="w-full text-12px leading-18px text-gray-400">单位：天</div>
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="能否开发票" prop="invoiceEnabled">
            <el-radio-group v-model="formData.invoiceEnabled">
              <el-radio :value="true">能</el-radio>
              <el-radio :value="false">不能</el-radio>
            </el-radio-group>
          </el-form-item>
        </el-col>
        <el-col :span="24">
          <el-form-item label="所在地区" prop="cityPath">
            <el-cascader
              v-model="formData.cityPath"
              :options="cityTree"
              :props="JSC_AREA_CASCADER_PROPS"
              filterable
              placeholder="请选择省 / 市"
              class="w-1/1"
            />
            <div class="w-full text-12px leading-18px text-gray-400">和退税风险名单比对用</div>
          </el-form-item>
        </el-col>
        <!-- 备注：选填、多行；列表不显示（第 14 批 #8） -->
        <el-col :span="24">
          <el-form-item label="备注" prop="remark">
            <el-input v-model="formData.remark" type="textarea" :rows="2" maxlength="500" placeholder="选填" />
          </el-form-item>
        </el-col>
        <el-col v-if="formType === 'update'" :span="12">
          <el-form-item label="定金余额">
            <el-input :model-value="formatAmount(formData.depositBalance)" disabled>
              <template #append>只读，改要去「定金流水」</template>
            </el-input>
          </el-form-item>
        </el-col>
      </el-row>

      <!-- 开票抬头：不强制至少一个（第 15 批 ⑥-6b）；没有的供应商在列表标黄，出运前必须补 -->
      <el-form-item label="开票抬头" label-width="100px" class="!mb-14px">
        <div class="w-full">
          <SupplierInvoiceTitleTable v-model="formData.invoiceTitles" prop-prefix="invoiceTitles" />
          <div class="mt-4px w-full text-12px leading-18px text-gray-400">
            建议至少填一个；没有的供应商在列表标黄，出运前必须补
          </div>
        </div>
      </el-form-item>
      <el-form-item label="收款抬头账号" label-width="100px" class="!mb-0">
        <div class="w-full">
          <JscPayeeAccountTable v-model="formData.payeeAccounts" prop-prefix="payeeAccounts" />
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
import * as SupplierApi from '@/api/jsc/basedata/supplier'
import SupplierInvoiceTitleTable from './SupplierInvoiceTitleTable.vue'
import JscPayeeAccountTable from '@/views/jsc/components/JscPayeeAccountTable.vue'
import { useDirtyClose } from '@/views/jsc/components/useDirtyClose'
import { formatAmount } from '@/views/jsc/components/format'
import type { JscPayeeAccountVO } from '@/api/jsc/common/enums'
import { JSC_AREA_CASCADER_PROPS, getCityTree, type JscAreaNode } from '@/views/jsc/components/area'

/** 供应商 新增 / 编辑弹窗：基本信息 + 开票抬头子表 + 收款账户子表 */
defineOptions({ name: 'JscSupplierForm' })

const message = useMessage()

const dialogVisible = ref(false)
const dialogTitle = ref('')
const formLoading = ref(false)
const formType = ref('')
const formRef = ref()
const cityTree = ref<JscAreaNode[]>([])

/** 弹窗里的表单：比后端 VO 多一个 cityPath（省 / 市级联的值），提交时拆成 provinceId、cityId */
type SupplierForm = Omit<
  SupplierApi.JscSupplierVO,
  'invoiceTitles' | 'payeeAccounts'
> & {
  cityPath?: number[]
  invoiceTitles: SupplierApi.JscSupplierInvoiceTitleVO[]
  payeeAccounts: JscPayeeAccountVO[]
}

const defaultFormData = (): SupplierForm => ({
  id: undefined,
  status: CommonStatusEnum.ENABLE, // 新建默认启用；编辑时带出原状态原样提交（第 14 批 #4）
  name: '',
  contact: '',
  mobile: '',
  taxPercent: undefined,
  paymentDays: undefined,
  invoiceEnabled: true,
  provinceId: undefined,
  cityId: undefined,
  cityPath: undefined,
  remark: '',
  depositBalance: undefined,
  invoiceTitles: [],
  payeeAccounts: []
})
const formData = ref<SupplierForm>(defaultFormData())
const closeGuard = useDirtyClose(() => formData.value)

const formRules = reactive({
  name: [{ required: true, message: '供应商名称不能为空', trigger: 'blur' }],
  taxPercent: [{ required: true, message: '税点不能为空', trigger: 'change' }],
  paymentDays: [{ required: true, message: '账期不能为空', trigger: 'change' }],
  invoiceEnabled: [{ required: true, message: '能否开发票不能为空', trigger: 'change' }],
  cityPath: [
    {
      validator: (_rule: any, value: number[] | undefined, callback: (error?: Error) => void) =>
        value && value.length === 2 ? callback() : callback(new Error('所在地区要选到市')),
      trigger: 'change'
    }
  ]
})

/** 打开弹窗 */
const open = async (type: string, id?: number) => {
  dialogVisible.value = true
  dialogTitle.value = type === 'create' ? '新建供应商' : '编辑供应商'
  formType.value = type
  resetForm()
  cityTree.value = await getCityTree()
  if (id) {
    formLoading.value = true
    try {
      const data = await SupplierApi.getSupplier(id)
      formData.value = {
        ...data,
        cityPath: data.provinceId && data.cityId ? [data.provinceId, data.cityId] : undefined,
        invoiceTitles: (data.invoiceTitles || []).map((item) => ({ ...item })),
        payeeAccounts: (data.payeeAccounts || []).map((item) => ({ ...item }))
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
    const { cityPath, ...rest } = formData.value
    const data = {
      ...rest,
      provinceId: cityPath?.[0],
      cityId: cityPath?.[1]
    } as unknown as SupplierApi.JscSupplierVO
    if (formType.value === 'create') {
      await SupplierApi.createSupplier(data)
      message.success('新建成功')
    } else {
      await SupplierApi.updateSupplier(data)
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
