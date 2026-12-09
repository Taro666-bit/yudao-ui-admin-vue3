<template>
  <!-- 转为商品弹窗（v1.27）：= 商品新建页（预填版）。和 ProductForm 字段、子组件完全一致，
       选品记录上有的字段自动带出；采购 / 采购主管在同一个弹窗里填剩下的；确定即建商品记录、发 SKU -->
  <Dialog
    v-model="dialogVisible"
    :title="dialogTitle"
    width="960px"
    :before-close="closeGuard.beforeClose"
  >
    <el-form
      ref="formRef"
      v-loading="formLoading"
      :model="formData"
      :rules="formRules"
      label-position="top"
    >
      <!-- 一、基础信息：选品有的带出，可改 -->
      <div class="mb-10px font-bold">基础信息</div>
      <el-row :gutter="16">
        <el-col :span="6">
          <el-form-item label="SKU 编码">
            <el-input model-value="保存后系统自动生成" disabled />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="品名" prop="name">
            <el-input v-model="formData.name" maxlength="200" placeholder="请输入品名" />
          </el-form-item>
        </el-col>
        <el-col :span="6">
          <el-form-item label="分类" prop="categoryId">
            <ArchiveSelect archive="category" v-model="formData.categoryId" plus-new />
          </el-form-item>
        </el-col>
        <el-col :span="6">
          <el-form-item label="单件长（厘米）" prop="length">
            <el-input-number v-model="formData.length" :min="0" :precision="2" :controls="false" class="!w-1/1" />
          </el-form-item>
        </el-col>
        <el-col :span="6">
          <el-form-item label="单件宽（厘米）" prop="width">
            <el-input-number v-model="formData.width" :min="0" :precision="2" :controls="false" class="!w-1/1" />
          </el-form-item>
        </el-col>
        <el-col :span="6">
          <el-form-item label="单件高（厘米）" prop="height">
            <el-input-number v-model="formData.height" :min="0" :precision="2" :controls="false" class="!w-1/1" />
          </el-form-item>
        </el-col>
        <el-col :span="6">
          <el-form-item label="单件体积(m³)">
            <el-input :model-value="unitVolumeText" disabled />
          </el-form-item>
        </el-col>
        <el-col :span="6">
          <el-form-item label="净重（千克）">
            <el-input-number v-model="formData.netWeight" :min="0" :precision="4" :controls="false" class="!w-1/1" />
          </el-form-item>
        </el-col>
        <el-col :span="6">
          <el-form-item label="毛重（千克）">
            <el-input-number v-model="formData.grossWeight" :min="0" :precision="4" :controls="false" class="!w-1/1" />
          </el-form-item>
        </el-col>
        <el-col :span="6">
          <el-form-item label="每箱装数">
            <el-input-number v-model="formData.packQty" :min="1" :precision="0" controls-position="right" class="!w-1/1" />
          </el-form-item>
        </el-col>
      </el-row>

      <!-- 外箱尺寸：选品有的带出 -->
      <div class="form-section">
        <div class="mb-10px font-bold">外箱尺寸</div>
        <OuterPackFields :model="formData" :span="6" />
      </div>

      <!-- 供货供应商子表（v1.27：和商品页一致，可多行、标一家默认；参考价从选品的参考采购到仓价带出） -->
      <div class="form-section">
        <div class="mb-10px font-bold">供货供应商</div>
        <ProductSupplierSubTable v-model="formData.suppliers" prop-prefix="suppliers" />
      </div>

      <!-- 报关字段 -->
      <div class="form-section">
        <div class="mb-10px font-bold">报关字段</div>
        <el-row :gutter="16">
          <el-col :span="6">
            <el-form-item label="HS 编码" prop="hsCode">
              <JscHsCodeSelect v-model="formData.hsCode" @change="onHsChange" />
              <div v-if="isNewHs" class="w-full text-12px text-gray-500">
                档案里没有这个编码，请联系管理员在【基础数据 → HS 编码】导入
              </div>
            </el-form-item>
          </el-col>
          <el-col :span="18">
            <el-form-item label="申报要素">
              <el-input
                v-model="formData.declElements"
                type="textarea"
                :rows="3"
                maxlength="1000"
                placeholder="选 HS 编码后带出，可改"
              />
            </el-form-item>
          </el-col>
          <el-col :span="6">
            <el-form-item label="法定计量单位">
              <el-input v-model="formData.legalUnit" maxlength="32" placeholder="选 HS 编码后带出，可改" />
            </el-form-item>
          </el-col>
          <el-col :span="6">
            <el-form-item label="监管条件">
              <el-input :model-value="supervisionConditions" disabled placeholder="带出 HS 编码档案" />
            </el-form-item>
          </el-col>
          <el-col :span="6">
            <el-form-item label="检验检疫类别">
              <el-input :model-value="inspectionCategories" disabled placeholder="带出 HS 编码档案" />
            </el-form-item>
          </el-col>
          <el-col :span="6">
            <el-form-item label="是否商检" prop="needInspection">
              <div class="w-full">
                <el-radio-group
                  :model-value="formData.needInspection ?? undefined"
                  @update:model-value="setNeedInspection"
                >
                  <el-radio :value="true">是</el-radio>
                  <el-radio :value="false">否</el-radio>
                </el-radio-group>
                <JscStatusTag v-if="formData.needInspection == null" domain="needInspection" :value="null" />
              </div>
            </el-form-item>
          </el-col>
          <el-col :span="6">
            <el-form-item label="英文品名">
              <el-input v-model="formData.englishName" maxlength="200" placeholder="报关单、发票用" />
            </el-form-item>
          </el-col>
        </el-row>
      </div>

      <!-- 认证要求子表 -->
      <div class="form-section">
        <div class="mb-10px font-bold">认证要求（暂时不用）</div>
        <ProductCertSubTable v-model="formData.certs" prop-prefix="certs" />
      </div>
    </el-form>
    <template #footer>
      <el-button @click="closeGuard.close(() => (dialogVisible = false))">取 消</el-button>
      <el-button type="primary" :loading="formLoading" @click="submitForm">确 定</el-button>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import * as SelectionApi from '@/api/jsc/operation/selection'
