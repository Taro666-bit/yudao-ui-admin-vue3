<template>
  <!-- 提交选品（表单弹窗 860px，标签在上方）：品名、项目、分类、长宽高必填；利润参数、两个价、比率、附件可空 -->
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
        <!-- 竞品链接（v1.37）：粘贴 → 【识别】→ 后端抓网页 + AI 辅助，直接填表不弹确认窗，不对的用户自己改 -->
        <el-col :span="24">
          <div class="competitor-card">
            <div class="competitor-head">
              <span class="competitor-title">竞品链接</span>
              <span class="competitor-sub">选填 · 粘贴竞品商品页链接，点【识别】自动填品名 / 主图 / 尺寸；识别不到的自己填</span>
            </div>
            <div class="competitor-row">
              <el-input
                v-model="formData.competitorUrl"
                placeholder="https://www.amazon.com/dp/… 或其他平台商品页地址"
                maxlength="1024"
                clearable
                class="competitor-input"
              />
              <el-button
                type="primary"
                plain
                :loading="parsing"
                :disabled="!formData.competitorUrl?.trim()"
                @click="handleParse"
                >识别</el-button
              >
            </div>
            <div v-if="parseHint" class="competitor-hint" :class="parseHintType">{{ parseHint }}</div>
          </div>
        </el-col>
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
        <!-- 利润参数（v1.24，选填）：直接选「国家 · 平台」站点，利润核算不再经过店铺。
             选项 = 所选项目涉及的国家 × 平台里已配好参数的；多个不默认选，人自己点；项目没配参数 → 空列表 + 提示 -->
        <el-col :span="8">
          <el-form-item label="利润参数（选填）" prop="countryCode">
            <el-select
              v-model="siteKey"
              :placeholder="sitePlaceholder"
              :no-data-text="siteNoDataText"
              :loading="siteLoading"
              :disabled="!formData.projectId"
              clearable
              class="!w-1/1"
              @change="onSiteChange"
            >
              <el-option
                v-for="s in siteOptions"
                :key="s.countryCode + '.' + s.platformCode"
                :label="`${s.countryName || s.countryCode} · ${s.platformName || s.platformCode}`"
                :value="s.countryCode + '.' + s.platformCode"
              />
            </el-select>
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

        <!-- 利润核算（v1.24）：利润参数 + 长宽高 + 两个价填齐 → 当场算；没配参数黄色提示回退手填；改了自动算的数标手填 -->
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
                <template v-if="selectedSiteLabel">
                  {{ selectedSiteLabel }}
                  <span v-if="profit.result.value?.exchangeRate != null" class="text-gray-400"
                    >· 1 {{ siteCurrency }} = {{ profit.result.value.exchangeRate }} 元</span
                  >
                </template>
                <span v-else class="text-gray-400">未选利润参数</span>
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
        <el-col :span="12">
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
        <!-- 商品主图（v1.37）三条来路：识别带出的远程图（预览、提交才落地）/ 手动上传 / 编辑时回显 -->
        <el-col :span="12">
          <el-form-item label="商品主图（选填）" prop="imageUrl">
            <div class="image-box">
              <!-- 识别带出的远程图：先预览，提交后由后端下载落地 -->
              <template v-if="isRemoteImage && formData.imageUrl">
                <div class="image-remote">
                  <el-image
                    :src="formData.imageUrl"
                    fit="contain"
                    :preview-src-list="[formData.imageUrl]"
                    class="image-img"
                  />
                  <span class="image-tag">识别图 · 提交后保存</span>
                  <el-button link type="danger" size="small" @click="formData.imageUrl = ''">移除</el-button>
                </div>
              </template>
              <!-- 本系统文件（手动上传 / 编辑回显）：用通用上传组件 -->
              <template v-else>
                <UploadFile
                  v-model="formData.imageUrl"
                  :limit="1"
                  :file-type="['jpg', 'jpeg', 'png', 'webp', 'gif']"
                  :file-size="5"
                  :is-show-tip="false"
                  directory="jsc/selection"
                />
              </template>
            </div>
            <div class="w-full text-12px leading-18px text-gray-400"
              >识别后自动带出；没填链接可以手动上传；点提交才保存到系统</div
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
import type { JscProfitSiteVO } from '@/api/jsc/operation/selection'
import { DICT_TYPE, getDictLabel } from '@/utils/dict'
import OuterPackFields from '@/views/jsc/components/OuterPackFields.vue'
import ArchiveSelect from '@/views/jsc/components/ArchiveSelect.vue'
import { useDirtyClose } from '@/views/jsc/components/useDirtyClose'
import { useProfitCalc } from './useProfitCalc'

