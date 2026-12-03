<template>
  <!-- 提交选品（表单弹窗 720px）：品名、项目、分类、长宽高必填；两个价、毛利率、回报率、附件可空 -->
  <Dialog v-model="dialogVisible" title="提交选品" width="720px" :before-close="closeGuard.beforeClose">
    <el-form
      ref="formRef"
      v-loading="formLoading"
      :model="formData"
      :rules="formRules"
      label-width="110px"
    >
      <el-row>
        <el-col :span="24">
          <el-form-item label="品名" prop="name">
            <el-input v-model="formData.name" placeholder="请输入品名" maxlength="200" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="项目" prop="projectId">
            <ArchiveSelect archive="project" v-model="formData.projectId" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="分类" prop="categoryId">
            <!-- 树选，只能选叶子；下拉旁的 +新建 归运营主管（持 jsc:category:create） -->
            <ArchiveSelect archive="category" v-model="formData.categoryId" plus-new />
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="单件长（厘米）" prop="length">
            <el-input-number
              v-model="formData.length"
              :min="0.01"
              :precision="2"
              :controls="false"
              placeholder="请输入"
              class="!w-1/1"
            />
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="单件宽（厘米）" prop="width">
            <el-input-number
              v-model="formData.width"
              :min="0.01"
              :precision="2"
              :controls="false"
              placeholder="请输入"
              class="!w-1/1"
            />
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="单件高（厘米）" prop="height">
            <el-input-number
              v-model="formData.height"
              :min="0.01"
              :precision="2"
              :controls="false"
              placeholder="请输入"
              class="!w-1/1"
            />
          </el-form-item>
        </el-col>
        <!-- 外箱尺寸（2026-12-03 v1.1）：非必填，知道就填；采购审批通过带到商品，装柜有外箱按箱算体积 -->
        <el-col :span="24">
          <el-form-item label="外箱尺寸" class="!mb-0">
            <OuterPackFields :model="formData" :span="6" :show-hint="false" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="参考采购价" prop="refPurchasePrice">
            <el-input-number
              v-model="formData.refPurchasePrice"
              :min="0"
              :precision="2"
              :controls="false"
              placeholder="选填"
              class="!w-1/1"
            />
            <div class="w-full text-12px leading-18px text-gray-400">运营自己估的，算利润用</div>
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="预计售价" prop="estSalePrice">
            <el-input-number
              v-model="formData.estSalePrice"
              :min="0"
              :precision="2"
              :controls="false"
              placeholder="选填"
              class="!w-1/1"
            />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="毛利率" prop="grossMargin">
            <el-input-number
              v-model="formData.grossMargin"
              :min="0"
              :precision="2"
              :controls="false"
              placeholder="选填"
              class="!w-1/1"
            />
            <div class="w-full text-12px leading-18px text-gray-400">百分数，如 35 = 35%</div>
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="资金回报率" prop="roi">
            <el-input-number
              v-model="formData.roi"
              :min="0"
              :precision="2"
              :controls="false"
              placeholder="选填"
              class="!w-1/1"
            />
          </el-form-item>
        </el-col>
        <el-col :span="24">
          <el-form-item label="利润核算表" prop="profitFileUrl">
            <UploadFile
              v-model="formData.profitFileUrl"
              :limit="1"
              :file-type="['xls', 'xlsx']"
              :is-show-tip="false"
            />
            <div class="w-full text-12px leading-18px text-gray-400">Excel 附件，选填；系统不解析，只存档</div>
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
import * as SelectionApi from '@/api/jsc/operation/selection'
import OuterPackFields from '@/views/jsc/components/OuterPackFields.vue'
import ArchiveSelect from '@/views/jsc/components/ArchiveSelect.vue'
import { useDirtyClose } from '@/views/jsc/components/useDirtyClose'

/** 提交选品弹窗。保存后状态由后端定：待主管审批 / 待采购审批 / 自审通过直接已通过 */
defineOptions({ name: 'JscSelectionForm' })

const message = useMessage()

const dialogVisible = ref(false)
const formLoading = ref(false)
const formRef = ref()

/** 弹窗里的表单：字段和提交接口的入参一一对应 */
type SelectionForm = {
  projectId?: number
  name: string
  categoryId?: number
  length?: number
  width?: number
  height?: number
  hasOuterPack?: boolean
  boxLength?: number
  boxWidth?: number
  boxHeight?: number
  boxGrossWeight?: number
  refPurchasePrice?: number
  estSalePrice?: number
  grossMargin?: number
  roi?: number
  profitFileUrl: string
}

const defaultFormData = (): SelectionForm => ({
  projectId: undefined,
  name: '',
  categoryId: undefined,
  length: undefined,
  width: undefined,
  height: undefined,
  hasOuterPack: undefined,
  boxLength: undefined,
  boxWidth: undefined,
  boxHeight: undefined,
  boxGrossWeight: undefined,
  refPurchasePrice: undefined,
  estSalePrice: undefined,
  grossMargin: undefined,
  roi: undefined,
  profitFileUrl: ''
})
const formData = ref<SelectionForm>(defaultFormData())
const closeGuard = useDirtyClose(() => formData.value)

const formRules = reactive({
  name: [{ required: true, message: '品名不能为空', trigger: 'blur' }],
  projectId: [{ required: true, message: '项目不能为空', trigger: 'change' }],
  categoryId: [{ required: true, message: '分类不能为空', trigger: 'change' }],
  length: [{ required: true, message: '长不能为空', trigger: 'change' }],
  width: [{ required: true, message: '宽不能为空', trigger: 'change' }],
  height: [{ required: true, message: '单件高不能为空', trigger: 'change' }]
})

/** 打开弹窗 */
const open = () => {
  dialogVisible.value = true
  resetForm()
}
defineExpose({ open })

const emit = defineEmits(['success'])
const submitForm = async () => {
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return
  formLoading.value = true
  try {
    await SelectionApi.submitSelection({
      projectId: formData.value.projectId!,
      name: formData.value.name,
      categoryId: formData.value.categoryId!,
      length: formData.value.length!,
      width: formData.value.width!,
      height: formData.value.height!,
      // 外箱：开关没动过（undefined）不传；填了数就传
      hasOuterPack: formData.value.hasOuterPack ?? undefined,
      boxLength: formData.value.hasOuterPack === false ? undefined : (formData.value.boxLength ?? undefined),
      boxWidth: formData.value.hasOuterPack === false ? undefined : (formData.value.boxWidth ?? undefined),
      boxHeight: formData.value.hasOuterPack === false ? undefined : (formData.value.boxHeight ?? undefined),
      boxGrossWeight: formData.value.hasOuterPack === false ? undefined : (formData.value.boxGrossWeight ?? undefined),
      refPurchasePrice: formData.value.refPurchasePrice ?? undefined,
      estSalePrice: formData.value.estSalePrice ?? undefined,
      grossMargin: formData.value.grossMargin ?? undefined,
      roi: formData.value.roi ?? undefined,
      profitFileUrl: formData.value.profitFileUrl || undefined
    })
    message.success('提交成功')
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
