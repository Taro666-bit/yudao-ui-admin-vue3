<template>
  <!-- 提交申请（带明细表，960px）：店铺带出项目和目的国家；行上选 SKU、填补货数量。
       v1.37 新品上架：从商品页进来，商品预填、类型 = NEW_PROJECT，其余字段与补货完全一致 -->
  <Dialog v-model="dialogVisible" :title="isNewProject ? '新品上架申请' : '提交申请'" width="960px" :before-close="closeGuard.beforeClose">
    <el-form ref="formRef" :model="formData" :rules="formRules" label-width="110px">
      <el-row>
        <el-col :span="12">
          <el-form-item label="店铺" prop="shopId">
            <!-- 只列提交人被分配项目下的店铺（由后端按可见范围过滤） -->
            <ArchiveSelect archive="shop" v-model="formData.shopId" @change="onShopChange" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="项目">
            <el-input :model-value="formData.projectName" disabled placeholder="选店铺后带出" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <!-- 目的国家（v1.33 替代目的海外仓）：带出店铺的国家，可改；只列项目涉及的国家 -->
          <el-form-item label="目的国家" prop="countryCode">
            <el-select
              v-model="formData.countryCode"
              filterable
              class="w-1/1"
              :disabled="!formData.shopId"
              :placeholder="formData.shopId ? '请选择目的国家' : '选店铺后带出，可改'"
              :no-data-text="countryNoDataText"
            >
              <el-option
                v-for="dict in countryOptions"
                :key="dict.value"
                :label="dict.label"
                :value="dict.value"
              />
            </el-select>
          </el-form-item>
        </el-col>
      </el-row>

      <el-alert
        v-if="isNewProject"
        type="info"
        :closable="false"
        show-icon
        class="!mb-12px"
        title="新品上架：商品库里已有这个商品，你的项目想卖，申请后由采购下单发货；审核和转采购单与补货申请一致"
      />
      <div class="mb-8px flex items-center justify-between">
        <span class="font-bold">{{ isNewProject ? '申请明细' : '补货明细' }}</span>
        <el-button type="primary" plain size="small" @click="addItem">
          <Icon icon="ep:plus" class="mr-5px" />添加一行
        </el-button>
      </div>
      <el-table :data="formData.items" border size="small">
        <el-table-column label="SKU" min-width="280">
          <template #default="{ $index }">
            <el-form-item :prop="`items.${$index}.productId`" :rules="itemRules.productId" label-width="0" class="!mb-0">
              <ArchiveSelect archive="product" v-model="formData.items[$index].productId" />
            </el-form-item>
          </template>
        </el-table-column>
        <el-table-column label="补货数量" width="200">
          <template #default="{ $index }">
            <el-form-item :prop="`items.${$index}.qty`" :rules="itemRules.qty" label-width="0" class="!mb-0">
              <el-input-number
                v-model="formData.items[$index].qty"
                :min="1"
                :precision="0"
                :controls="false"
                placeholder="请输入"
                class="!w-1/1"
              />
            </el-form-item>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="70" align="center">
          <template #default="{ $index }">
            <el-button link type="danger" @click="formData.items.splice($index, 1)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>

      <el-row class="mt-16px">
        <el-col :span="24">
          <el-form-item label="备注" prop="remark">
            <el-input v-model="formData.remark" type="textarea" :rows="2" maxlength="500" placeholder="选填" />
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
import { DICT_TYPE, getStrDictOptions, type StringDictDataType } from '@/utils/dict'
import * as ProjectApi from '@/api/jsc/basedata/project'
import * as ReplenishApi from '@/api/jsc/operation/replenish'
import ArchiveSelect from '@/views/jsc/components/ArchiveSelect.vue'
import { useDirtyClose } from '@/views/jsc/components/useDirtyClose'
import type { JscArchiveVO } from '@/views/jsc/components/archiveRegistry'

/** 提交补货申请弹窗 */
defineOptions({ name: 'JscReplenishForm' })

const message = useMessage()

const dialogVisible = ref(false)
const formLoading = ref(false)
const formRef = ref()

