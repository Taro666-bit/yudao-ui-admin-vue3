<template>
  <Dialog v-model="dialogVisible" :title="dialogTitle" width="960px" :before-close="closeGuard.beforeClose">
    <el-form
      ref="formRef"
      v-loading="formLoading"
      :model="formData"
      :rules="formRules"
      label-position="top"
    >
      <!-- 一、基础信息：运营改全部；采购、物流只读 -->
      <div class="mb-10px font-bold">
        基础信息
        <span v-if="!canEditBaseNow" class="ml-8px text-12px font-normal text-gray-400">（你只能改下面的报关字段）</span>
      </div>
      <el-row :gutter="16">
        <el-col :span="6">
          <el-form-item label="SKU 编码">
            <el-input :model-value="isCreate ? '保存后系统自动生成' : formData.sku" disabled />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="品名" prop="name">
            <el-input v-model="formData.name" :disabled="!canEditBaseNow" maxlength="200" placeholder="请输入品名" />
          </el-form-item>
        </el-col>
        <el-col :span="6">
          <el-form-item label="分类" prop="categoryId">
            <!-- 只改报关字段的人（采购、采购助理、物流）没有分类查询权限：直接显示分类名，不下拉 -->
            <ArchiveSelect v-if="canEditBaseNow" archive="category" v-model="formData.categoryId" plus-new />
            <el-input v-else :model-value="formData.categoryName" disabled />
          </el-form-item>
        </el-col>
        <el-col :span="6">
          <el-form-item label="单件长（厘米）" prop="length">
            <el-input-number v-model="formData.length" :disabled="!canEditBaseNow" :min="0" :precision="2" :controls="false" class="!w-1/1" />
          </el-form-item>
        </el-col>
        <el-col :span="6">
          <el-form-item label="单件宽（厘米）" prop="width">
            <el-input-number v-model="formData.width" :disabled="!canEditBaseNow" :min="0" :precision="2" :controls="false" class="!w-1/1" />
          </el-form-item>
        </el-col>
        <el-col :span="6">
          <el-form-item label="单件高（厘米）" prop="height">
            <el-input-number v-model="formData.height" :disabled="!canEditBaseNow" :min="0" :precision="2" :controls="false" class="!w-1/1" />
          </el-form-item>
        </el-col>
        <el-col :span="6">
          <el-form-item label="单件体积(m³)">
            <el-input :model-value="unitVolumeText" disabled />
          </el-form-item>
        </el-col>
        <el-col :span="6">
          <el-form-item label="净重（千克）" prop="netWeight">
            <el-input-number v-model="formData.netWeight" :disabled="!canEditBaseNow" :min="0" :precision="4" :controls="false" class="!w-1/1" />
          </el-form-item>
        </el-col>
        <el-col :span="6">
          <el-form-item label="毛重（千克）" prop="grossWeight">
            <el-input-number v-model="formData.grossWeight" :disabled="!canEditBaseNow" :min="0" :precision="4" :controls="false" class="!w-1/1" />
          </el-form-item>
        </el-col>
        <el-col :span="6">
          <el-form-item label="每箱装数" prop="packQty">
            <el-input-number v-model="formData.packQty" :disabled="!canEditBaseNow" :min="1" :precision="0" controls-position="right" class="!w-1/1" />
          </el-form-item>
        </el-col>
        <el-col :span="6">
          <!-- v1.37：商品主图，选填；选品转商品时由后端从选品记录带过来，这里可换可删 -->
          <el-form-item label="商品主图（选填）">
            <UploadFile
              v-if="canEditBaseNow"
              :model-value="formData.imageUrl ?? ''"
              :limit="1"
              :file-type="['jpg', 'jpeg', 'png', 'webp', 'gif']"
              :file-size="5"
              :is-show-tip="false"
              directory="jsc/product"
              @update:model-value="(val) => (formData.imageUrl = val as string)"
            />
            <el-image
              v-else-if="formData.imageUrl"
              :src="formData.imageUrl"
              :preview-src-list="[formData.imageUrl]"
              fit="contain"
              class="h-80px w-80px"
            />
          </el-form-item>
        </el-col>
      </el-row>

      <!-- 外箱尺寸（2026-12-03 v1.1）：有无外包装 + 外箱长宽高毛重，非必填；装柜有外箱按箱算、没有按单件估 -->
      <div class="form-section">
        <div class="mb-10px font-bold">外箱尺寸</div>
        <OuterPackFields :model="formData" :span="6" :disabled="!canEditBaseNow" />
      </div>

      <!-- 二、供货供应商子表（2026-12-03 v1.1，04 表 15a）：一个 SKU 多家供应商，标一家默认；只有能改基础字段的人能改 -->
      <div v-if="canEditBaseNow" class="form-section">
        <div class="mb-10px font-bold">供货供应商</div>
        <ProductSupplierSubTable v-model="formData.suppliers" prop-prefix="suppliers" />
      </div>
      <!-- 只能改报关字段的人：子表只读展示 -->
      <div v-else class="form-section">
        <div class="mb-10px font-bold">供货供应商</div>
        <ProductSupplierSubTable v-model="formData.suppliers" prop-prefix="_readonlySuppliers" disabled />
      </div>

      <!-- 二、报关字段：运营、采购、物流都能改 -->
      <div class="form-section">
        <div class="mb-10px font-bold">报关字段</div>
        <el-row :gutter="16">
          <el-col :span="6">
            <el-form-item label="HS 编码" prop="hsCode">
              <el-select
                v-model="formData.hsCode"
                class="w-1/1"
                filterable
                remote
                clearable
                allow-create
                default-first-option
                :remote-method="searchHs"
                :loading="hsLoading"
                :disabled="!canEditCustoms"
                placeholder="输入编码或品名搜索"
                @change="onHsChange"
              >
                <el-option
                  v-for="item in hsOptions"
                  :key="item.code"
                  :label="`${item.code} ${item.name}`"
                  :value="item.code"
                />
              </el-select>
              <!-- 手填的新编码：v1.13 起商品弹窗不再提供“加入 HS 档案”入口，提示去导入 -->
              <div v-if="isNewHs" class="w-full text-12px text-gray-500">
                档案里没有这个编码，请联系管理员在【基础数据 → HS 编码】导入
              </div>
            </el-form-item>
          </el-col>
          <el-col :span="18">
            <el-form-item label="申报要素" prop="declElements">
              <el-input
                v-model="formData.declElements"
                type="textarea"
                :rows="3"
                :disabled="!canEditCustoms"
                maxlength="1000"
                placeholder="选 HS 编码后带出，可改"
              />
            </el-form-item>
          </el-col>
          <el-col :span="6">
            <el-form-item label="法定计量单位" prop="legalUnit">
              <el-input v-model="formData.legalUnit" :disabled="!canEditCustoms" maxlength="32" placeholder="选 HS 编码后带出，可改" />
            </el-form-item>
          </el-col>
          <el-col :span="6">
            <el-form-item label="监管条件">
              <el-input :model-value="formData.supervisionConditions" disabled placeholder="带出 HS 编码档案" />
            </el-form-item>
          </el-col>
          <el-col :span="6">
            <el-form-item label="检验检疫类别">
              <el-input :model-value="formData.inspectionCategories" disabled placeholder="带出 HS 编码档案" />
            </el-form-item>
          </el-col>
          <el-col :span="6">
            <el-form-item label="是否商检" prop="needInspection">
              <template #label>
                是否商检
                <el-tooltip content="选 HS 编码后按监管条件带出，可改" placement="top">
                  <el-icon class="ml-4px align-middle text-gray-400"><QuestionFilled /></el-icon>
                </el-tooltip>
              </template>
              <div class="w-full">
                <el-radio-group
                  :model-value="formData.needInspection ?? undefined"
                  :disabled="!canEditCustoms"
                  @update:model-value="setNeedInspection"
                >
                  <el-radio :value="true">是</el-radio>
                  <el-radio :value="false">否</el-radio>
                </el-radio-group>
                <!-- HS 编码为空时显示“待确认”（黄），不默认成“否” -->
                <JscStatusTag v-if="formData.needInspection == null" domain="needInspection" :value="null" />
              </div>
            </el-form-item>
          </el-col>
          <el-col :span="6">
            <el-form-item label="英文品名" prop="englishName">
              <el-input v-model="formData.englishName" :disabled="!canEditCustoms" maxlength="200" placeholder="报关单、发票用" />
            </el-form-item>
          </el-col>
        </el-row>
      </div>

      <!-- 三、认证要求子表：只有运营（能改基础字段的人）能改 -->
      <div v-if="canEditBaseNow" class="form-section">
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
import { hasPermission } from '@/directives/permission/hasPermi'
import { erpNumberFormatter } from '@/utils/index'
import { QuestionFilled } from '@element-plus/icons-vue'
import * as ProductApi from '@/api/jsc/basedata/product'
import * as HsCodeApi from '@/api/jsc/basedata/hs-code'
import JscStatusTag from '@/views/jsc/components/JscStatusTag.vue'
import ArchiveSelect from '@/views/jsc/components/ArchiveSelect.vue'
import OuterPackFields from '@/views/jsc/components/OuterPackFields.vue'
import { useDirtyClose } from '@/views/jsc/components/useDirtyClose'
import ProductCertSubTable from './ProductCertSubTable.vue'
import ProductSupplierSubTable from './ProductSupplierSubTable.vue'

