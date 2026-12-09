<template>
  <!-- 提交选品（表单弹窗 860px，标签在上方）：品名、项目、分类、长宽高必填；店铺、两个价、比率、附件可空 -->
  <Dialog
    v-model="dialogVisible"
    :title="dialogTitle"
    width="860px"
    :before-close="closeGuard.beforeClose"
  >
    <el-form
      ref="formRef"
      v-loading="formLoading"
      :model="formData"
      :rules="formRules"
      label-position="top"
      class="sel-form"
    >
      <el-row :gutter="16">
        <el-col :span="24">
          <el-form-item label="品名" prop="name">
            <el-input v-model="formData.name" placeholder="请输入品名" maxlength="200" />
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="项目" prop="projectId">
            <!-- v1.23：能选的项目只有 1 个 → 打开弹窗自动带出（open() 里 reload 后判，见 autoSelectSingleProject） -->
            <ArchiveSelect ref="projectSelectRef" archive="project" v-model="formData.projectId" />
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="分类" prop="categoryId">
            <!-- 树选，只能选叶子；下拉旁的 +新建 归运营主管（持 jsc:category:create） -->
            <ArchiveSelect archive="category" v-model="formData.categoryId" plus-new />
          </el-form-item>
        </el-col>
        <!-- 目标店铺（v1.4）：选填；选了才能定「国家 + 平台」自动算利润。
             v1.23：只列所选项目下、绑定运营员工是提交人本人的店；不自动填（选填，选不选他自己定） -->
        <el-col :span="8">
          <el-form-item label="目标店铺（选填）" prop="shopId">
            <ArchiveSelect
              v-model="formData.shopId"
              archive="shop"
              :filter="myShopFilter"
              :placeholder="shopPlaceholder"
              :no-data-text="shopNoDataText"
              :disabled="!formData.projectId"
              clearable
              @change="onShopSelected"
            />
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
              @change="scheduleCalc"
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
              @change="scheduleCalc"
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
              @change="scheduleCalc"
            />
          </el-form-item>
        </el-col>
        <!-- 外箱尺寸（v1.1）：开关一行，4 项一行；组件自带 form-item，外面不再套 -->
        <el-col :span="24">
          <OuterPackFields :model="formData" :span="6" :show-hint="false" />
        </el-col>

        <!-- 利润核算（v1.4）：店铺 + 长宽高 + 两个价填齐 → 当场算；没配参数黄色提示回退手填；改了自动算的数标手填 -->
        <el-col :span="24">
          <div class="profit-card">
            <div class="profit-head">
              <span class="profit-title">利润核算</span>
              <span v-if="profit.state.value === 'auto'" class="profit-tag profit-tag-auto"
                >自动算</span
              >
              <span
                v-else-if="profit.state.value === 'overridden'"
                class="profit-tag profit-tag-manual"
                >手填（已改自动算的数）</span
              >
              <span v-else-if="profit.state.value === 'manual'" class="profit-tag profit-tag-manual"
                >手填</span
              >
              <span v-else class="profit-tag profit-tag-idle">未算</span>
              <span class="profit-site">
                <template v-if="selectedShop">
                  {{ countryLabel(selectedShop.countryCode) }} ·
                  {{ platformLabel(selectedShop.platformCode) }}
                  <span v-if="profit.result.value?.exchangeRate != null" class="text-gray-400"
                    >· 1 {{ siteCurrency }} = {{ profit.result.value.exchangeRate }} 元</span
                  >
                </template>
                <span v-else class="text-gray-400">未选店铺</span>
              </span>
            </div>
            <div class="profit-hint">
              {{ profitHint }}
            </div>
            <el-alert
              v-if="profit.state.value === 'manual' && profit.manualReason.value"
              :title="profit.manualReason.value"
              type="warning"
              :closable="false"
              show-icon
              class="!mb-12px"
            />
            <el-row :gutter="16">
              <el-col :span="12">
                <el-form-item label="采购到仓价（元，人民币）" prop="refPurchasePrice">
                  <el-input-number
                    v-model="formData.refPurchasePrice"
                    :min="0"
                    :precision="2"
                    :controls="false"
                    placeholder="选填，运营自己估"
                    class="!w-1/1"
                    @change="scheduleCalc"
                  />
                </el-form-item>
              </el-col>
              <el-col :span="12">
                <el-form-item
                  :label="siteCurrency ? `预计售价（${siteCurrency}）` : '预计售价（站点币种）'"
                  prop="estSalePrice"
                >
                  <el-input-number
                    v-model="formData.estSalePrice"
                    :min="0"
                    :precision="2"
                    :controls="false"
                    placeholder="选填"
                    class="!w-1/1"
                    @change="scheduleCalc"
                  />
                </el-form-item>
              </el-col>
              <el-col :span="12">
                <el-form-item label="毛利率（%）" prop="grossMargin">
                  <el-input-number
                    v-model="formData.grossMargin"
                    :precision="2"
                    :controls="false"
                    :placeholder="profit.state.value === 'auto' ? '' : '选填，百分数，如 35 = 35%'"
                    class="!w-1/1"
                    @change="onResultChange"
                  />
                </el-form-item>
              </el-col>
              <el-col :span="12">
                <el-form-item label="资金回报率（%）" prop="roi">
                  <el-input-number
                    v-model="formData.roi"
                    :precision="2"
                    :controls="false"
                    :placeholder="profit.state.value === 'auto' ? '' : '选填，百分数，如 35 = 35%'"
                    class="!w-1/1"
                    @change="onResultChange"
                  />
                </el-form-item>
              </el-col>
            </el-row>
            <!-- 明细：自动算出来才有；运营改了数也留着做参照。两列紧凑表，照设计图 -->
            <div
              v-if="profit.showResult.value && profit.result.value?.calcDetail"
              class="profit-detail"
            >
              <div class="profit-detail-title">核算明细（{{ siteCurrency }}）</div>
              <div class="profit-detail-grid">
                <div class="profit-detail-col">
                  <div class="profit-detail-row">
                    <span>单件体积</span
                    ><span>{{ fmt(profit.result.value.calcDetail.volume, 6) }} m³</span>
                  </div>
                  <div class="profit-detail-row">
                    <span>到仓成本</span
                    ><span
                      >{{ fmt(profit.result.value.calcDetail.arrivalCostLocal, 2) }}
                      {{ siteCurrency }}
                      <span class="text-gray-400"
                        >（{{ fmt(profit.result.value.calcDetail.arrivalCostCny, 2) }} 元）</span
                      ></span
                    >
                  </div>
                  <div class="profit-detail-row">
                    <span
                      >广告费
                      <span class="text-gray-400"
                        >{{ fmtTrim(profit.result.value.profitParams?.adRate) }}%</span
                      ></span
                    ><span>{{ fmt(profit.result.value.calcDetail.adFee, 2) }}</span>
                  </div>
                  <div class="profit-detail-row">
                    <span
                      >平台佣金
                      <span class="text-gray-400"
                        >{{ fmtTrim(profit.result.value.profitParams?.commissionRate) }}%</span
                      ></span
                    ><span>{{ fmt(profit.result.value.calcDetail.commission, 2) }}</span>
                  </div>
                  <div class="profit-detail-row">
                    <span
                      >税
                      <span class="text-gray-400"
                        >{{ fmtTrim(profit.result.value.profitParams?.taxRate) }}%</span
                      ></span
                    ><span>{{ fmt(profit.result.value.calcDetail.taxFee, 2) }}</span>
                  </div>
                  <div class="profit-detail-row">
                    <span>每件扣费</span
                    ><span>{{ fmt(profit.result.value.calcDetail.perItemFee, 2) }}</span>
                  </div>
                </div>
                <div class="profit-detail-col profit-detail-col-right">
                  <div class="profit-detail-row">
                    <span>头程费用</span
                    ><span>{{ fmt(profit.result.value.calcDetail.headFreight, 2) }} 元</span>
                  </div>
                  <div class="profit-detail-row">
                    <span>发货费用</span
                    ><span>{{ fmt(profit.result.value.calcDetail.shipFee, 2) }}</span>
                  </div>
                  <div class="profit-detail-row">
                    <span
                      >货损
                      <span class="text-gray-400"
                        >{{ fmtTrim(profit.result.value.profitParams?.lossRate) }}%</span
                      ></span
                    ><span>{{ fmt(profit.result.value.calcDetail.lossFee, 2) }}</span>
                  </div>
                  <div class="profit-detail-row">
                    <span
                      >达人佣金
                      <span class="text-gray-400"
                        >{{ fmtTrim(profit.result.value.profitParams?.creatorRate) }}%</span
                      ></span
                    ><span>{{ fmt(profit.result.value.calcDetail.creatorFee, 2) }}</span>
                  </div>
                  <div class="profit-detail-row">
                    <span
                      >SFP 服务费
                      <span class="text-gray-400"
                        >{{ fmtTrim(profit.result.value.profitParams?.sfpRate) }}%</span
                      ></span
                    ><span>{{ fmt(profit.result.value.calcDetail.sfpFee, 2) }}</span>
                  </div>
                </div>
              </div>
              <div class="profit-gross">
                <span>毛利</span>
                <span
                  >{{ fmt(profit.result.value.calcDetail.grossProfit, 2) }} {{ siteCurrency }}</span
                >
              </div>
            </div>
          </div>
        </el-col>
        <el-col :span="24">
          <el-form-item label="利润核算表（选填）" prop="profitFileUrl">
            <UploadFile
              v-model="formData.profitFileUrl"
              :limit="1"
              :file-type="['xls', 'xlsx']"
              :is-show-tip="false"
            />
            <div class="w-full text-12px leading-18px text-gray-400"
              >Excel 附件；系统不解析，只存档</div
            >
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
import * as BaseParamApi from '@/api/jsc/basedata/base-param'
import * as ShopApi from '@/api/jsc/basedata/shop'
import type { JscShopVO } from '@/api/jsc/basedata/shop'
import { DICT_TYPE, getDictLabel } from '@/utils/dict'
import { hasPermission } from '@/directives/permission/hasPermi'
import { useUserStore } from '@/store/modules/user'
import OuterPackFields from '@/views/jsc/components/OuterPackFields.vue'
import ArchiveSelect from '@/views/jsc/components/ArchiveSelect.vue'
import { useDirtyClose } from '@/views/jsc/components/useDirtyClose'
import { useProfitCalc } from './useProfitCalc'