/** 提交选品弹窗。保存后状态由后端定：待主管审批 / 待采购审批 / 待转商品 */
defineOptions({ name: 'JscSelectionForm' })

const message = useMessage()

const projectSelectRef = ref<InstanceType<typeof ArchiveSelect>>()

const dialogVisible = ref(false)
const dialogTitle = ref('提交选品')
/** 编辑模式：open(id) 传了 id = 改这条选品记录（审批前，提交人本人） */
const editId = ref<number | undefined>(undefined)
const formLoading = ref(false)
const formRef = ref()

/** 弹窗里的表单：字段和提交接口的入参一一对应（v1.24：核算站点 countryCode / platformCode 代替店铺） */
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
  countryCode?: string
  platformCode?: string
  refPurchasePrice?: number
  estSalePrice?: number
  grossMargin?: number
  roi?: number
  profitFileUrl: string
  /** 竞品链接（v1.37） */
  competitorUrl: string
  /** 商品主图（v1.37）：识别时是远程地址，手动上传 / 回显时是系统地址 */
  imageUrl: string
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
  countryCode: undefined,
  platformCode: undefined,
  refPurchasePrice: undefined,
  estSalePrice: undefined,
  grossMargin: undefined,
  roi: undefined,
  profitFileUrl: '',
  competitorUrl: '',
  imageUrl: ''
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

// ---------- 利润参数（v1.24：直接选站点，不经过店铺） ----------
/** 下拉的选项：所选项目涉及的国家 × 平台里已配好参数的站点 */
const siteOptions = ref<JscProfitSiteVO[]>([])
const siteLoading = ref(false)
/** 下拉绑定的值：「国家.平台」；空 = 没选（手填） */
const siteKey = ref<string>('')
/** 请求序号：换项目快时丢弃过期响应 */
let siteSeq = 0

/** 拉所选项目的利润参数站点；一个都没配 = 空列表（页面提示「还没配利润参数」） */
const loadSites = async (projectId?: number) => {
  const mySeq = ++siteSeq
  siteOptions.value = []
  if (!projectId) return
  siteLoading.value = true
  try {
    const list = await SelectionApi.getProfitSites(projectId)
    if (mySeq !== siteSeq) return
    siteOptions.value = list || []
  } catch {
    // 拿不到选项不挡提交（芋道拦截器已弹红）：按「没配参数」走，两个率手填
    if (mySeq === siteSeq) siteOptions.value = []
  } finally {
    if (mySeq === siteSeq) siteLoading.value = false
  }
}

const selectedSite = computed(() =>
  siteOptions.value.find((s) => s.countryCode === formData.value.countryCode && s.platformCode === formData.value.platformCode)
)
/** 卡片头部的「国家 · 平台」：优先下拉选项的字典名；编辑回填时站点可能已不在选项里（参数被删），退回字典名 */
const selectedSiteLabel = computed(() => {
  if (!formData.value.countryCode && !formData.value.platformCode) return ''
  const c = selectedSite.value?.countryName || countryLabel(formData.value.countryCode)
  const p = selectedSite.value?.platformName || platformLabel(formData.value.platformCode)
  return `${c} · ${p}`
})
/** 站点币种：自动算的 currency 只在 AUTO 分支有值，手填模式下从下拉选项带（选项里带 currency） */
const siteCurrency = computed(
  () => profit.result.value?.currency || selectedSite.value?.currency || ''
)

const sitePlaceholder = computed(() => {
  if (!formData.value.projectId) return '先选项目'
  if (siteLoading.value) return '加载中…'
  return '选填，选了自动算利润'
})
const siteNoDataText = computed(() => {
  if (!formData.value.projectId) return '请先选择项目'
  if (siteLoading.value) return '加载中…'
  return '该项目还没配利润参数，请手填或联系管理员'
})

/** 下拉选了 / 清了：同步到表单的两个字段，再触发重算 */
const onSiteChange = (val: string) => {
  if (!val) {
    formData.value.countryCode = undefined
    formData.value.platformCode = undefined
  } else {
    const [country, platform] = val.split('.')
    formData.value.countryCode = country
    formData.value.platformCode = platform
  }
  scheduleCalc()
}

