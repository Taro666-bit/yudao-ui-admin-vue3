<template>
  <!-- 选品记录弹窗（表单弹窗 720px）：查看（全部只读）/ 主管审批 / 采购审批（只通过 / 不通过，不填商品信息） -->
  <Dialog
    v-model="dialogVisible"
    :title="dialogTitle"
    width="720px"
    :before-close="closeGuard.beforeClose"
  >
    <div v-loading="formLoading">
      <!-- ① 这条选品记录的全部字段 -->
      <el-descriptions :column="2" border>
        <el-descriptions-item label="单号">{{ detail?.no || '-' }}</el-descriptions-item>
        <el-descriptions-item label="当前步骤">
          <JscStatusTag domain="selection" :value="detail?.status" />
          <el-tag v-if="detail?.selfApproved" class="ml-6px" :disable-transitions="true">
            自审通过（无他人审批）
          </el-tag>
        </el-descriptions-item>
        <el-descriptions-item label="品名" :span="2">{{
          detail?.name || '-'
        }}</el-descriptions-item>
        <el-descriptions-item label="项目">{{ detail?.projectName || '-' }}</el-descriptions-item>
        <el-descriptions-item label="分类">{{ detail?.categoryName || '-' }}</el-descriptions-item>
        <!-- 利润参数（v1.24）：按核算站点显示。老数据（v1.4～v1.23 只有店铺、没有站点）照旧显示店铺名，不丢 -->
        <el-descriptions-item label="利润参数">
          <template v-if="detail?.countryCode || detail?.platformCode">
            {{ snapshotSite || [detail?.countryCode, detail?.platformCode].filter(Boolean).join(' · ') }}
          </template>
          <template v-else-if="detail?.shopName">
            <span class="text-gray-400">老记录按店铺核算：</span>
            {{ detail.shopName }}
          </template>
          <span v-else>-</span>
        </el-descriptions-item>
        <el-descriptions-item label="核算方式">
          <span v-if="detail?.calcSource === 'AUTO'" class="calc-tag calc-tag-auto">自动算</span>
          <span v-else-if="hasRecalcRates" class="calc-tag calc-tag-manual"
            >手填（系统算 {{ formatPercent(profitSnapshot.recalcGrossMargin) }} /
            {{ formatPercent(profitSnapshot.recalcRoi) }}）</span
          >
          <span v-else class="calc-tag calc-tag-manual">手填</span>
        </el-descriptions-item>
        <el-descriptions-item label="单件长×宽×高（厘米）" :span="2">
          {{ formatNumber(detail?.length, 2) }} × {{ formatNumber(detail?.width, 2) }} ×
          {{ formatNumber(detail?.height, 2) }}
        </el-descriptions-item>
        <!-- 外箱尺寸（2026-12-03 v1.1）：审批通过带到商品；没填 → 装柜体积按单件尺寸估算 -->
        <el-descriptions-item label="外箱尺寸" :span="2">
          <template v-if="detail?.hasOuterPack === false"
            >无外包装（装柜体积按单件尺寸估算）</template
          >
          <template
            v-else-if="
              detail?.boxLength != null && detail?.boxWidth != null && detail?.boxHeight != null
            "
          >
            {{ formatNumber(detail?.boxLength, 2) }} × {{ formatNumber(detail?.boxWidth, 2) }} ×
            {{ formatNumber(detail?.boxHeight, 2) }}（厘米）
            <span v-if="detail?.boxGrossWeight != null" class="ml-8px text-gray-500"
              >毛重 {{ formatNumber(detail?.boxGrossWeight, 4) }} kg</span
            >
          </template>
          <span v-else class="text-orange-500"
            >未填（装柜体积按单件尺寸估算，审批通过后去商品页补）</span
          >
        </el-descriptions-item>
        <el-descriptions-item label="采购到仓价">
          {{ formatAmount(detail?.refPurchasePrice) || '-' }}
          <span v-if="detail?.refPurchasePrice != null" class="text-gray-400">元</span>
        </el-descriptions-item>
        <el-descriptions-item label="预计售价">
          {{ formatAmount(detail?.estSalePrice) || '-' }}
          <span
            v-if="detail?.estSalePrice != null && profitSnapshot.currency"
            class="text-gray-400"
            >{{ profitSnapshot.currency }}</span
          >
        </el-descriptions-item>
        <el-descriptions-item label="毛利率">{{
          formatPercent(detail?.grossMargin) || '-'
        }}</el-descriptions-item>
        <el-descriptions-item label="资金回报率">{{
          formatPercent(detail?.roi) || '-'
        }}</el-descriptions-item>
        <!-- 核算明细（v1.4）：提交时快照里的中间值 + 当时用的参数，原样回看、不跟配置变 -->
        <el-descriptions-item v-if="hasProfitDetail" label="核算明细" :span="2">
          <div class="calc-detail">
            <div class="calc-detail-grid">
              <div class="calc-detail-col">
                <div class="calc-detail-row">
                  <span>体积</span><span>{{ fmtN(profitSnapshot.calcDetail.volume, 6) }} m³</span>
                </div>
                <div class="calc-detail-row">
                  <span>到仓成本</span
                  ><span
                    >{{ fmtN(profitSnapshot.calcDetail.arrivalCostCny, 2) }} 元 =
                    {{ fmtN(profitSnapshot.calcDetail.arrivalCostLocal, 2) }}
                    {{ profitSnapshot.currency }}</span
                  >
                </div>
                <div class="calc-detail-row">
                  <span>发货费用</span><span>{{ fmtN(profitSnapshot.calcDetail.shipFee, 2) }}</span>
                </div>
                <div class="calc-detail-row">
                  <span>货损</span
                  ><span
                    >{{ fmtN(profitSnapshot.calcDetail.lossFee, 2) }}（{{
                      fmtTrim(profitSnapshot.profitParams.lossRate)
                    }}%）</span
                  >
                </div>
                <div class="calc-detail-row">
                  <span>达人佣金</span
                  ><span
                    >{{ fmtN(profitSnapshot.calcDetail.creatorFee, 2) }}（{{
                      fmtTrim(profitSnapshot.profitParams.creatorRate)
                    }}%）</span
                  >
                </div>
                <div class="calc-detail-row">
                  <span>每件扣费</span
                  ><span>{{ fmtN(profitSnapshot.calcDetail.perItemFee, 2) }}</span>
                </div>
              </div>
              <div class="calc-detail-col calc-detail-col-right">
                <div class="calc-detail-row">
                  <span>头程</span
                  ><span
                    >{{ fmtN(profitSnapshot.calcDetail.headFreight, 2) }} 元（海运基数
                    {{ fmtN(profitSnapshot.shipBase, 0) }} 元/m³）</span
                  >
                </div>
                <div class="calc-detail-row">
                  <span>汇率</span
                  ><span
                    >1 {{ profitSnapshot.currency }} =
                    {{ fmtN(profitSnapshot.exchangeRate, 4) }} 元</span
                  >
                </div>
                <div class="calc-detail-row">
                  <span>广告费</span
                  ><span
                    >{{ fmtN(profitSnapshot.calcDetail.adFee, 2) }}（{{
                      fmtTrim(profitSnapshot.profitParams.adRate)
                    }}%）</span
                  >
                </div>
                <div class="calc-detail-row">
                  <span>平台佣金</span
                  ><span
                    >{{ fmtN(profitSnapshot.calcDetail.commission, 2) }}（{{
                      fmtTrim(profitSnapshot.profitParams.commissionRate)
                    }}%）</span
                  >
                </div>
                <div class="calc-detail-row">
                  <span>税</span
                  ><span
                    >{{ fmtN(profitSnapshot.calcDetail.taxFee, 2) }}（{{
                      fmtTrim(profitSnapshot.profitParams.taxRate)
                    }}%）</span
                  >
                </div>
                <div class="calc-detail-row">
                  <span>SFP 服务费</span
                  ><span
                    >{{ fmtN(profitSnapshot.calcDetail.sfpFee, 2) }}（{{
                      fmtTrim(profitSnapshot.profitParams.sfpRate)
                    }}%，上限 {{ fmtTrim(profitSnapshot.profitParams.sfpCap) }}）</span
                  >
                </div>
              </div>
              <div class="calc-detail-row calc-detail-gross">
                <span class="font-bold">毛利</span
                ><span class="font-bold"
                  >{{ fmtN(profitSnapshot.calcDetail.grossProfit, 2) }}
                  {{ profitSnapshot.currency }}</span
                >
              </div>
            </div>
          </div>
        </el-descriptions-item>
        <el-descriptions-item label="利润核算表" :span="2">
          <el-link
            v-if="detail?.profitFileUrl"
            type="primary"
            :href="detail.profitFileUrl"
            target="_blank"
          >
            查看附件
          </el-link>
          <span v-else>-</span>
        </el-descriptions-item>
        <el-descriptions-item label="提交人">{{
          detail?.submitterName || '-'
        }}</el-descriptions-item>
        <el-descriptions-item label="提交时间">
          {{ detail?.submitTime ? formatDate(detail.submitTime) : '-' }}
        </el-descriptions-item>
        <el-descriptions-item label="主管审批">
          {{ detail?.leaderApproverName || '—' }}
          {{ detail?.leaderApproveTime ? `（${formatDate(detail.leaderApproveTime)}）` : '' }}
        </el-descriptions-item>
        <el-descriptions-item label="采购审批">
          {{ detail?.purchaserApproverName || '—' }}
          {{ detail?.purchaserApproveTime ? `（${formatDate(detail.purchaserApproveTime)}）` : '' }}
        </el-descriptions-item>
        <el-descriptions-item label="商品 SKU">
          {{ detail?.productSku || '-' }}
        </el-descriptions-item>
        <el-descriptions-item label="HS 编码">{{ detail?.hsCode || '-' }}</el-descriptions-item>
        <el-descriptions-item label="是否商检">
          <JscStatusTag domain="needInspection" :value="detail?.needInspection ?? null" />
        </el-descriptions-item>
        <el-descriptions-item label="不通过原因" :span="2">
          <span v-if="detail?.rejectReason" class="text-red-500">{{ detail.rejectReason }}</span>
          <span v-else>-</span>
        </el-descriptions-item>
        <!-- 竞品链接 + 主图（v1.37）：链接只在详情里点开，列表不加列 -->
        <el-descriptions-item label="竞品链接" :span="2">
          <el-link
            v-if="detail?.competitorUrl"
            :href="detail.competitorUrl"
            target="_blank"
            type="primary"
            >{{ detail.competitorUrl }}</el-link
          >
          <span v-else>-</span>
        </el-descriptions-item>
        <el-descriptions-item label="商品主图">
          <el-image
            v-if="detail?.imageUrl"
            :src="detail.imageUrl"
            :preview-src-list="[detail.imageUrl]"
            fit="contain"
            class="sel-image"
          />
          <span v-else>-</span>
        </el-descriptions-item>
      </el-descriptions>

      <el-form
        v-if="mode !== 'view'"
        ref="formRef"
        :model="formData"
        :rules="formRules"
        label-width="110px"
        class="mt-16px"
      >
        <!-- ② 审批结论：通过 / 不通过（不通过必填原因）。v1.17：采购审批只做决定，
             不再填供应商 / 参考价 / HS（转商品去采购页的【转为商品】） -->
        <div class="mb-10px font-bold">审批结论</div>
        <el-row>
          <el-col :span="24">
            <el-form-item label="结论" prop="conclusion">
              <el-radio-group v-model="formData.conclusion">
                <el-radio value="approve">通过</el-radio>
                <el-radio value="reject">不通过</el-radio>
              </el-radio-group>
            </el-form-item>
          </el-col>
          <el-col v-if="formData.conclusion === 'reject'" :span="24">
            <el-form-item label="不通过原因" prop="reason">
              <el-input
                v-model="formData.reason"
                type="textarea"
                :rows="3"
                maxlength="500"
                show-word-limit
                placeholder="请输入不通过原因"
              />
            </el-form-item>
          </el-col>
        </el-row>
      </el-form>
    </div>

    <template #footer>
      <template v-if="mode === 'view'">
        <el-button @click="dialogVisible = false">关 闭</el-button>
      </template>
      <template v-else>
        <el-button @click="closeGuard.close(() => (dialogVisible = false))">取 消</el-button>
        <el-button type="primary" :loading="formLoading" @click="submitForm">确 定</el-button>
      </template>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import { formatDate } from '@/utils/formatTime'