/** 提交选品弹窗。保存后状态由后端定：待主管审批 / 待采购审批 / 自审通过直接已通过 */
defineOptions({ name: 'JscSelectionForm' })

const message = useMessage()

/** v1.23：目标店铺只列绑定运营员工是提交人本人的店 → 拿当前登录人编号比对 */
const currentUserId = useUserStore().getUser.id
const projectSelectRef = ref<InstanceType<typeof ArchiveSelect>>()

const dialogVisible = ref(false)
const dialogTitle = ref('提交选品')
/** 编辑模式：open(id) 传了 id = 改这条选品记录（审批前，提交人本人） */
const editId = ref<number | undefined>(undefined)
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
  shopId?: number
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
  shopId: undefined,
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

// ---------- 利润核算（v1.4） ----------
/** 选中的店铺（从下拉选项里捞出来拿国家 / 平台 / 币种）；项目换了就清掉 */
const selectedShop = ref<JscShopVO | null>(null)
/**
 * 店铺币种（v1.6 修）：自动算的 currency 只在 AUTO 分支有值（后端 manual 分支不回 currency，已核
 * JscProfitCalcService#manual），所以手填模式下要单独问一次利润参数接口拿币种。
 * 没配参数的站点回 configured=false、currency 空 → 标签退回「预计售价（站点币种）」，不报错。
 *
 * v1.20 修（Taro 12-08 截图：运营员工选店铺弹「没有访问权限」）：`/jsc/base-param/profit-param/get`
 * 要 `jsc:profit-param:query`，运营员工没有 → 403 → 芋道拦截器先弹红通知，try/catch 拦不住。
 * 没权限就不调，标签退回「站点币种」；利润自动算走 `calc-profit`（只要 selection:submit），不受影响。
 */