type ReplenishForm = {
  applyType?: 'REPLENISH' | 'NEW_PROJECT'
  shopId?: number
  projectId?: number // 只用来取项目的涉及国家，不传后端（项目由店铺带出）
  projectName?: string // 只显示，不传后端
  countryCode?: string
  remark?: string
  items: { productId?: number; qty?: number }[]
}

const defaultFormData = (): ReplenishForm => ({
  applyType: undefined,
  shopId: undefined,
  projectId: undefined,
  projectName: undefined,
  countryCode: undefined,
  remark: undefined,
  items: [{ productId: undefined, qty: undefined }]
})
const formData = ref<ReplenishForm>(defaultFormData())
const closeGuard = useDirtyClose(() => formData.value)

const formRules = {
  shopId: [{ required: true, message: '店铺不能为空', trigger: 'change' }],
  countryCode: [{ required: true, message: '目的国家不能为空', trigger: 'change' }]
}
const itemRules = {
  productId: [{ required: true, message: '请选择 SKU', trigger: 'change' }],
  qty: [{ required: true, message: '请填写补货数量', trigger: 'change' }]
}

const allCountryOptions = () => getStrDictOptions(DICT_TYPE.JSC_COUNTRY)
/** 国家下拉的选项：没选店铺 = 全部字典；选了店铺 = 该店铺所属项目的涉及国家 */
const countryOptions = ref<StringDictDataType[]>(allCountryOptions())
const countryNoDataText = computed(() =>
  formData.value.projectId && !countryOptions.value.length ? '这个项目还没有配涉及国家，请联系管理员补' : '没有可选的国家'
)

/**
 * 选了店铺（v1.33）：带出项目，目的国家带出店铺自己的国家（店铺本来就在一国），可改；
 * 下拉收窄到项目的涉及国家（一个项目可能在多国有店铺）。走不需要权限的接口（运营员工没有 jsc:project:query，
 * getProject 会返回 200+null 让下拉静默退化成全部国家）。拿不到不影响表单（下拉给全部，保存时后端拦）。
 */
const onShopChange = async (shop: JscArchiveVO | undefined) => {
  formData.value.projectId = shop?.projectId
  formData.value.projectName = shop?.projectName
  const shopCountry: string | undefined = shop?.countryCode
  formData.value.countryCode = shopCountry
  if (!shop?.projectId) {
    countryOptions.value = allCountryOptions()
    return
  }
  const codes: string[] = (await ProjectApi.getProjectCountryCodes(shop.projectId)) || []
  const options = allCountryOptions()
  countryOptions.value = codes.length ? options.filter((dict) => codes.includes(dict.value)) : options
}

const addItem = () => {
  formData.value.items.push({ productId: undefined, qty: undefined })
}

const isNewProject = computed(() => formData.value.applyType === 'NEW_PROJECT')

/**
 * 打开弹窗。
 * @param preset 从商品页【新品上架】进来：传商品 id + 名称，商品预填进第一行、类型锁 NEW_PROJECT；不传 = 普通补货申请
 */
const open = async (preset?: { productId: number; productName?: string }) => {
  dialogVisible.value = true
  resetForm()
  if (preset) {
    formData.value.applyType = 'NEW_PROJECT'
    formData.value.items = [{ productId: preset.productId, qty: undefined }]
    closeGuard.reset()
  }
}
defineExpose({ open })

const emit = defineEmits(['success'])
const submitForm = async () => {
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return
  if (!formData.value.items.length) {
    message.warning('请至少添加一行 SKU')
    return
  }
  formLoading.value = true
  try {
    await ReplenishApi.submitReplenish({
      shopId: formData.value.shopId!,
      countryCode: formData.value.countryCode!,
      remark: formData.value.remark || undefined,
      applyType: formData.value.applyType,
      items: formData.value.items.map((item) => ({ productId: item.productId!, qty: item.qty! }))
    })
    message.success(isNewProject.value ? '新品上架申请已提交' : '提交成功')
    dialogVisible.value = false
    emit('success')
  } finally {
    formLoading.value = false
  }
}

const resetForm = () => {
  formData.value = defaultFormData()
  countryOptions.value = allCountryOptions()
  formRef.value?.clearValidate()
  closeGuard.reset()
}
</script>
