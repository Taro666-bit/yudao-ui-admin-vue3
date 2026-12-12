<template>
  <!-- 新建 / 编辑 / 查看采购单（带明细表，1100px） -->
  <Dialog
    v-model="dialogVisible"
    :title="dialogTitle"
    width="1100px"
    :before-close="closeGuard.beforeClose"
  >
    <el-form
      ref="formRef"
      v-loading="formLoading"
      :model="formData"
      :rules="formRules"
      label-width="110px"
    >
      <!-- 供应商所在地区在退税风险名单 → 黄条，照常保存（只提醒不拦截） -->
      <el-alert
        v-if="taxRefundRisk"
        class="mb-12px"
        type="warning"
        show-icon
        :closable="false"
        title="该供应商所在地区在退税风险名单内"
      />
      <!-- 一、单头 -->
      <el-row>
        <el-col :span="8">
          <el-form-item label="供应商" prop="supplierId">
            <div class="w-full">
              <el-input v-if="readonly" :model-value="formData.supplierName" disabled />
              <!-- 一单只能一个供应商；已出过货的单不能换 -->
              <ArchiveSelect
                v-else
                archive="supplier"
                v-model="formData.supplierId"
                plus-new
                :disabled="supplierLocked"
                @change="onSupplierChange"
              />
              <!-- 草稿单头供应商空着 → 标黄（上一次采购的那家和默认供应商都没有的 SKU 转过来的） -->
              <el-tag v-if="isDraft && !formData.supplierId" class="mt-4px" type="warning" :disable-transitions="true">
                还没有供应商，请选择
              </el-tag>
            </div>
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="税点(%)" prop="taxPercent">
            <el-input-number
              v-model="formData.taxPercent"
              :min="0"
              :max="100"
              :precision="2"
              :controls="false"
              :disabled="readonly"
              placeholder="选供应商后带出"
              class="!w-1/1"
              @change="taxTouched = true"
            />
            <div v-if="formData.supplierId" class="w-full text-12px leading-18px text-gray-400">
              {{ taxTouched ? '已改' : '来自档案' }}
            </div>
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="账期(天)" prop="paymentDays">
            <el-input-number
              v-model="formData.paymentDays"
              :min="0"
              :precision="0"
              :controls="false"
              :disabled="readonly"
              placeholder="选供应商后带出"
              class="!w-1/1"
              @change="paymentTouched = true"
            />
            <div v-if="formData.supplierId" class="w-full text-12px leading-18px text-gray-400">
              {{ paymentTouched ? '已改' : '来自档案' }}
            </div>
          </el-form-item>
        </el-col>
        <!-- 结算方式（v1.32 挪到单头，和税点、账期并排）：整张单所有 SKU 走同一个；带出供应商“能否开票”，可改 -->
        <el-col :span="8">
          <el-form-item label="结算方式" prop="settleMethod">
            <el-input v-if="readonly" :model-value="settleMethodText(formData.settleMethod)" disabled />
            <div v-else class="w-full">
              <el-select
                v-model="formData.settleMethod"
                :disabled="supplierLocked"
                placeholder="选供应商后带出"
                class="w-1/1"
                @change="settleTouched = true"
              >
                <el-option label="正报" :value="JscSettleMethodEnum.NORMAL" />
                <el-option label="买单" :value="JscSettleMethodEnum.BUYOUT" />
              </el-select>
              <div v-if="formData.supplierId" class="w-full text-12px leading-18px text-gray-400">
                {{ settleTouched ? '已改' : '来自档案' }}
              </div>
            </div>
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="定金余额">
            <el-input :model-value="formatAmount(depositBalance) || '-'" disabled />
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="项目" prop="projectId">
            <el-input v-if="readonly" :model-value="formData.projectName" disabled />
            <ArchiveSelect v-else archive="project" v-model="formData.projectId" @change="onProjectChange" />
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="店铺">
            <el-input v-if="readonly" :model-value="formData.shopName || '-'" disabled />
            <!-- 非必填；只列该项目的店铺（v1.33：店铺不再绑仓，选了不再带出仓） -->
            <ArchiveSelect v-else archive="shop" v-model="formData.shopId" :filter="shopFilter" />
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <!-- 目的国家（v1.33 替代目的海外仓）：只列项目涉及的国家；已有装柜记录后不能改（后端拦，前端置灰） -->
          <el-form-item label="目的国家" prop="countryCode">
            <el-input v-if="readonly" :model-value="countryText(formData.countryCode)" disabled />
            <div v-else class="w-full">
              <el-select
                v-model="formData.countryCode"
                filterable
                class="w-1/1"
                :disabled="countryLocked"
                :placeholder="countryPlaceholder"
                :no-data-text="countryNoDataText"
              >
                <el-option
                  v-for="dict in countryOptions"
                  :key="dict.value"
                  :label="dict.label"
                  :value="dict.value"
                />
              </el-select>
              <div v-if="countryLocked" class="w-full text-12px leading-18px text-gray-400">已有装柜记录，不能改目的国家</div>
              <div v-else-if="formData.warehouseName" class="w-full text-12px leading-18px text-gray-400">
                老单的目的海外仓：{{ formData.warehouseName }}
              </div>
            </div>
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="来源">
            <!-- 来源字段点回补货申请（有补货申请查看权限才给点） -->
            <el-link
              v-if="isReplenishSource && canGoReplenish"
              type="primary"
              :underline="false"
              @click="goReplenish"
            >
              补货申请
            </el-link>
            <span v-else>{{ isReplenishSource ? '补货申请' : '手工新建' }}</span>
          </el-form-item>
        </el-col>
        <el-col :span="16">
          <el-form-item label="备注">
            <el-input v-model="formData.remark" type="textarea" :rows="1" maxlength="500" :disabled="readonly" placeholder="选填" />
          </el-form-item>
        </el-col>
      </el-row>

      <!-- 二、行 -->
      <div class="mb-8px flex items-center justify-between">
        <span class="font-bold">采购明细</span>
        <el-button v-if="!readonly" type="primary" plain size="small" @click="addItem">
          <Icon icon="ep:plus" class="mr-5px" />添加一行
        </el-button>
      </div>
      <el-table :data="formData.items" border size="small" :row-class-name="itemRowClassName">
        <el-table-column label="SKU" min-width="230">
          <template #default="{ row, $index }">
            <span v-if="readonly">{{ row.productSku }}（{{ row.productName }}）</span>
            <el-form-item
              v-else-if="$index >= 0"
              :prop="`items.${$index}.productId`"
              :rules="itemRules.productId"
              label-width="0"
              class="!mb-0"
            >
              <!-- v1.31：SKU 下拉跟着单头供应商走——选了供应商只列这家登记供货的 SKU（不看是不是默认）；已出过货或已锁定的行不许换 SKU -->
              <ArchiveSelect
                archive="product"
                v-model="row.productId"
                :disabled="isRowLocked(row) || (row.shippedQty || 0) > 0"
                :filter="skuOptionFilter(row)"
                :no-data-text="skuNoDataText"
                @change="(record) => onProductChange(row, record)"
              />
              <div v-if="supplierMismatch(row)" class="w-full text-12px leading-16px text-red-500">
                {{ supplierLabel }}不供这个 SKU（{{ row.productSku }}），请换成这家供的 SKU 或删掉这行
              </div>
            </el-form-item>
          </template>
        </el-table-column>
        <el-table-column label="采购数" width="120">
          <template #default="{ row, $index }">
            <el-input v-if="readonly" :model-value="formatNumber(row.qty)" disabled />
            <!-- 不得小于已出数 -->
            <el-form-item v-else-if="$index >= 0" :prop="`items.${$index}.qty`" :rules="itemRules.qty" label-width="0" class="!mb-0">
              <el-input-number
                v-model="row.qty"
                :min="row.shippedQty || 1"
                :precision="0"
                :controls="false"
                :disabled="isRowLocked(row)"
                placeholder="请输入"
                class="!w-1/1"
              />
            </el-form-item>
          </template>
        </el-table-column>
        <!-- 结算方式 v1.32 挪到单头（整张单一个值），行上这一列删了 -->
        <el-table-column label="不含税单价" width="150">
          <template #default="{ row, $index }">
            <el-input v-if="readonly" :model-value="formatPrice(row.price)" disabled />
            <el-form-item v-else-if="$index >= 0" :prop="`items.${$index}.price`" :rules="itemRules.price" label-width="0" class="!mb-0">
              <div class="w-full">
                <el-input-number
                  v-model="row.price"
                  :min="0"
                  :precision="4"
                  :controls="false"
                  :disabled="isRowLocked(row)"
                  placeholder="请输入"
                  class="!w-1/1"
                />
                <!-- 这个 SKU 能供的供应商 + 参考价（2026-12-03 v1.1，04 表 15a）：只给采购看，不锁定 -->
                <div v-if="row.productSuppliers?.length" class="mt-2px text-12px leading-16px text-gray-400">
                  <div v-for="rel in row.productSuppliers" :key="rel.supplierId">
                    <span :class="{ 'text-gray-700 font-bold': rel.supplierId === formData.supplierId }">
                      {{ rel.supplierName }}
                    </span>
                    <span v-if="rel.isDefault">（默认）</span>
                    ：
                    <span v-if="rel.refPrice != null">{{ formatPrice(rel.refPrice) }}</span>
                    <span v-else>未记价</span>
                  </div>
                </div>
              </div>
            </el-form-item>
          </template>
        </el-table-column>
        <el-table-column label="需求时间" width="140">
          <template #default="{ row, $index }">
            <el-input v-if="readonly" :model-value="row.demandMonth || '-'" disabled />
            <!-- 每个 SKU 各一个，精确到月 -->
            <el-form-item
              v-else-if="$index >= 0"
              :prop="`items.${$index}.demandMonth`"
              :rules="itemRules.demandMonth"
              label-width="0"
              class="!mb-0"
            >
              <el-date-picker
                v-model="row.demandMonth"
                type="month"
                value-format="YYYY-MM"
                placeholder="选月份"
                :disabled="isRowLocked(row)"
                class="!w-1/1"
              />
            </el-form-item>
          </template>
        </el-table-column>
        <el-table-column label="已出数" width="80" align="right">
          <template #default="{ row }"><JscQtyChain :row="row" field="shippedQty" /></template>
        </el-table-column>
        <el-table-column label="待出数" width="80" align="right">
          <!-- 已关闭的行显示“已关闭”+ 悬停“关闭时未出 X 件” -->
          <template #default="{ row }"><JscQtyChain :row="row" field="waitQty" /></template>
        </el-table-column>
        <el-table-column label="已装柜数" width="90" align="right">
          <template #default="{ row }"><JscQtyChain :row="row" field="loadedQty" /></template>
        </el-table-column>
        <!-- 已走直发数（v1.32 前叫“已走散货数”；待装柜数 = 已出数 − 已装柜数 − 已走直发数） -->
        <el-table-column label="已走直发数" width="100" align="right">
          <template #default="{ row }"><JscQtyChain :row="row" field="bulkQty" /></template>
        </el-table-column>
        <el-table-column label="待装柜数" width="90" align="right">
          <template #default="{ row }"><JscQtyChain :row="row" field="waitLoadQty" /></template>
        </el-table-column>
        <el-table-column label="体积(m³)" width="100" align="right">
          <template #default="{ row }">{{ formatNumber(volumeOf(row), 6) || '-' }}</template>
        </el-table-column>
        <el-table-column label="重量(kg)" width="100" align="right">
          <template #default="{ row }">{{ formatNumber(weightOf(row)) || '-' }}</template>
        </el-table-column>
        <el-table-column label="备注" min-width="120">
          <template #default="{ row }">
            <el-input v-if="readonly" :model-value="row.remark || '-'" disabled />
            <el-input v-else v-model="row.remark" maxlength="500" :disabled="isRowLocked(row)" placeholder="选填" />
          </template>
        </el-table-column>
        <el-table-column v-if="!readonly" label="操作" width="70" align="center">
          <template #default="{ row, $index }">
            <!-- v1.34：已关闭或已有出货记录的行不能删 -->
            <el-button
              v-if="!isRowLocked(row) && !(row.shippedQty || 0)"
              link
              type="danger"
              @click="formData.items.splice($index, 1)"
            >
              删除
            </el-button>
          </template>
        </el-table-column>
      </el-table>
      <!-- 整单合计 -->
      <div class="mt-8px text-13px text-gray-500">
        整单合计：体积 {{ totalVolume }} m³ / 重量 {{ totalWeight }} kg
      </div>
    </el-form>

    <template #footer>
      <el-button v-if="readonly" @click="dialogVisible = false">关 闭</el-button>
      <template v-else>
        <el-button @click="closeGuard.close(() => (dialogVisible = false))">取 消</el-button>
        <!-- 草稿：保存后仍是草稿；补齐供应商、价格、需求时间后点【提交】才生效 -->
        <el-button v-if="isDraft" type="success" plain :loading="formLoading" @click="submitForm(true)">
          提 交
        </el-button>
        <el-button type="primary" :loading="formLoading" @click="submitForm(false)">
          {{ isDraft ? '保 存' : '确 定' }}
        </el-button>
      </template>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router'