const canReadProfitParam = hasPermission(['jsc:profit-param:query'])
// v1.22：读店铺详情 /jsc/shop/get 要 jsc:shop:query（12-04 误收过，运营员工点【编辑】一开弹窗就弹「没有该操作权限」）。
// 没权限时退回 list-simple（登录即可、按项目隔离）按 id 找同一条，标签照常显示国家 / 平台，不弹红
const canReadShop = hasPermission(['jsc:shop:query'])
const shopCurrency = ref('')
const siteCurrency = computed(() => profit.result.value?.currency || shopCurrency.value || '')

const profit = useProfitCalc({
  calc: SelectionApi.calcProfit,
  onAuto: (grossMargin, roi) => {
    formData.value.grossMargin = grossMargin
    formData.value.roi = roi
  }
})

/** 输入变了 300ms 内没再变才调接口（填长宽高时不会每敲一下打一次） */
let calcTimer: ReturnType<typeof setTimeout> | null = null
const scheduleCalc = () => {
  if (calcTimer) clearTimeout(calcTimer)
  calcTimer = setTimeout(() => {
    profit.run({ ...formData.value })
  }, 300)
}

const onResultChange = () => {
  profit.syncFields(formData.value.grossMargin ?? null, formData.value.roi ?? null)
}

/** 项目改了：店铺要重选（只列本项目的店铺）。编辑回填期间不触发（projectId / shopId 是一起回填的） */
const restoring = ref(false)
watch(
  () => formData.value.projectId,
  () => {
    if (restoring.value) return
    if (formData.value.shopId) {
      formData.value.shopId = undefined
      profit.reset()
    }
  }
)

