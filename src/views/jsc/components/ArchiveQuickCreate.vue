<template>
  <!-- 【+新建】档案小弹窗（480px）：带该档案的全部必填项（第 16 批 #1 选 B），保存后把新建的那条 emit 出去
       2026-12-09：label-width 100 → 110，「用在哪些国家」6 个字 + 必填星号刚好超 100 折成两行 -->
  <Dialog
    v-model="dialogVisible"
    :title="`新建${JSC_ARCHIVE_TITLE[archive]}`"
    width="480px"
    :before-close="closeGuard.beforeClose"
  >
    <el-form ref="formRef" :model="formData" :rules="formRules" label-width="110px">
      <el-form-item :label="nameLabel" :prop="nameProp">
        <el-input
          v-model="formData[nameProp]"
          :placeholder="`请输入${nameLabel}`"
          :maxlength="nameMaxlength"
        />
      </el-form-item>
      <!-- 供应商：必填 名称 + 税点 + 账期 + 能否开发票 + 所在地区（省、市）。开票抬头不强制（第 15 批 ⑥-6、⑥-6b） -->
      <template v-if="archive === 'supplier'">
        <el-form-item label="税点(%)" prop="taxPercent">
          <el-input-number
            v-model="formData.taxPercent"
            :min="0"
            :max="100"
            :precision="2"
            controls-position="right"
            class="w-1/1"
          />
          <div class="w-full text-12px leading-18px text-gray-400">13 = 13%</div>
        </el-form-item>
        <el-form-item label="账期" prop="paymentDays">
          <el-input-number
            v-model="formData.paymentDays"
            :min="0"
            :precision="0"
            controls-position="right"
            class="w-1/1"
          />
          <div class="w-full text-12px leading-18px text-gray-400">单位：天</div>
        </el-form-item>
        <el-form-item label="能否开发票" prop="invoiceEnabled">
          <el-radio-group v-model="formData.invoiceEnabled">
            <el-radio :value="true">能</el-radio>
            <el-radio :value="false">不能</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="所在地区" prop="cityPath">
          <el-cascader
            v-model="formData.cityPath"
            :options="cityTree"
            :props="JSC_AREA_CASCADER_PROPS"
            filterable
            placeholder="请选择省 / 市"
            class="w-1/1"
          />
        </el-form-item>
      </template>
      <!-- 服务商：必填 公司名称 + 国内/国外 -->
      <el-form-item v-if="archive === 'serviceProvider'" label="国内/国外" prop="regionType">
        <el-radio-group v-model="formData.regionType">
          <el-radio :value="JscRegionTypeEnum.DOMESTIC">国内</el-radio>
          <el-radio :value="JscRegionTypeEnum.OVERSEAS">国外</el-radio>
        </el-radio-group>
      </el-form-item>
      <!-- 收货人抬头：必填 公司名（英文）+ 用在哪些国家 -->
      <el-form-item v-if="archive === 'consignee'" label="用在哪些国家" prop="countryCodes">
        <el-select v-model="formData.countryCodes" multiple filterable placeholder="请选择国家/地区" class="w-1/1">
          <el-option
            v-for="dict in getStrDictOptions(DICT_TYPE.JSC_COUNTRY)"
            :key="dict.value"
            :label="dict.label"
            :value="dict.value"
          />
        </el-select>
      </el-form-item>
      <!-- 商品分类：必填 分类名称 + 上级分类 + 分类编码 -->
      <template v-if="archive === 'category'">
        <el-form-item label="上级分类" prop="parentId">
          <el-tree-select
            v-model="formData.parentId"
            :data="categoryTree"
            :props="treeProps"
            node-key="id"
            check-strictly
            default-expand-all
            placeholder="请选择上级分类"
            class="w-1/1"
          />
        </el-form-item>
        <el-form-item label="分类编码" prop="code">
          <el-input v-model="formData.code" placeholder="2–4 位大写字母或数字" maxlength="8" />
          <div class="w-full text-12px leading-18px text-gray-400">新商品 SKU 编码 = 分类编码 + 5 位流水</div>
        </el-form-item>
      </template>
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
import { handleTree } from '@/utils/tree'
import { JscRegionTypeEnum } from '@/api/jsc/common/enums'
import { JSC_AREA_CASCADER_PROPS, getCityTree, type JscAreaNode } from './area'
import * as SupplierApi from '@/api/jsc/basedata/supplier'
import * as ServiceProviderApi from '@/api/jsc/basedata/service-provider'
import * as ConsigneeApi from '@/api/jsc/basedata/consignee'
import * as CategoryApi from '@/api/jsc/basedata/category'
import type { JscCategoryVO } from '@/api/jsc/basedata/category'
import { JSC_ARCHIVE_TITLE, type JscArchive, type JscArchiveVO } from './archiveRegistry'
import { useDirtyClose } from './useDirtyClose'

/** 【+新建】档案小弹窗：带该档案的全部必填项（校验文案和主表单一致）；保存后 emit('created', 新建的那条)，父表单已填内容不丢 */
defineOptions({ name: 'ArchiveQuickCreate' })

const props = defineProps<{ archive: JscArchive }>()
const emit = defineEmits<{ created: [record: JscArchiveVO] }>()

const message = useMessage()

const dialogVisible = ref(false)
const formLoading = ref(false)
const formRef = ref()