import { ElMessageBox } from 'element-plus'
import { DICT_TYPE, getStrDictOptions, type StringDictDataType } from '@/utils/dict'
import * as PurchaseOrderApi from '@/api/jsc/purchase/order'
import {
  JscPurchaseOrderSourceTypeEnum,
  JscSettleMethodEnum,
  type JscPurchaseOrderItemVO,
  type JscPurchaseOrderVO
} from '@/api/jsc/purchase/order'
import * as ProductApi from '@/api/jsc/basedata/product'
import * as ProjectApi from '@/api/jsc/basedata/project'
import * as SupplierApi from '@/api/jsc/basedata/supplier'
import { hasPermission } from '@/directives/permission/hasPermi'
import ArchiveSelect from '@/views/jsc/components/ArchiveSelect.vue'
import type { JscArchiveVO } from '@/views/jsc/components/archiveRegistry'
import JscQtyChain from '@/views/jsc/components/JscQtyChain.vue'
import { useDirtyClose } from '@/views/jsc/components/useDirtyClose'
import { formatAmount, formatNumber, formatPrice } from '@/views/jsc/components/format'
import {
  countSuppliedProducts,
  fillRowProductSuppliers,
  isSuppliedBy,
  rowSupplierMismatch,
  type ProductOption
} from './supplierFilter'

