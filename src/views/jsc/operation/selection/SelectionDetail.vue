<template>
  <!-- 选品记录弹窗（表单弹窗 720px）：查看（全部只读）/ 主管审批 / 采购审批（补供应商、HS 编码、是否商检） -->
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
        <el-descriptions-item label="品名" :span="2">{{ detail?.name || '-' }}</el-descriptions-item>
        <el-descriptions-item label="项目">{{ detail?.projectName || '-' }}</el-descriptions-item>
        <el-descriptions-item label="分类">{{ detail?.categoryName || '-' }}</el-descriptions-item>
        <el-descriptions-item label="单件长×宽×高（厘米）" :span="2">
          {{ formatNumber(detail?.length, 2) }} × {{ formatNumber(detail?.width, 2) }} ×
          {{ formatNumber(detail?.height, 2) }}
        </el-descriptions-item>
        <!-- 外箱尺寸（2026-12-03 v1.1）：审批通过带到商品；没填 → 装柜体积按单件尺寸估算 -->
        <el-descriptions-item label="外箱尺寸" :span="2">
          <template v-if="detail?.hasOuterPack === false">无外包装（装柜体积按单件尺寸估算）</template>
          <template v-else-if="detail?.boxLength != null && detail?.boxWidth != null && detail?.boxHeight != null">
            {{ formatNumber(detail?.boxLength, 2) }} × {{ formatNumber(detail?.boxWidth, 2) }} × {{ formatNumber(detail?.boxHeight, 2) }}（厘米）
            <span v-if="detail?.boxGrossWeight != null" class="ml-8px text-gray-500">毛重 {{ formatNumber(detail?.boxGrossWeight, 4) }} kg</span>
          </template>
          <span v-else class="text-orange-500">未填（装柜体积按单件尺寸估算，审批通过后去商品页补）</span>
        </el-descriptions-item>
        <el-descriptions-item label="参考采购价">
          {{ formatAmount(detail?.refPurchasePrice) || '-' }}
        </el-descriptions-item>
        <el-descriptions-item label="预计售价">{{ formatAmount(detail?.estSalePrice) || '-' }}</el-descriptions-item>
        <el-descriptions-item label="毛利率">{{ formatPercent(detail?.grossMargin) || '-' }}</el-descriptions-item>
        <el-descriptions-item label="资金回报率">{{ formatPercent(detail?.roi) || '-' }}</el-descriptions-item>
        <el-descriptions-item label="利润核算表" :span="2">
          <el-link v-if="detail?.profitFileUrl" type="primary" :href="detail.profitFileUrl" target="_blank">
            查看附件
          </el-link>
          <span v-else>-</span>
        </el-descriptions-item>
        <el-descriptions-item label="提交人">{{ detail?.submitterName || '-' }}</el-descriptions-item>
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
      </el-descriptions>

      <el-form
        v-if="mode !== 'view'"
        ref="formRef"
        :model="formData"
        :rules="formRules"
        label-width="110px"
        class="mt-16px"
      >
        <!-- ② 采购审批：供应商选填；HS 编码、是否商检必填 -->
        <template v-if="mode === 'purchaser'">
          <div class="mb-10px font-bold">补采购信息</div>
          <el-row>
            <el-col :span="24">
              <el-form-item label="供应商" prop="supplierId">
                <ArchiveSelect archive="supplier" v-model="formData.supplierId" plus-new />
                <div class="w-full text-12px leading-18px text-gray-400">
                  选填；填了就是该商品的默认供应商
                </div>
              </el-form-item>
            </el-col>
            <el-col :span="24">
              <el-form-item label="HS 编码" prop="hsCode">
                <div class="w-full">
                  <JscHsCodeSelect v-model="formData.hsCode" @change="onHsChange" />
                  <!-- 手填的、档案里没有的编码：勾了就同时加进 HS 档案（由后端在审批通过时写） -->
                  <el-checkbox
                    v-if="isNewHs"
                    v-model="formData.addToHsArchive"
                    class="mt-4px"
                    size="small"
                  >
                    同时加入 HS 档案
                  </el-checkbox>
                </div>
              </el-form-item>
            </el-col>
            <el-col :span="24">
              <el-form-item label="是否商检" prop="needInspection">
                <el-radio-group :model-value="formData.needInspection ?? undefined" @update:model-value="setNeedInspection">
                  <el-radio :value="true">是</el-radio>
                  <el-radio :value="false">否</el-radio>
                </el-radio-group>
                <div class="w-full text-12px leading-18px text-gray-400">选 HS 编码后按监管条件带出，可改</div>
              </el-form-item>
            </el-col>
            <!-- 外箱尺寸（2026-12-03 v1.1）：运营提交时填了就带出来，采购可以改；审批通过一起带到商品 -->
            <el-col :span="24">
              <el-form-item label="外箱尺寸" class="!mb-0">
                <OuterPackFields :model="formData" :span="6" />
              </el-form-item>
            </el-col>
          </el-row>
        </template>

        <!-- ③ 审批结论：通过 / 不通过（不通过必填原因） -->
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
import * as SelectionApi from '@/api/jsc/operation/selection'
import type { JscHsCodeVO } from '@/api/jsc/basedata/hs-code'
import ArchiveSelect from '@/views/jsc/components/ArchiveSelect.vue'
import JscHsCodeSelect from '@/views/jsc/components/JscHsCodeSelect.vue'
import JscStatusTag from '@/views/jsc/components/JscStatusTag.vue'
import OuterPackFields from '@/views/jsc/components/OuterPackFields.vue'
import { useDirtyClose } from '@/views/jsc/components/useDirtyClose'
import { formatAmount, formatNumber, formatPercent } from '@/views/jsc/components/format'