import { DICT_TYPE, getDictLabel } from '@/utils/dict'
import * as SelectionApi from '@/api/jsc/operation/selection'
import JscStatusTag from '@/views/jsc/components/JscStatusTag.vue'
import { useDirtyClose } from '@/views/jsc/components/useDirtyClose'
import { formatAmount, formatNumber, formatPercent } from '@/views/jsc/components/format'

type DetailMode = 'view' | 'leader' | 'purchaser'

/**
 * 选品记录弹窗：
 *   view       【查看】全部字段只读
 *   leader     【审批】主管级：看全部字段 → 通过 / 不通过（原因必填）
 *   purchaser  【审批】采购级：只做决定 → 通过 / 不通过（原因必填）；v1.17 起不填供应商 / HS / 参考价
 */
defineOptions({ name: 'JscSelectionDetail' })

const message = useMessage()

const dialogVisible = ref(false)
const formLoading = ref(false)
const formRef = ref()
const mode = ref<DetailMode>('view')
const dialogTitle = computed(
  () => ({ view: '选品记录', leader: '主管审批', purchaser: '采购审批' })[mode.value]
)

const detail = ref<SelectionApi.JscSelectionVO>()

/** 提交时的利润核算快照（v1.4）：只读回看，不跟当前配置变 */
const profitSnapshot = computed<Record<string, any>>(() => {
  const s = detail.value?.paramSnapshot || {}
  return {
    currency: s.currency || s.profitParams?.currency || '',
    calcDetail: s.calcDetail || {},
    profitParams: s.profitParams || {},
    shipBase: s.shipBase ?? null,
    exchangeRate: s.exchangeRate ?? null,
    // v1.24：手填时存系统重算的两个率，审批人对照用；AUTO / 老数据没有
    recalcGrossMargin: s.recalcGrossMargin ?? null,
    recalcRoi: s.recalcRoi ?? null
  }
})
const hasProfitDetail = computed(() => {
  const d = profitSnapshot.value.calcDetail
  return d && d.grossProfit != null
})
const hasRecalcRates = computed(
  () => profitSnapshot.value.recalcGrossMargin != null || profitSnapshot.value.recalcRoi != null
)
const snapshotSite = computed(() => {
  const s = detail.value?.paramSnapshot || {}
  const country = s.countryCode ? getDictLabel(DICT_TYPE.JSC_COUNTRY, s.countryCode) : ''
  const platform = s.platformCode ? getDictLabel(DICT_TYPE.JSC_PLATFORM, s.platformCode) : ''
  return [country, platform].filter(Boolean).join(' · ')
})
const fmtN = (v: unknown, digits: number) => {
  const n = Number(v)
  return v == null || Number.isNaN(n) ? '-' : n.toFixed(digits)
}
// 比例 / 上限等非金额：最多 2 位、去掉尾零（10.00% → 10%，9.50% → 9.5%）
const fmtTrim = (v: unknown) => {
  const n = Number(v)
  return v == null || Number.isNaN(n) ? '-' : String(Number(n.toFixed(2)))
}