type FormType = 'create' | 'update' | 'view'

/** 弹窗里的行：接口的行，编辑时 SKU、采购数还没填；productSuppliers 只给页面显示参考价，不提交 */
type OrderItem = Omit<JscPurchaseOrderItemVO, 'productId' | 'qty'> & {
  productId?: number
  qty?: number
  productSuppliers?: ProductApi.JscProductSupplierVO[]
}

type OrderForm = Omit<JscPurchaseOrderVO, 'items' | 'projectId' | 'countryCode'> & {
  projectId?: number
  countryCode?: string
  items: OrderItem[]
}

/**
 * 采购单 新建 / 编辑 / 查看弹窗。
 * 手工新建保存即进行中；补货转来的草稿补齐后点【提交】才生效。
 * 单头有供应商 + 每行商品有 HS 编码 两项校验由后端报错，这里只把后端的 msg 弹出来。
 */
defineOptions({ name: 'JscPurchaseOrderForm' })

const message = useMessage()
const router = useRouter()

const dialogVisible = ref(false)
const dialogTitle = ref('')
const formLoading = ref(false)
const formRef = ref()
const formType = ref<FormType>('create')
const readonly = computed(() => formType.value === 'view')
const isDraft = computed(
  () => formType.value !== 'create' && formData.value.status === 'DRAFT'
)
/** 已出过货的单不能换供应商（已出货的行价格是和原供应商谈的） */
const supplierLocked = computed(() => formData.value.items.some((item) => (item.shippedQty || 0) > 0))
/** 点【提交】时按完整必填校验；草稿平时【保存】允许空着 */
const submitting = ref(false)
const strict = computed(() => formType.value === 'create' || submitting.value)