import type { JscSelectionVO } from '@/api/jsc/operation/selection'
import type {
  JscProductVO,
  JscProductSupplierVO,
  JscProductCertVO
} from '@/api/jsc/basedata/product'
import type { JscHsCodeVO } from '@/api/jsc/basedata/hs-code'
import { erpNumberFormatter } from '@/utils/index'
import ArchiveSelect from '@/views/jsc/components/ArchiveSelect.vue'
import JscHsCodeSelect from '@/views/jsc/components/JscHsCodeSelect.vue'
import JscStatusTag from '@/views/jsc/components/JscStatusTag.vue'
import OuterPackFields from '@/views/jsc/components/OuterPackFields.vue'
import { useDirtyClose } from '@/views/jsc/components/useDirtyClose'
import ProductCertSubTable from '@/views/jsc/operation/product/ProductCertSubTable.vue'
import ProductSupplierSubTable from '@/views/jsc/operation/product/ProductSupplierSubTable.vue'
import { checkPermi } from '@/utils/permission'

/**
 * 转为商品弹窗（v1.27，Taro 定"与新建 / 编辑商品页一致"）：= 商品新建页（预填选品数据）。
 * 选品记录上有的字段带出：品名、分类、单件长宽高、外箱 5 项、参考采购到仓价 → 默认供应商行的参考价。
 * 确定 → 调 convert：采购转的建「预录」商品、进待确认；采购主管（持 confirm）转的直接建启用商品。
 */
defineOptions({ name: 'JscSelectionConvertDialog' })

const message = useMessage()

const dialogVisible = ref(false)
const formLoading = ref(false)
const formRef = ref()
const selection = ref<JscSelectionVO>()
const dialogTitle = computed(() => `转为商品：${selection.value?.name || ''}`)

/** 表单里的可选字段统一成 `T | undefined`（VO 里带 `| null` 的是后端返回口径，表单输入不用 null）；保留可选性 */
type NullishToUndefined<T> = { [K in keyof T]?: Exclude<T[K], null> }
type Form = NullishToUndefined<Omit<JscProductVO, 'certs' | 'suppliers'>> & {
  certs: JscProductCertVO[]
  suppliers: JscProductSupplierVO[]
}
const defaultFormData = (): Form => ({
  id: undefined,
  sku: '',
  name: '',
  categoryId: undefined,
  length: undefined,
  width: undefined,
  height: undefined,
  unitVolume: undefined,
  netWeight: undefined,
  grossWeight: undefined,
  packQty: 1,
  hasOuterPack: undefined,
  boxLength: undefined,
  boxWidth: undefined,
  boxHeight: undefined,
  boxGrossWeight: undefined,
  supplierId: undefined,
  hsCode: undefined,
  declElements: '',
  legalUnit: '',
  supervisionConditions: '',
  inspectionCategories: '',
  needInspection: undefined,
  englishName: '',
  certs: [],
  suppliers: []
})
const formData = ref<Form>(defaultFormData())
const closeGuard = useDirtyClose(() => formData.value)

const formRules = reactive({
  name: [{ required: true, message: '品名不能为空', trigger: 'blur' }],
  categoryId: [{ required: true, message: '分类不能为空', trigger: 'change' }],
  length: [{ required: true, message: '单件长不能为空', trigger: 'change' }],
  width: [{ required: true, message: '单件宽不能为空', trigger: 'change' }],
  height: [{ required: true, message: '单件高不能为空', trigger: 'change' }],
  hsCode: [{ required: true, message: 'HS 编码不能为空', trigger: 'change' }],
  needInspection: [
    {
      validator: (_rule: any, value: boolean | undefined, callback: (error?: Error) => void) =>
        value == null ? callback(new Error('是否商检不能为空')) : callback(),
      trigger: 'change'
    }
  ]
})