const defaultFormData = () => ({
  conclusion: undefined as 'approve' | 'reject' | undefined,
  reason: ''
})
const formData = ref(defaultFormData())
const closeGuard = useDirtyClose(() => formData.value)

const formRules = computed(() => ({
  conclusion: [{ required: true, message: '请选择通过或不通过', trigger: 'change' }],
  reason: [
    {
      validator: (_rule: any, value: string, callback: (error?: Error) => void) =>
        formData.value.conclusion === 'reject' && !value.trim()
          ? callback(new Error('不通过原因不能为空'))
          : callback(),
      trigger: 'blur'
    }
  ]
}))

/** 打开弹窗 */
const open = async (id: number, openMode: DetailMode) => {
  mode.value = openMode
  dialogVisible.value = true
  formData.value = defaultFormData()
  formRef.value?.clearValidate()
  formLoading.value = true
  try {
    detail.value = await SelectionApi.getSelection(id)
    closeGuard.reset()
  } finally {
    formLoading.value = false
  }
}
defineExpose({ open })

const emit = defineEmits(['success'])
const submitForm = async () => {
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return
  const id = detail.value!.id!
  formLoading.value = true
  try {
    if (formData.value.conclusion === 'reject') {
      const data = { id, reason: formData.value.reason.trim() }
      if (mode.value === 'leader') {
        await SelectionApi.rejectSelectionByLeader(data)
      } else {
        await SelectionApi.rejectSelectionByPurchaser(data)
      }
      message.success('已标记为不通过')
    } else if (mode.value === 'leader') {
      await SelectionApi.approveSelectionByLeader({ id })
      message.success('已通过')
    } else {
      // v1.17：采购审批通过只改状态（query 参数），商品信息去【转为商品】填
      await SelectionApi.approveSelectionByPurchaser(id)
      message.success('已通过')
    }
    dialogVisible.value = false
    emit('success')
  } finally {
    formLoading.value = false
  }
}
</script>