/** 当前供应商的定金余额（只显示） */
const depositBalance = ref<number | null | undefined>(undefined)
/** 当前供应商所在地区在不在退税风险名单（表单顶部黄条；打开 / 换供应商时查） */
const taxRefundRisk = ref(false)
/** 税点、账期是不是人工改过（带出快照的标记：来自档案 / 已改） */
const taxTouched = ref(false)
const paymentTouched = ref(false)
/** 结算方式是不是人工改过（同上；v1.32） */
const settleTouched = ref(false)
const canGoReplenish = hasPermission(['jsc:replenish:query'])

const defaultItem = (): OrderItem => ({
  productId: undefined,
  productSku: undefined,
  productName: undefined,
  unitVolume: null,
  grossWeight: null,
  qty: undefined,
  shippedQty: 0,
  bulkQty: 0,
  loadedQty: 0,
  price: undefined,
  demandMonth: undefined,
  remark: undefined
})

const defaultFormData = (): OrderForm => ({
  id: undefined,
  no: '',
  supplierId: undefined,
  supplierName: undefined,
  projectId: undefined,
  projectName: undefined,
  shopId: undefined,
  shopName: undefined,
  countryCode: undefined,
  warehouseId: undefined,
  warehouseName: undefined,
  sourceType: JscPurchaseOrderSourceTypeEnum.MANUAL,
  replenishId: undefined,
  taxPercent: undefined,
  paymentDays: undefined,
  settleMethod: undefined,
  remark: undefined,
  status: 'DRAFT',
  items: [defaultItem()]
})
const formData = ref<OrderForm>(defaultFormData())
const closeGuard = useDirtyClose(() => formData.value)