// ---------- v1.23：项目只有一个可选时自动带出；店铺只列本人名下的店 ----------
/** 编辑回填期间记下记录里的店铺编号，下面的过滤放它进选项 */
const editingShopId = ref<number | undefined>(undefined)
/**
 * 店铺下拉的过滤：所选项目下 + 绑定运营员工是当前登录人。
 * 没选项目时下拉是 disabled 的，这里返回什么都不会展示，照旧放行（保持和 v1.20 一样的写法）。
 * 编辑回填的店可能不在本人名下（老数据 / 别人代提的记录）—— el-select 的值不在选项里时只会显示一个数字 id，
 * 所以把"记录里已选中的那条"也放进选项；利润核算卡片的 国家 · 平台 标签另由 selectedShop 显示，不依赖这里。
 */
const myShopFilter = (item: JscShopVO) => {
  if (!formData.value.projectId) return true
  if (item.projectId !== formData.value.projectId) return false
  // 编辑回填：记录里已有的店照常留在选项里（否则 el-select 只显示一个数字 id）
  if (editingShopId.value && item.id === editingShopId.value) return true
  return item.operatorUserId === currentUserId
}

const shopPlaceholder = computed(() => {
  if (!formData.value.projectId) return '先选项目'
  return '选填，选了自动算利润'
})
/** 名下没有店时下拉里的一句话（下拉点开是空的，得说清楚为什么） */
const shopNoDataText = computed(() =>
  currentUserId ? '你名下还没有店铺，请联系主管在「店铺」页绑定' : '没有可选的店铺'
)

/**
 * 项目能选的只有 1 个 → 自动带出（v1.23，Taro 定）。
 * 只在"新建 + 当前没选 + 恰好 1 项"时生效：编辑模式照记录回填；2 个及以上照旧手选；0 项不动（必填校验会拦）。
 * 时序（12-09 探针实证）：弹窗内容每次打开都是重新挂载的，open() 里这一刻 projectSelectRef 还没绑上，
 * 要先 nextTick；ArchiveSelect 自己 onMounted 会取一次项目列表，等它那次（whenLoaded）就够，不另打接口。
 */