const unitVolumeText = computed(() => {
  const { length: l, width: w, height: h, unitVolume } = formData.value
  if (l != null && w != null && h != null) {
    return erpNumberFormatter((l * w * h) / 1000000, 6)
  }
  return erpNumberFormatter(unitVolume, 6)
})

// ======================== HS 编码下拉 ========================
/** 选了档案里的编码：带出申报要素、法定单位（可改）、监管条件、检验检疫类别（只显示）、是否商检建议值 */
const supervisionConditions = ref('')
const inspectionCategories = ref('')
const isNewHs = ref(false)

const onHsChange = (code: string | undefined, record: JscHsCodeVO | undefined) => {
  isNewHs.value = !!code && !record
  if (!record) {
    supervisionConditions.value = ''
    inspectionCategories.value = ''
    formData.value.needInspection = undefined
    return
  }
  formData.value.declElements = record.declElements || ''
  formData.value.legalUnit = record.legalUnit || ''
  supervisionConditions.value = record.supervisionConditions || ''
  inspectionCategories.value = record.inspectionCategories || ''
  formData.value.needInspection = record.suggestNeedInspection ?? undefined
}

const setNeedInspection = (value: string | number | boolean | undefined) => {
  formData.value.needInspection = value as boolean | undefined
}

/** 打开弹窗：选品记录上有的字段全部带出 */
const open = (selectionRow: JscSelectionVO) => {
  selection.value = selectionRow
  dialogVisible.value = true
  formData.value = {
    ...defaultFormData(),
    name: selectionRow.name || '',
    categoryId: selectionRow.categoryId,
    length: selectionRow.length ?? undefined,
    width: selectionRow.width ?? undefined,
    height: selectionRow.height ?? undefined,
    hasOuterPack: selectionRow.hasOuterPack ?? undefined,
    boxLength: selectionRow.boxLength ?? undefined,
    boxWidth: selectionRow.boxWidth ?? undefined,
    boxHeight: selectionRow.boxHeight ?? undefined,
    boxGrossWeight: selectionRow.boxGrossWeight ?? undefined,
    // 参考采购到仓价 → 默认供应商行的参考不含税单价（同为不含税口径）
    suppliers: selectionRow.refPurchasePrice
      ? [
          {
            supplierId: undefined as unknown as number,
            refPrice: selectionRow.refPurchasePrice,
            taxPercent: undefined,
            paymentDays: undefined,
            isDefault: true
          } as JscProductSupplierVO
        ]
      : []
  }
  supervisionConditions.value = ''
  inspectionCategories.value = ''
  isNewHs.value = false
  formRef.value?.clearValidate()
  closeGuard.reset()
}
defineExpose({ open })

const emit = defineEmits(['success'])
const submitForm = async () => {
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return
  // v1.15 / v1.27：供货供应商至少一行、且要有默认行（每行参考价 > 0 由子表 rules 校验）
  if (!formData.value.suppliers.length) {
    message.warning('请至少添加一行供货供应商')
    return
  }
  if (!formData.value.suppliers.some((item) => item.isDefault)) {
    message.warning('请在供货供应商里指定一家默认供应商')
    return
  }
  formLoading.value = true
  try {
    const f = formData.value
    await SelectionApi.convertSelection({
      id: selection.value!.id!,
      name: f.name,
      categoryId: f.categoryId!,
      length: f.length!,
      width: f.width!,
      height: f.height!,
      netWeight: f.netWeight,
      grossWeight: f.grossWeight,
      packQty: f.packQty ?? 1,
      hasOuterPack: f.hasOuterPack,
      boxLength: f.hasOuterPack === false ? undefined : f.boxLength,
      boxWidth: f.hasOuterPack === false ? undefined : f.boxWidth,
      boxHeight: f.hasOuterPack === false ? undefined : f.boxHeight,
      boxGrossWeight: f.hasOuterPack === false ? undefined : f.boxGrossWeight,
      hsCode: f.hsCode!,
      declElements: f.declElements,
      legalUnit: f.legalUnit,
      needInspection: f.needInspection!,
      englishName: f.englishName,
      suppliers: f.suppliers,
      certs: f.certs
    })
    // 采购主管（持 confirm 权限）转的直接建启用商品；采购转的建预录、等主管确认
    const direct = checkPermi(['jsc:selection:confirm'])
    message.success(direct ? '已转为正式商品' : '已保存，待采购主管确认')
    dialogVisible.value = false
    emit('success')
  } finally {
    formLoading.value = false
  }
}
</script>

<style lang="scss" scoped>
.form-section {
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid var(--el-border-color-lighter);
}
</style>