// ======================== 校验 ========================
const required = (msg: string) => [{ required: true, message: msg, trigger: 'change' }]
/** 填了就必须 > 0 */
const positive = (msg: string) => ({
  validator: (_rule: any, value: number | undefined | null, callback: (error?: Error) => void) =>
    value != null && value <= 0 ? callback(new Error(msg)) : callback(),
  trigger: 'change'
})

const formRules = computed(() => ({
  supplierId: strict.value ? required('供应商不能为空') : [],
  projectId: strict.value ? required('项目不能为空') : [],
  countryCode: strict.value ? required('目的国家不能为空') : [],
  taxPercent: strict.value ? required('税点不能为空') : [],
  paymentDays: strict.value ? required('账期不能为空') : [],
  settleMethod: strict.value ? required('请选择结算方式') : []
}))
const itemRules = computed(() => ({
  productId: strict.value ? required('请选择 SKU') : [],
  qty: [...(strict.value ? required('请填写采购数') : []), positive('采购数必须大于 0')],
  price: [...(strict.value ? required('请填写不含税单价') : []), positive('不含税单价必须大于 0')],
  demandMonth: strict.value ? required('请选择需求时间') : []
}))

// ======================== 行上的只读数 ========================
/** 已出完的行、已关闭的行灰掉不能改、不能删 */
const isRowLocked = (row: OrderItem) => !!row.closed || ((row.shippedQty || 0) >= (row.qty || 0) && (row.qty || 0) > 0)
const itemRowClassName = ({ row }: { row: OrderItem }) => (isRowLocked(row) ? 'opacity-60' : '')

/** 体积 = 采购数 × 单件体积 */
const volumeOf = (row: OrderItem) =>
  row.qty != null && row.unitVolume != null ? row.qty * row.unitVolume : null
/** 重量 = 采购数 × 单件毛重（商品缺重量时为空） */
const weightOf = (row: OrderItem) =>
  row.qty != null && row.grossWeight != null ? row.qty * row.grossWeight : null

const totalVolume = computed(() => formatNumber(formData.value.items.reduce((sum, row) => sum + (volumeOf(row) || 0), 0), 6) || '-')
const totalWeight = computed(() =>
  formData.value.items.some((row) => weightOf(row) == null && row.productId)
    ? '-'
    : formatNumber(formData.value.items.reduce((sum, row) => sum + (weightOf(row) || 0), 0))
)

const settleMethodText = (method?: string | null) =>
  method === JscSettleMethodEnum.BUYOUT ? '买单' : method === JscSettleMethodEnum.NORMAL ? '正报' : '-'

// ======================== 带出 ========================
const currentSupplier = ref<SupplierApi.JscSupplierVO>()

// ======================== v1.31：SKU 下拉跟着单头供应商走 ========================
/**
 * ArchiveSelect 的下拉数据在子组件里，父组件拿不到；它按 filter(item) 逐项问「这条留不留」。
 * 这里把"这家供不供"的判断内联进去（判断口径和 supplierFilter.ts 一致，单测在那边）。
 */
const skuOptionFilter = (row: OrderItem) => (item: JscArchiveVO) => {
  const supplierId = formData.value.supplierId
  if (supplierId == null) return true // 没选供应商：列全部（先加行、默认供应商带到单头）
  const option = item as ProductOption
  // 这行已经选了的留着显示（否则 el-select 只剩一个数字 id、红提示写不出名字）；能不能保存另算
  if (row.productId != null && option.id === row.productId) return true
  return isSuppliedBy(option, supplierId)
}

/**
 * 这家供应商登记供货的 SKU 数（下拉数据要等子组件取回来；用第一行 ArchiveSelect 的 whenLoaded 之后的选项数不好拿，直接再调一次精简列表）。
 * 这份列表同时用来给【编辑】已有单的每一行补供货清单（见 fillRowSuppliers）。
 */