const autoSelectSingleProject = async () => {
  if (editId.value != null) return
  await nextTick()
  const select = projectSelectRef.value
  if (!select) return
  await select.whenLoaded
  // 等接口的这几百毫秒里用户可能已经手选了 / 关了弹窗：有人动过就不抢
  if (!dialogVisible.value || formData.value.projectId || editId.value != null) return
  if (select.getOptionCount() !== 1) return
  const firstId = select.getFirstOptionId()
  if (firstId != null) {
    formData.value.projectId = firstId
    // 带出是系统干的，不算"用户填过"：重新记快照，否则他什么都没填点关闭也会问"不会保存？"
    closeGuard.reset()
  }
}

/** ArchiveSelect 的 change 直接吐整条记录（含国家 / 平台），不用再查 */
const onShopSelected = async (record: Record<string, any> | undefined) => {
  selectedShop.value = (record as JscShopVO | undefined) ?? null
  // v1.6 修：选完店铺先问一次站点参数拿币种（手填模式下标签也能带出币种）；接口失败不卡手填流程
  shopCurrency.value = ''
  const shop = selectedShop.value
  if (canReadProfitParam && shop && formData.value.projectId && shop.countryCode && shop.platformCode) {
    try {
      const param = await BaseParamApi.getProfitParam({
        projectId: formData.value.projectId,
        countryCode: shop.countryCode,
        platformCode: shop.platformCode
      })
      shopCurrency.value = param.currency || ''
    } catch {
      // 拿不到币种就退回「预计售价（站点币种）」，不报错
    }
  }
  scheduleCalc()
}

const countryLabel = (code?: string) => getDictLabel(DICT_TYPE.JSC_COUNTRY, code) || code || '-'
const platformLabel = (code?: string) => getDictLabel(DICT_TYPE.JSC_PLATFORM, code) || code || '-'
const fmt = (v?: number | null, digits = 2) =>
  v == null
    ? '-'
    : Number(v)
        .toFixed(digits)
        .replace(/\.?0+$/, (m) => (m.startsWith('.') ? '' : m))
/** 比例：去尾零（10.00 → 10，9.50 → 9.5） */
const fmtTrim = (v?: number | null) => (v == null ? '-' : String(Number(Number(v).toFixed(2))))

/** 卡片下面那行灰字：按状态说清楚现在是什么情况、下一步做什么 */
const profitHint = computed(() => {
  const st = profit.state.value
  if (st === 'auto') return '已按上面站点的参数算出，结果直接提交。'
  if (st === 'overridden') return '你改了自动算出来的数，提交时按你改的算。'
  if (st === 'manual') return '没配参数的站点要手填：填 Excel 算好的毛利率和回报率，附件照传。'
  if (formData.value.shopId) return '填齐长宽高和两个价后自动算，不用点按钮。'
  return '选了目标店铺、填齐长宽高和两个价，毛利率和回报率自动算；不选店铺就手填。'
})

/**
 * 编辑回填用：按 id 拿一条店铺记录，给「利润核算」标签显示 国家 · 平台 · 汇率。
 * v1.22：有 jsc:shop:query 走详情接口；没有就退回 list-simple（登录即可、已按可见项目过滤）里按 id 找。
 * 两步都拿不到（店铺被停用 / 不在自己可见项目）就只显示店铺名，不报错不挡编辑。
 */