/**
 * 商品 新建 / 编辑弹窗。
 * 新建（2026-12-03 v1.1 Taro 定）：有些品公司已经很熟，不用再经运营提交走选品，运营主管、采购、总经理、超管直接建；
 *   持 jsc:product:create 才能新建；SKU 系统按"分类编码 + 流水"生成，来源 MANUAL。
 * 编辑字段组权限（03 3.3）：jsc:product:update 改全部；jsc:product:update-customs-field 只能改报关字段。
 * v1.27：采购转的「预录商品」本人可改全部字段（后端 draftEditableByMe 标志放开），提交仍走 /update。
 */
defineOptions({ name: 'JscProductForm' })

const message = useMessage()

const canEditBase = hasPermission(['jsc:product:update'])
const canEditCustoms = canEditBase || hasPermission(['jsc:product:update-customs-field'])

const dialogVisible = ref(false)
const dialogTitle = ref('编辑商品')
/** 新建模式：没传 id 打开；此时 SKU 由系统生成、不显示，基础字段全开放 */
const isCreate = ref(false)
const formLoading = ref(false)
/** v1.27：编辑的是不是「本人转的预录商品」——是的话即使只持 update-customs-field 也放开全部字段
 *  （后端 getProduct 返回 draftEditableByMe；提交走 /update，后端 updateDraftProductByConverter 同口径再校验） */