type DetailMode = 'view' | 'leader' | 'purchaser'

/**
 * 选品记录弹窗：
 *   view       【查看】全部字段只读
 *   leader     【审批】主管级：看全部字段 → 通过 / 不通过（原因必填）
 *   purchaser  【审批】采购级：补供应商（选填）、HS 编码、是否商检 → 通过 / 不通过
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

const defaultFormData = () => ({
  supplierId: undefined as number | undefined,
  hsCode: undefined as string | undefined,
  needInspection: undefined as boolean | undefined,
  addToHsArchive: false,
  hasOuterPack: undefined as boolean | undefined,
  boxLength: undefined as number | undefined,
  boxWidth: undefined as number | undefined,
  boxHeight: undefined as number | undefined,
  boxGrossWeight: undefined as number | undefined,
  conclusion: undefined as 'approve' | 'reject' | undefined,
  reason: ''
})
const formData = ref(defaultFormData())
const closeGuard = useDirtyClose(() => formData.value)

/** HS 编码是手填的、档案里没有的 → 才显示“同时加入 HS 档案” */
const isNewHs = ref(false)

const formRules = computed(() => ({
  ...(mode.value === 'purchaser'
    ? {
        hsCode: [{ required: true, message: 'HS 编码不能为空', trigger: 'change' }],
        needInspection: [
          {
            validator: (_rule: any, value: boolean | undefined, callback: (error?: Error) => void) =>
              value == null ? callback(new Error('是否商检不能为空')) : callback(),
            trigger: 'change'
          }
        ]
      }
    : {}),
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

/** 选了档案里的编码：按监管条件带出“是否商检”的建议值（可改）；手填的新编码没有档案，自己选 */
const onHsChange = (_code: string | undefined, record: JscHsCodeVO | undefined) => {
  isNewHs.value = !!_code && !record
  formData.value.addToHsArchive = false
  formData.value.needInspection = record ? record.suggestNeedInspection ?? undefined : undefined
}

/** 单选组吐出来的是宽类型，这里收窄成 boolean */
const setNeedInspection = (value: string | number | boolean | undefined) => {
  formData.value.needInspection = value as boolean | undefined
}

/** 打开弹窗 */
const open = async (id: number, openMode: DetailMode) => {
  mode.value = openMode
  dialogVisible.value = true
  formData.value = defaultFormData()
  isNewHs.value = false
  formRef.value?.clearValidate()
  formLoading.value = true
  try {
    detail.value = await SelectionApi.getSelection(id)
    // 采购审批：外箱尺寸带出运营提交时填的值（采购可以改；没填的保持空，非必填）
    if (openMode === 'purchaser' && detail.value) {
      const d = detail.value
      formData.value.hasOuterPack = d.hasOuterPack ?? undefined
      formData.value.boxLength = d.boxLength ?? undefined
      formData.value.boxWidth = d.boxWidth ?? undefined
      formData.value.boxHeight = d.boxHeight ?? undefined
      formData.value.boxGrossWeight = d.boxGrossWeight ?? undefined
    }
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
      const f = formData.value
      const noPack = f.hasOuterPack === false
      await SelectionApi.approveSelectionByPurchaser({
        id,
        hsCode: f.hsCode!,
        needInspection: f.needInspection!,
        supplierId: f.supplierId ?? undefined,
        addToHsArchive: isNewHs.value && f.addToHsArchive,
        // 外箱：没动过就不传（后端不动）；选了“无外包装”尺寸不传
        hasOuterPack: f.hasOuterPack,
        boxLength: noPack ? undefined : f.boxLength,
        boxWidth: noPack ? undefined : f.boxWidth,
        boxHeight: noPack ? undefined : f.boxHeight,
        boxGrossWeight: noPack ? undefined : f.boxGrossWeight
      })
      message.success('已通过')
    }
    dialogVisible.value = false
    emit('success')
  } finally {
    formLoading.value = false
  }
}
</script>