const loadShopForEdit = async (shopId: number) => {
  let shop: JscShopVO | undefined
  try {
    if (canReadShop) {
      shop = await ShopApi.getShop(shopId)
    } else {
      const list = await ShopApi.getSimpleShopList()
      shop = list.find((item) => item.id === shopId)
    }
  } catch {
    // 拿不到店铺记录不挡编辑，标签退回「未选店铺」
  }
  selectedShop.value = shop ?? null
  // v1.20：没 jsc:profit-param:query 不调参数接口（运营员工），标签退回「站点币种」
  if (canReadProfitParam && shop?.countryCode && shop.platformCode && formData.value.projectId) {
    try {
      const param = await BaseParamApi.getProfitParam({
        projectId: formData.value.projectId,
        countryCode: shop.countryCode,
        platformCode: shop.platformCode
      })
      shopCurrency.value = param.currency || ''
    } catch {
      // 拿不到币种就用「预计售价（站点币种）」，不报错
    }
  }
}

/** 打开弹窗：不传 id = 新建提交；传 id = 编辑选品记录（回填后重算一次利润，不解析 paramSnapshot） */
const open = async (id?: number) => {
  editId.value = id
  dialogTitle.value = id == null ? '提交选品' : '编辑选品记录'
  dialogVisible.value = true
  resetForm()
  // v1.23：新建时能选的项目只有 1 个 → 自动带出（不 await：不想让弹窗转圈等接口，带出是静默的）
  if (id == null) {
    autoSelectSingleProject()
    return
  }
  formLoading.value = true
  restoring.value = true
  try {
    const data = await SelectionApi.getSelection(id)
    formData.value = {
      projectId: data.projectId,
      name: data.name,
      categoryId: data.categoryId,
      length: data.length ?? undefined,
      width: data.width ?? undefined,
      height: data.height ?? undefined,
      hasOuterPack: data.hasOuterPack ?? undefined,
      boxLength: data.boxLength ?? undefined,
      boxWidth: data.boxWidth ?? undefined,
      boxHeight: data.boxHeight ?? undefined,
      boxGrossWeight: data.boxGrossWeight ?? undefined,
      shopId: data.shopId ?? undefined,
      refPurchasePrice: data.refPurchasePrice ?? undefined,
      estSalePrice: data.estSalePrice ?? undefined,
      grossMargin: data.grossMargin ?? undefined,
      roi: data.roi ?? undefined,
      profitFileUrl: data.profitFileUrl || ''
    }
    // v1.23：记录里的店铺照常留在下拉选项里（即使不在本人名下），否则 el-select 只显示一个数字 id
    editingShopId.value = formData.value.shopId
    closeGuard.reset()
    // 编辑时店铺标签（国家 · 平台 · 汇率）要显示：按 shopId 捞店铺记录（失败不挡编辑）
    if (formData.value.shopId) {
      loadShopForEdit(formData.value.shopId)
    }
    // 编辑回填：记录里的毛利率 / 回报率已在框里；有店铺就重算一次让「利润核算」明细区显出来。
    // 手填（MANUAL / 没店铺）时不跑接口，明细不显是对的（记录里也只有两个率有值）。
    if (formData.value.shopId) {
      scheduleCalc()
    }
  } finally {
    restoring.value = false
    formLoading.value = false
  }
}
defineExpose({ open })

const emit = defineEmits(['success'])
const submitForm = async () => {
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return
  formLoading.value = true
  try {
    const payload = {
      projectId: formData.value.projectId!,
      name: formData.value.name,
      categoryId: formData.value.categoryId!,
      length: formData.value.length!,
      width: formData.value.width!,
      height: formData.value.height!,
      // 外箱：开关没动过（undefined）不传；填了数就传
      hasOuterPack: formData.value.hasOuterPack ?? undefined,
      boxLength:
        formData.value.hasOuterPack === false ? undefined : (formData.value.boxLength ?? undefined),
      boxWidth:
        formData.value.hasOuterPack === false ? undefined : (formData.value.boxWidth ?? undefined),
      boxHeight:
        formData.value.hasOuterPack === false ? undefined : (formData.value.boxHeight ?? undefined),
      boxGrossWeight:
        formData.value.hasOuterPack === false
          ? undefined
          : (formData.value.boxGrossWeight ?? undefined),
      shopId: formData.value.shopId ?? undefined,
      refPurchasePrice: formData.value.refPurchasePrice ?? undefined,
      estSalePrice: formData.value.estSalePrice ?? undefined,
      // 自动算 & 没改 → 后端重算；否则照传入值存
      calcSource: profit.submitSource.value,
      grossMargin: formData.value.grossMargin ?? undefined,
      roi: formData.value.roi ?? undefined,
      profitFileUrl: formData.value.profitFileUrl || undefined
    }
    if (editId.value == null) {
      await SelectionApi.submitSelection(payload)
    } else {
      await SelectionApi.updateSelection({ ...payload, id: editId.value })
    }
    message.success(editId.value == null ? '提交成功' : '保存成功')
    dialogVisible.value = false
    emit('success')
  } finally {
    formLoading.value = false
  }
}