const allProductOptions = ref<ProductOption[]>([])
const loadProductOptions = async () => {
  allProductOptions.value = ((await ProductApi.getSimpleProductList()) || []) as ProductOption[]
  // 列表到了就把行上的供货清单补一遍（编辑已有单、或列表比订单数据晚到的时候用）
  fillRowSuppliers()
  return allProductOptions.value
}

/**
 * 给每一行补"这个 SKU 的供货清单"（2026-12-11 修 v1.31 的 bug）。
 * 清单原来只在行上手选 SKU 那一刻才取 → 打开【编辑】已有单时是空的 → 明明登记过也标红、保存被拦。
 * 商品精简列表每条自带 suppliers，拿它按 productId 补，不发新请求。
 */
const fillRowSuppliers = () => {
  if (formData.value.items.length) {
    fillRowProductSuppliers(formData.value.items, allProductOptions.value)
  }
}

/** 选了供应商但这家一个 SKU 都没登记 → 下拉给一句贴切的话；其它情况不传（用 ArchiveSelect 默认提示） */
const skuNoDataText = computed(() => {
  const supplierId = formData.value.supplierId
  if (supplierId == null) return undefined
  return countSuppliedProducts(allProductOptions.value, supplierId) > 0
    ? undefined
    : '该供应商还没有登记供货的 SKU，请去商品页「供货供应商」里添加'
})

/** 行上的 SKU 不是单头供应商登记供的 → 标红 + 保存前拦 */
const supplierMismatch = (row: OrderItem) =>
  !readonly.value && rowSupplierMismatch(row, formData.value.supplierId)

/** 当前供应商的名字（红提示用；查看态 formData.supplierName 才有，编辑态从档案接口拿） */
const supplierLabel = computed(() => currentSupplier.value?.name || formData.value.supplierName || '这家供应商')
/** 这张单是不是补货申请转来的（来源字段点回补货申请） */
const isReplenishSource = computed(
  () =>
    formData.value.sourceType === JscPurchaseOrderSourceTypeEnum.REPLENISH &&
    !!formData.value.replenishId
)

/** 供应商“能否开票” → 单头结算方式的默认值：能开票 → 正报；不能 → 买单（供应商为空默认正报） */
const settleDefault = () =>
  currentSupplier.value?.invoiceEnabled === false
    ? JscSettleMethodEnum.BUYOUT
    : JscSettleMethodEnum.NORMAL

/** 取供应商档案：定金余额只显示；applyDefaults = 把税点、账期、结算方式换成这家供应商的；顺带查退税风险 */
const loadSupplier = async (supplierId: number, applyDefaults: boolean) => {
  const supplier = await SupplierApi.getSupplier(supplierId)
  currentSupplier.value = supplier
  depositBalance.value = supplier.depositBalance ?? null
  // 退税风险只提醒不拦截；接口报错不影响表单
  taxRefundRisk.value = (await PurchaseOrderApi.checkTaxRefundRisk(supplierId).catch(() => null))?.taxRefundRisk ?? false
  if (!applyDefaults) return
  formData.value.taxPercent = supplier.taxPercent ?? undefined
  formData.value.paymentDays = supplier.paymentDays ?? undefined
  // v1.32：结算方式在单头，整张单一个值
  formData.value.settleMethod = settleDefault()
  taxTouched.value = false
  paymentTouched.value = false
  settleTouched.value = false
}

const onSupplierChange = async (record: JscArchiveVO | undefined) => {
  currentSupplier.value = undefined
  depositBalance.value = undefined
  taxRefundRisk.value = false
  if (record?.id != null) {
    await loadSupplier(record.id, true)
  }
}

/**
 * 换项目（v1.33）：店铺只列该项目的店铺，原来选的店铺清掉；目的国家只列项目的涉及国家，原选的不在里面也清掉。
 * ShopForm 的做法是「选了项目就按 countryCodes 收窄」，这里照搬；拿项目详情失败不影响表单（下拉退回全部）。
 */
const onProjectChange = async (record: JscArchiveVO | undefined) => {
  formData.value.shopId = undefined
  await narrowCountryOptions(record?.id, true)
}

// ======================== 目的国家（v1.33 替代目的海外仓） ========================
const allCountryOptions = () => getStrDictOptions(DICT_TYPE.JSC_COUNTRY)
/** 国家下拉的选项：没选项目 = 全部字典（保存时后端拦「不在项目涉及国家里」）；选了项目 = 该项目的涉及国家 */
const countryOptions = ref<StringDictDataType[]>(allCountryOptions())