/** 四类档案的必填项各不一样，统一放一个 formData 里，按 archive 取用 */
const formData = reactive({
  name: '', // 供应商名称 / 公司名称 / 分类名称
  nameEn: '', // 收货人：公司名（英文）
  countryCodes: [] as string[], // 收货人：用在哪些国家
  taxPercent: undefined as number | undefined, // 供应商：税点
  paymentDays: undefined as number | undefined, // 供应商：账期（天）
  invoiceEnabled: true, // 供应商：能否开发票
  cityPath: undefined as number[] | undefined, // 供应商：所在地区（省、市级联）
  regionType: JscRegionTypeEnum.DOMESTIC, // 服务商：国内/国外
  parentId: 0, // 分类：上级分类，0 = 一级
  code: '' // 分类：分类编码
})
const closeGuard = useDirtyClose(() => formData)

/** 小弹窗里那条名称字段的文案 */
const nameLabel = computed(
  () =>
    ({
      supplier: '供应商名称',
      serviceProvider: '公司名称',
      consignee: '公司名（英文）',
      category: '分类名称'
    })[props.archive]
)
const nameProp = computed(() => (props.archive === 'consignee' ? 'nameEn' : 'name'))
/** 名称字段的长度上限：和各自主表单一致 */
const nameMaxlength = computed(() =>
  props.archive === 'consignee' ? 300 : props.archive === 'category' ? 100 : 200
)
const formRules = computed(() => ({
  [nameProp.value]: [{ required: true, message: `${nameLabel.value}不能为空`, trigger: 'blur' }],
  ...(props.archive === 'supplier'
    ? {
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
      }
    : {}),
  ...(props.archive === 'serviceProvider'
    ? { regionType: [{ required: true, message: '国内/国外不能为空', trigger: 'change' }] }
    : {}),
  ...(props.archive === 'consignee'
    ? {
        countryCodes: [
          {
            required: true,
            type: 'array',
            min: 1,
            message: '用在哪些国家不能为空',
            trigger: 'change'
          }
        ]
      }
    : {}),
  ...(props.archive === 'category'
    ? {
        parentId: [{ required: true, message: '上级分类不能为空', trigger: 'change' }],
        // 小弹窗新建的一定是叶子分类，所以分类编码必填（文案和主表单一致）
        code: [
          {
            validator: (_rule: any, value: string | undefined, callback: (error?: Error) => void) =>
              !value
                ? callback(new Error('叶子分类的分类编码不能为空'))
                : /^[A-Z0-9]{2,4}$/.test(value)
                  ? callback()
                  : callback(new Error('2–4 位大写字母或数字')),
            trigger: 'blur'
          }
        ]
      }
    : {})
}))
/** el-tree-select 的取值映射：value 对应 id（写成变量，不写内联对象） */
const treeProps = { label: 'name', value: 'id', children: 'children' }
const categoryTree = ref<JscCategoryVO[]>([])
const cityTree = ref<JscAreaNode[]>([])

/** 打开弹窗 */
const open = async () => {
  dialogVisible.value = true
  formData.name = ''
  formData.nameEn = ''
  formData.countryCodes = []
  formData.taxPercent = undefined
  formData.paymentDays = undefined
  formData.invoiceEnabled = true
  formData.cityPath = undefined
  formData.regionType = JscRegionTypeEnum.DOMESTIC
  formData.parentId = 0
  formData.code = ''
  closeGuard.reset()
  formRef.value?.clearValidate()
  if (props.archive === 'category') {
    // 第一项是“作为一级分类”
    const list = await CategoryApi.getSimpleCategoryList()
    categoryTree.value = [{ id: 0, name: '（作为一级分类）', children: handleTree(list) }]
  }
  if (props.archive === 'supplier') {
    cityTree.value = await getCityTree()
  }
}
defineExpose({ open })

/** 提交：传该档案的必填项，返回新建那条的 id */
const submitForm = async () => {
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return
  formLoading.value = true
  try {
    let created: JscArchiveVO
    switch (props.archive) {
      case 'supplier':
        const id = await SupplierApi.createSupplier({
          name: formData.name,
          taxPercent: formData.taxPercent,
          paymentDays: formData.paymentDays,
          invoiceEnabled: formData.invoiceEnabled,
          provinceId: formData.cityPath?.[0],
          cityId: formData.cityPath?.[1],
          status: CommonStatusEnum.ENABLE // 新建默认启用（第 14 批 #4）
        })
        created = { id, name: formData.name }
        break
      case 'serviceProvider':
        created = {
          id: await ServiceProviderApi.createServiceProvider({
            name: formData.name,
            regionType: formData.regionType
          }),
          name: formData.name
        }
        break
      case 'consignee':
        created = {
          id: await ConsigneeApi.createConsignee({
            nameEn: formData.nameEn,
            countryCodes: formData.countryCodes
          }),
          nameEn: formData.nameEn,
          countryCodes: formData.countryCodes
        }
        break
      case 'category': {
        const data = {
          name: formData.name,
          parentId: formData.parentId,
          code: formData.code
        }
        created = { ...data, id: await CategoryApi.createCategory(data) }
        break
      }
      default:
        return // 其余档案不放 +新建（项目、店铺、海外仓、我方抬头、商品）
    }
    message.success('新建成功')
    dialogVisible.value = false
    emit('created', created)
  } finally {
    formLoading.value = false
  }
}
</script>