const resetForm = () => {
  formData.value = defaultFormData()
  editingShopId.value = undefined
  formRef.value?.clearValidate()
  closeGuard.reset()
  selectedShop.value = null
  shopCurrency.value = ''
  profit.reset()
}
</script>

<style lang="scss" scoped>
// 标签在上方：所有 el-form-item 间距统一，输入框宽度全等
.sel-form :deep(.el-form-item) {
  margin-bottom: 14px;
}

.sel-form :deep(.el-form-item__label) {
  padding-bottom: 4px !important;
  line-height: 22px;
  color: var(--el-text-color-regular);
}
// 卡片里的栅格不要左右内边距（卡片自己有 padding）
.profit-card :deep(.el-col) {
  padding-right: 0 !important;
  padding-left: 0 !important;
}

.profit-card :deep(.el-col + .el-col) {
  padding-left: 16px !important;
}

.profit-card {
  padding: 14px 16px 2px;
  margin: 4px 0 18px;
  background: var(--el-fill-color-lighter);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;
}

.profit-head {
  display: flex;
  align-items: center;
  gap: 8px;
}

.profit-title {
  font-weight: 600;
}

.profit-tag {
  padding: 0 6px;
  font-size: 12px;
  line-height: 20px;
  border-radius: 3px;
}

.profit-tag-auto {
  color: var(--el-color-success);
  background: var(--el-color-success-light-9);
}

.profit-tag-manual {
  color: var(--el-text-color-secondary);
  background: var(--el-fill-color);
}

.profit-tag-idle {
  color: var(--el-text-color-placeholder);
  background: var(--el-fill-color-lighter);
}

.profit-site {
  margin-left: auto;
  font-size: 12px;
  color: var(--el-text-color-regular);
  white-space: nowrap;
}

.profit-hint {
  margin: 4px 0 10px;
  font-size: 12px;
  line-height: 18px;
  color: var(--el-text-color-secondary);
}

.profit-detail {
  padding: 10px 14px;
  margin: 2px 0 12px;
  font-size: 12px;
  background: var(--el-bg-color);
  border-radius: 4px;
}

.profit-detail-title {
  margin-bottom: 8px;
  font-weight: 600;
  color: var(--el-text-color-regular);
}
// 两列「项 值 | 项 值」：每列内部项值靠近（项 auto、值紧跟、10px 间距），两列之间竖线 + 空隙
.profit-detail-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  column-gap: 24px;
  font-size: 12px;
  align-items: start;
}

.profit-detail-col {
  display: grid;
  row-gap: 0;
}

.profit-detail-row {
  display: grid;
  grid-template-columns: auto 1fr;
  column-gap: 10px;
  align-items: baseline;

  > span {
    line-height: 26px;
    white-space: nowrap;
  }

  > span:first-child {
    justify-self: start;
    color: var(--el-text-color-secondary);
  }

  > span:last-child {
    justify-self: start;
    font-variant-numeric: tabular-nums;
  }
}

.profit-detail-col-right {
  padding-left: 24px;
  border-left: 1px solid var(--el-border-color-lighter);
}

.profit-gross {
  display: flex;
  padding-top: 6px;
  margin-top: 6px;
  font-weight: 600;
  line-height: 26px;
  border-top: 1px solid var(--el-border-color-lighter);
  justify-content: space-between;
}
</style>