// ---------- 利润核算 ----------
const profit = useProfitCalc({
  calc: SelectionApi.calcProfit,
  onAuto: (grossMargin, roi) => {
    formData.value.grossMargin = grossMargin
    formData.value.roi = roi
  }
})

/** 输入变了 300ms 内没再变才调接口（填长宽高时不会每敲一下打一次）；返回「等这次算完」的 Promise（编辑回填要等它） */
let calcTimer: ReturnType<typeof setTimeout> | null = null
let calcDone: (() => void) | null = null
const scheduleCalc = (): Promise<void> => {
  if (calcTimer) clearTimeout(calcTimer)
  if (calcDone) calcDone()
  return new Promise((resolve) => {
    calcDone = resolve
    calcTimer = setTimeout(async () => {
      await profit.run({ ...formData.value })
      calcTimer = null
      resolve()
    }, 300)
  })
}

const onResultChange = () => {
  profit.syncFields(formData.value.grossMargin ?? null, formData.value.roi ?? null)
}

/**
 * 项目变了：站点要重选（利润参数是按项目国家配的）。
 * 只在「人换项目」时清：oldVal 有值且和 newVal 不同。回填 / 自动带出（oldVal 为空）不动。
 * 不再用 restoring 标记——它是 v1.8 起的 bug 根源（watch 异步触发时 restoring 已被 finally 置回 false，把回填的站点清掉）。
 */
watch(
  () => formData.value.projectId,
  (newVal, oldVal) => {
    if (oldVal != null && newVal !== oldVal) {
      siteKey.value = ''
      formData.value.countryCode = undefined
      formData.value.platformCode = undefined
      profit.reset()
    }
    loadSites(newVal)
  }
)

/**
 * 项目能选的只有 1 个 → 自动带出（v1.23，Taro 定）。
 * 只在"新建 + 当前没选 + 恰好 1 项"时生效：编辑模式照记录回填；2 个及以上照旧手选；0 项不动（必填校验会拦）。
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

const countryLabel = (code?: string) => (code ? getDictLabel(DICT_TYPE.JSC_COUNTRY, code) || code : '')
const platformLabel = (code?: string) => (code ? getDictLabel(DICT_TYPE.JSC_PLATFORM, code) || code : '')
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
  if (formData.value.countryCode) return '填齐长宽高和两个价后自动算，不用点按钮。'
  return '选了利润参数、填齐长宽高和两个价，毛利率和回报率自动算；不选就手填。'
})

/** 打开弹窗：不传 id = 新建提交；传 id = 编辑选品记录（回填后重算一次利润，不解析 paramSnapshot） */
const open = async (id?: number) => {
  editId.value = id
  dialogTitle.value = id == null ? '提交选品' : '编辑选品记录'
  dialogVisible.value = true
  resetForm()
  if (id == null) {
    // v1.23：新建时能选的项目只有 1 个 → 自动带出（不 await：不想让弹窗转圈等接口，带出是静默的）
    autoSelectSingleProject()
    return
  }
  formLoading.value = true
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
      countryCode: data.countryCode ?? undefined,
      platformCode: data.platformCode ?? undefined,
      refPurchasePrice: data.refPurchasePrice ?? undefined,
      estSalePrice: data.estSalePrice ?? undefined,
      grossMargin: data.grossMargin ?? undefined,
      roi: data.roi ?? undefined,
      profitFileUrl: data.profitFileUrl || '',
      competitorUrl: data.competitorUrl || '',
      imageUrl: data.imageUrl || ''
    }
    siteKey.value =
      data.countryCode && data.platformCode ? `${data.countryCode}.${data.platformCode}` : ''
    // 先把下拉选项拉回来（watch 里 loadSites 已发，这里等它完成再重算——重算要用 formData，不依赖选项，所以不等也行；
    // 但「没动字段点取消不弹确认」要等重算，否则 closeGuard 快照拍在重算回填之前）
    await scheduleCalc()
    // 重算回了 / 算不了都到了稳态：现在拍快照，之后人不动字段点取消就不会弹「不会保存」
    closeGuard.reset()
  } finally {
    formLoading.value = false
  }
}
defineExpose({ open })

const emit = defineEmits(['success'])
// ---------- 竞品链接识别（v1.37） ----------
const parsing = ref(false)
const parseHint = ref('')
const parseHintType = ref<'ok' | 'warn'>('ok')
/**
 * 是不是识别带出的远程图（还没落地）。和后端 JscSelectionImageService.isLocal 同一口径：
 * 本机地址（127.0.0.1 / localhost / devctl.cc）= 已在系统内（手动上传 / 编辑回显），其余 = 远程图。
 */