const isDraftEditableByMe = ref(false)
/** 基础字段现在能不能改：新建时全开放；编辑时看 jsc:product:update，或本人转的预录商品 */
const canEditBaseNow = computed(() => isCreate.value || canEditBase || isDraftEditableByMe.value)
const formRef = ref()

/** 弹窗里的表单：suppliers 子表必传（整体替换语义） */
type ProductForm = Omit<ProductApi.JscProductVO, 'certs' | 'suppliers'> & {
  certs: ProductApi.JscProductCertVO[]
  suppliers: ProductApi.JscProductSupplierVO[]
}

const defaultFormData = (): ProductForm => ({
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
  imageUrl: '',
  certs: [],
  suppliers: []
})
const formData = ref<ProductForm>(defaultFormData())
const closeGuard = useDirtyClose(() => formData.value)

const formRules = reactive({
  name: [{ required: true, message: '品名不能为空', trigger: 'blur' }],
  categoryId: [{ required: true, message: '分类不能为空', trigger: 'change' }],
  length: [{ required: true, message: '单件长不能为空', trigger: 'change' }],
  width: [{ required: true, message: '单件宽不能为空', trigger: 'change' }],
  height: [{ required: true, message: '单件高不能为空', trigger: 'change' }]
  // 每箱装数 03 写“否，默认 1”：不设必填，清空了提交按 1 存
})

/** 单件体积（立方米）= 单件长×宽×高÷1,000,000；三个数都填了就实时显示，否则显示后端存的值 */
const unitVolumeText = computed(() => {
  const { length: l, width: w, height: h, unitVolume } = formData.value
  if (l != null && w != null && h != null) {
    return erpNumberFormatter((l * w * h) / 1000000, 6)
  }
  return erpNumberFormatter(unitVolume, 6)
})

// ======================== HS 编码下拉（搜索 HS 编码档案，可手填新编码） ========================
const hsLoading = ref(false)
const hsOptions = ref<HsCodeApi.JscHsCodeVO[]>([])
/** 已经在 HS 档案里的编码（搜到过的 + 打开时商品上原有的）；不在这个集合里 = 手填的新编码 */
const hsArchiveCodes = ref(new Set<string>())

const isNewHs = computed(() => !!formData.value.hsCode && !hsArchiveCodes.value.has(formData.value.hsCode))

const searchHs = async (keyword: string) => {
  hsLoading.value = true
  try {
    const data = await HsCodeApi.getHsCodePage({ pageNo: 1, pageSize: 20, keyword: keyword.trim() })
    hsOptions.value = data.list
    data.list.forEach((item) => hsArchiveCodes.value.add(item.code))
  } finally {
    hsLoading.value = false
  }
}