<style lang="scss" scoped>
.sel-image {
  width: 100px;
  height: 100px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 4px;
}
.calc-tag {
  padding: 0 6px;
  font-size: 12px;
  line-height: 20px;
  border-radius: 3px;
}

.calc-tag-auto {
  color: var(--el-color-success);
  background: var(--el-color-success-light-9);
}

.calc-tag-manual {
  color: var(--el-text-color-secondary);
  background: var(--el-fill-color);
}

.calc-detail {
  width: 100%;
}
// 两列「项 值 | 项 值」：每列内部项值靠近（项 auto、值紧跟、10px 间距），两列之间竖线 + 空隙
// 详情页值文本长（如「…元（海运基数 …元/m³）」），不加 nowrap、允许换行
.calc-detail-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  column-gap: 24px;
  font-size: 12px;
  align-items: start;
}

.calc-detail-col {
  display: grid;
  row-gap: 0;
}

.calc-detail-row {
  display: grid;
  grid-template-columns: auto 1fr;
  column-gap: 10px;
  align-items: baseline;

  > span {
    padding: 2px 0;
    line-height: 26px;
  }

  > span:first-child {
    justify-self: start;
    color: var(--el-text-color-secondary);
  }

  > span:last-child {
    justify-self: start;
    font-variant-numeric: tabular-nums;
    word-break: break-all;
  }
}
// 毛利行横跨整行、保留加粗
.calc-detail-gross {
  padding-top: 6px;
  margin-top: 2px;
  border-top: 1px solid var(--el-border-color-lighter);
  grid-column: 1 / -1;
}

.calc-detail-col-right {
  padding-left: 24px;
  border-left: 1px solid var(--el-border-color-lighter);
}
</style>