const isRemoteImage = computed(() => {
  const u = formData.value.imageUrl
  if (!u) return false
  const local = /^https?:\/\/(127\.0\.0\.1|localhost|devctl\.cc)([:\/]|$)/.test(u)
  return !local
})

/** 点【识别】：直接把结果填进表单，不弹确认窗；识别不到的字段留空让用户手填 */
const handleParse = async () => {
  const url = formData.value.competitorUrl?.trim()
  if (!url) return
  parsing.value = true
  parseHint.value = ''
  try {
    const r = await SelectionApi.parseCompetitor(url)
    const filled: string[] = []
    const missed: string[] = []
    if (r.name) {
      formData.value.name = r.name
      filled.push('品名')
    } else missed.push('品名')
    if (r.imageUrl) {
      formData.value.imageUrl = r.imageUrl
      filled.push('主图')
    }
    if (r.length != null && r.width != null && r.height != null) {
      formData.value.length = r.length
      formData.value.width = r.width
      formData.value.height = r.height
      filled.push('尺寸')
    } else missed.push('尺寸')
    // 价格只做提示，不自动填：参考采购价是人民币到仓价、预计售价是站点币种，和竞品页的价不是一个口径
    const priceTip =
      r.price != null ? `；页面价 ${r.currency ?? ''} ${r.price}（口径不同，没自动填）` : ''
    if (filled.length) {
      parseHintType.value = 'ok'
      parseHint.value = `已识别：${filled.join(' / ')}${priceTip}${missed.length ? `；没识别到：${missed.join(' / ')}，请手填` : ''}`
    } else {
      parseHintType.value = 'warn'
      parseHint.value = `没识别到内容（来源 ${r.source ?? 'NONE'}），请手填${priceTip}`
    }
    closeGuard.reset()
  } catch (e: any) {
    parseHintType.value = 'warn'
    parseHint.value = `识别失败：${e?.msg || e?.message || '网络或服务异常'}，请手填`
  } finally {
    parsing.value = false
  }
}

const submitForm = async () => {
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return
  formLoading.value = true
  try {
    const payload: SelectionApi.JscSelectionSaveReqVO = {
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
      // v1.24：核算站点代替店铺；来路由后端比对两个率决定，calcSource 不再传
      countryCode: formData.value.countryCode,
      platformCode: formData.value.platformCode,
      refPurchasePrice: formData.value.refPurchasePrice ?? undefined,
      estSalePrice: formData.value.estSalePrice ?? undefined,
      grossMargin: formData.value.grossMargin ?? undefined,
      roi: formData.value.roi ?? undefined,
      profitFileUrl: formData.value.profitFileUrl || undefined,
      // v1.37：竞品链接 + 主图（远程地址后端提交时下载落地；系统地址原样存）
      competitorUrl: formData.value.competitorUrl?.trim() || undefined,
      imageUrl: formData.value.imageUrl?.trim() || undefined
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
  siteSeq++
  siteOptions.value = []
  siteLoading.value = false
  siteKey.value = ''
  formData.value = defaultFormData()
  formRef.value?.clearValidate()
  closeGuard.reset()
  profit.reset()
}
</script>

<style lang="scss" scoped>
// 竞品链接卡片（v1.37）
.competitor-card {
  margin-bottom: 18px;
  padding: 12px 16px;
  border: 1px dashed var(--el-border-color);
  border-radius: 6px;
  background: var(--el-fill-color-lighter);
}
.competitor-head {
  display: flex;
  align-items: baseline;
  gap: 10px;
  margin-bottom: 8px;
}
.competitor-title {
  font-weight: 600;
  font-size: 14px;
}
.competitor-sub {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}
.competitor-row {
  display: flex;
  gap: 8px;
}
.competitor-input {
  flex: 1;
}
.competitor-hint {
  margin-top: 6px;
  font-size: 12px;
  line-height: 18px;
}
.competitor-hint.ok {
  color: var(--el-color-success);
}
.competitor-hint.warn {
  color: var(--el-color-warning);
}
// 主图区（v1.37）
.image-box {
  width: 100%;
  min-height: 120px;
}
.image-remote {
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}
.image-img {
  width: 120px;
  height: 120px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 4px;
  background: #fff;
}
.image-tag {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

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