/**
 * 按项目收窄国家下拉。clearOutside = true：已选国家不在项目涉及国家里就清掉（用户手选换项目时）；
 * clearOutside = false：回填时不清（老单的国家可能已不在项目里，要能回显出来让用户看到，保存时后端会拦）。
 */
const narrowCountryOptions = async (projectId: number | undefined, clearOutside: boolean) => {
  if (!projectId) {
    countryOptions.value = allCountryOptions()
    return
  }
  let codes: string[] = []
  // 走不需要权限的接口（见 getProjectCountryCodes 的说明）。接口失败 → null → 按「没配涉及国家」处理（下拉给全部，保存时后端拦）
  codes = (await ProjectApi.getProjectCountryCodes(projectId)) || []
  const options = allCountryOptions()
  // 项目没配涉及国家 → 不收窄（下拉给全部，保存时后端拦）
  countryOptions.value = codes.length ? options.filter((dict) => codes.includes(dict.value)) : options
  const picked = formData.value.countryCode
  if (clearOutside && picked && !codes.includes(picked)) {
    formData.value.countryCode = undefined
  }
}

/** 已有装柜记录 → 目的国家不能改（后端 PURCHASE_ORDER_COUNTRY_LOCKED 同口径；已装柜数 = 0 的行在柜里也可能有记录，所以装了就不能动） */
const countryLocked = computed(
  () => formType.value === 'update' && formData.value.items.some((item) => (item.loadedQty || 0) > 0)
)
const countryPlaceholder = computed(() => (formData.value.projectId ? '请选择目的国家' : '先选项目；没选项目时列全部国家'))
const countryNoDataText = computed(() =>
  formData.value.projectId && !countryOptions.value.length ? '这个项目还没有配涉及国家，去项目页补' : '没有可选的国家'
)
/** 查看态显示国家名（字典没同步到时退回国家码） */
const countryText = (code?: string | null) => {
  if (!code) return '-'
  return allCountryOptions().find((dict) => dict.value === code)?.label || code
}

/** 店铺下拉只列该项目的店铺（没选项目时列全部） */
const shopFilter = (shop: JscArchiveVO) =>
  !formData.value.projectId || shop.projectId === formData.value.projectId

/** 行上选了 SKU：带出单件体积、毛重；新建且单头还没选供应商 → 把这个 SKU 的默认供应商带到单头（以第一行为准） */
const onProductChange = async (row: OrderItem, record: JscArchiveVO | undefined) => {
  if (!record?.id) {
    row.productSku = undefined
    row.productName = undefined
    row.unitVolume = null
    row.grossWeight = null
    row.productSuppliers = undefined
    return
  }
  const product = await ProductApi.getProduct(record.id)
  row.productSku = product.sku
  row.productName = product.name
  row.unitVolume = product.unitVolume ?? null
  row.grossWeight = product.grossWeight ?? null
  // 这个 SKU 能供的供应商（子表，按录入顺序）：显示在单价下面给采购看；不锁定、不校验
  row.productSuppliers = product.suppliers || []
  // v1.32：结算方式在单头，由选供应商那一步带出；这里不再逐行给默认值
  if (formType.value === 'create' && !formData.value.supplierId && product.supplierId) {
    await loadSupplier(product.supplierId, true)
  }
  // 单价空着 → 带出单头供应商那家的参考价（没有就取默认那家；都没有不带），采购可改
  if (row.price == null && row.productSuppliers.length) {
    const hit =
      row.productSuppliers.find((rel) => rel.supplierId === formData.value.supplierId) ||
      row.productSuppliers.find((rel) => rel.isDefault)
    if (hit?.refPrice != null) row.price = hit.refPrice
  }
}

const addItem = () => {
  formData.value.items.push(defaultItem())
}

/** 来源字段点回补货申请 */
const goReplenish = () => {
  router.push({ path: '/jsc/operation/replenish', query: { id: String(formData.value.replenishId) } })
}