/** 选了档案里的编码：带出申报要素、法定计量单位（可改）和监管条件、检验检疫类别（不可改）、是否商检的建议值 */
const onHsChange = async (code: string) => {
  if (!code) {
    // 清空 HS 后保存：监管条件、检验检疫类别一起清掉，是否商检回“待确认”；申报要素、法定计量单位保留（第 16 批 #5）
    formData.value.supervisionConditions = ''
    formData.value.inspectionCategories = ''
    formData.value.needInspection = undefined
    return
  }
  let hit = hsOptions.value.find((item) => item.code === code)
  if (!hit && hsArchiveCodes.value.has(code)) {
    // 是档案里的编码但不在当前搜索结果里（比如清空后又手输回来）：查一下
    await searchHs(code)
    hit = hsOptions.value.find((item) => item.code === code)
  }
  if (!hit) return
  formData.value.declElements = hit.declElements || ''
  formData.value.legalUnit = hit.legalUnit || ''
  formData.value.supervisionConditions = hit.supervisionConditions || ''
  formData.value.inspectionCategories = hit.inspectionCategories || ''
  formData.value.needInspection = hit.suggestNeedInspection ?? null
}

/** 单选组吐出来的是宽类型，这里收窄成 boolean */
const setNeedInspection = (value: string | number | boolean | undefined) => {
  formData.value.needInspection = value as boolean | undefined
}

/** 打开弹窗：传 id = 编辑；不传 = 新建 */
const open = async (id?: number) => {
  isCreate.value = id == null
  isDraftEditableByMe.value = false
  dialogTitle.value = isCreate.value ? '新建商品' : '编辑商品'
  dialogVisible.value = true
  resetForm()
  if (isCreate.value) {
    return
  }
  formLoading.value = true
  try {
    const data = await ProductApi.getProduct(id!)
    isDraftEditableByMe.value = !!data.draftEditableByMe
    if (isDraftEditableByMe.value) {
      dialogTitle.value = `编辑预录商品：${data.name || ''}`
    }
    formData.value = {
      ...data,
      // 主图 null 归一成空串（UploadFile 的 v-model 不收 null）
      imageUrl: data.imageUrl ?? '',
      certs: (data.certs || []).map((item) => ({ ...item })),
      suppliers: (data.suppliers || []).map((item) => ({ ...item }))
    }
    hsArchiveCodes.value = new Set(data.hsCode ? [data.hsCode] : [])
    await searchHs(data.hsCode || '')
    closeGuard.reset()
  } finally {
    formLoading.value = false
  }
}
defineExpose({ open })

const emit = defineEmits(['success'])
const submitForm = async () => {
  // 新建：持 create 权限打开的，全部字段都要校验；只改报关字段的人：换算系数砍掉后报关字段没有校验规则（申报要素、法定计量单位、英文品名都不强制），跳过校验
  const valid = canEditBaseNow.value ? await formRef.value.validate().catch(() => false) : true
  if (!valid) return
  // v1.15：正式商品必须有默认供应商 + 参考不含税单价——能改基础字段的人保存时，供货供应商至少一行、且要有默认行
  // （每行的参考不含税单价 > 0 由子表 rules 校验；这里只管“至少一行 + 有默认行”这两条跨行的）
  if (canEditBaseNow.value) {
    if (!formData.value.suppliers.length) {
      message.warning('请至少添加一行供货供应商')
      return
    }
    if (!formData.value.suppliers.some((item) => item.isDefault)) {
      message.warning('请在供货供应商里指定一家默认供应商')
      return
    }
  }
  formLoading.value = true
  try {
    const vo = { ...formData.value }
    if (vo.packQty == null) vo.packQty = 1
    const hsCode = vo.hsCode ?? ''
    if (isCreate.value) {
      await ProductApi.createProduct({ ...(vo as ProductApi.JscProductVO), hsCode })
    } else if (canEditBaseNow.value) {
      await ProductApi.updateProduct({ ...(vo as ProductApi.JscProductVO), hsCode })
    } else {
      // 整组回传、没改的传原值（第 16 批 #5）：null = 不动；清空 HS、英文品名传空串。
      // 净重、毛重、每箱装数不传（这个接口不清它们）
      await ProductApi.updateProductCustomsField({
        id: vo.id!,
        hsCode,
        declElements: vo.declElements,
        legalUnit: vo.legalUnit,
        needInspection: vo.needInspection ?? null,
        englishName: vo.englishName
      })
    }
    message.success('保存成功')
    dialogVisible.value = false
    emit('success')
  } finally {
    formLoading.value = false
  }
}

const resetForm = () => {
  formData.value = defaultFormData()
  hsOptions.value = []
  hsArchiveCodes.value = new Set()
  formRef.value?.clearValidate()
  closeGuard.reset()
}
</script>

<style lang="scss" scoped>
/* 章节统一分隔：淡线 + 上间距（不要在 :deep() 里嵌套 &，会整页白屏） */
.form-section {
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid var(--el-border-color-lighter);
}
</style>