/** 打开弹窗 */
const open = async (type: FormType, id?: number) => {
  formType.value = type
  dialogTitle.value = type === 'create' ? '新建采购单' : type === 'update' ? '编辑采购单' : '采购单'
  submitting.value = false
  currentSupplier.value = undefined
  depositBalance.value = undefined
  taxRefundRisk.value = false
  taxTouched.value = false
  paymentTouched.value = false
  settleTouched.value = false
  resetForm()
  dialogVisible.value = true
  // v1.31：判断"这家供应商一个 SKU 都没登记"要看全部商品；接口报错不影响表单（下拉自己还会再取一次）
  loadProductOptions().catch(() => {})
  if (id) {
    formLoading.value = true
    try {
      const data = await PurchaseOrderApi.getPurchaseOrder(id)
      formData.value = {
        ...data,
        taxPercent: data.taxPercent ?? undefined,
        paymentDays: data.paymentDays ?? undefined,
        settleMethod: data.settleMethod ?? undefined,
        remark: data.remark || undefined,
        items: (data.items || []).map((item) => ({ ...item }))
      }
      // 编辑已有单：行上的 SKU 是带出来的、没人手选 → 供货清单要在这里补上，否则会被误判成"这家不供"（2026-12-11）
      // 商品列表可能比订单数据早到（loadProductOptions 里也补了一次）→ 两个到达点各补一次，后到的生效
      fillRowSuppliers()
      if (data.supplierId) {
        await loadSupplier(data.supplierId, false)
      }
      // 回填后按档案上的项目收窄国家下拉；不清已选（老单的国家可能不在项目里，要能回显，保存时后端拦）
      await narrowCountryOptions(data.projectId, false)
      closeGuard.reset()
    } finally {
      formLoading.value = false
    }
  }
}
defineExpose({ open })

const emit = defineEmits(['success'])

/** 组装接口入参（只带任务书 §3.3 列的字段；草稿保存时可空的字段传 null；目的国家不传 null——草稿也必填） */
const buildPayload = (isUpdate: boolean) => {
  const { supplierId, projectId, shopId, countryCode, taxPercent, paymentDays, settleMethod, remark, items } = formData.value
  const empty = isUpdate ? null : undefined
  return {
    supplierId: supplierId ?? empty,
    projectId: projectId!,
    shopId: shopId ?? empty,
    countryCode: countryCode!,
    taxPercent: taxPercent ?? empty,
    paymentDays: paymentDays ?? empty,
    settleMethod: settleMethod ?? empty,
    remark: remark || undefined,
    items: items.map((row) => ({
      id: row.id,
      productId: row.productId!,
      qty: row.qty!,
      price: row.price ?? empty,
      demandMonth: row.demandMonth ?? empty,
      remark: row.remark || undefined
    }))
  }
}

/** 保存（submit = 草稿点【提交】：先按完整必填校验、保存，再提交） */
const submitForm = async (submit: boolean) => {
  submitting.value = submit
  await nextTick()
  const valid = await formRef.value.validate().catch(() => false)
  submitting.value = false
  if (!valid) return
  if (!formData.value.items.length) {
    message.warning('请至少添加一行 SKU')
    return
  }
  // v1.31：行上的 SKU 不是单头供应商登记供的 → 前端先拦一次（后端同口径硬拦，接口直调也挡得住）
  if (formData.value.supplierId != null) {
    const bad = formData.value.items.find((row) => rowSupplierMismatch(row, formData.value.supplierId))
    if (bad) {
      message.warning(`第 ${formData.value.items.indexOf(bad) + 1} 行 ${bad.productSku || ''} 不是 ${supplierLabel.value} 供的，请换 SKU 或删掉这行`)
      return
    }
  }
  // 单头是买单 → 保存前弹一次合规提示，点“知道了”关闭，照常保存（v1.32：整张单一个结算方式）
  if (formData.value.settleMethod === JscSettleMethodEnum.BUYOUT) {
    try {
      await ElMessageBox.alert('2025-10 起买单出口监管收紧，建议咨询财税顾问', '合规提醒', {
        confirmButtonText: '知道了',
        type: 'warning'
      })
    } catch {
      return
    }
  }
  formLoading.value = true
  try {
    let id = formData.value.id
    if (formType.value === 'create') {
      id = await PurchaseOrderApi.createPurchaseOrder(buildPayload(false) as Parameters<typeof PurchaseOrderApi.createPurchaseOrder>[0])
      message.success('新建成功')
    } else {
      id = formData.value.id!
      await PurchaseOrderApi.updatePurchaseOrder({ id, ...buildPayload(true) })
      message.success('保存成功')
    }
    if (submit) {
      await PurchaseOrderApi.submitPurchaseOrder(id)
      message.success('已提交')
    }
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
