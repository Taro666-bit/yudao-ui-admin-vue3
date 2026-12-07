<template>
  <!-- 转为商品弹窗（v1.17）：采购在“待转商品”出发；四样必填（供应商 / 参考价 / HS / 商检），外箱选填 -->
  <Dialog
    v-model="dialogVisible"
    :title="dialogTitle"
    width="720px"
    :before-close="closeGuard.beforeClose"
  >
    <div v-loading="formLoading">
      <!-- ① 选品摘要：只读，确认自己在转哪条 -->
      <el-descriptions :column="2" border class="mb-16px">
        <el-descriptions-item label="品名" :span="2">{{ row?.name || '-' }}</el-descriptions-item>
        <el-descriptions-item label="项目">{{ row?.projectName || '-' }}</el-descriptions-item>
        <el-descriptions-item label="分类">{{ row?.categoryName || '-' }}</el-descriptions-item>
        <el-descriptions-item label="长×宽×高（厘米）" :span="2">
          {{ formatNumber(row?.length, 2) }} × {{ formatNumber(row?.width, 2) }} ×
          {{ formatNumber(row?.height, 2) }}
        </el-descriptions-item>
        <el-descriptions-item label="提交人">{{ row?.submitterName || '-' }}</el-descriptions-item>
        <el-descriptions-item label="毛利率 / ROI">
          {{ formatPercent(row?.grossMargin) || '-' }} / {{ formatPercent(row?.roi) || '-' }}
        </el-descriptions-item>
      </el-descriptions>

      <!-- ② 转商品四样必填 + 外箱选填 -->
      <el-form
        ref="formRef"
        :model="formData"
        :rules="formRules"
        label-position="top"
        class="conv-form"
      >
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="默认供应商" prop="supplierId">
              <ArchiveSelect archive="supplier" v-model="formData.supplierId" plus-new />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="参考不含税单价（元）" prop="refPrice">
              <el-input-number
                v-model="formData.refPrice"
                :min="0.01"
                :precision="4"
                :controls="false"
                placeholder="= 选品时的参考采购到仓价，不含税"
                class="!w-1/1"
              />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="HS 编码" prop="hsCode">
              <JscHsCodeSelect v-model="formData.hsCode" @change="onHsChange" />
              <!-- 手填的、档案里没有的编码：勾了转商品时后端补进 HS 档案 -->
              <el-checkbox
                v-if="isNewHs"
                v-model="formData.addToHsArchive"
                class="mt-4px"
                size="small"
              >
                同时加入 HS 档案
              </el-checkbox>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="是否商检" prop="needInspection">
              <!-- 不用 el-switch：null 时开关状态有歧义；是/否二选一最清楚 -->
              <el-select
                :model-value="formData.needInspection ?? undefined"
                placeholder="选 HS 编码后按监管条件带出，可改"
                clearable
                class="!w-1/1"
                @update:model-value="setNeedInspection"
              >
                <el-option label="是" :value="true" />
                <el-option label="否" :value="false" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <!-- 外箱尺寸（选填，折叠）：转了商品后去商品页也能补 -->
        <el-collapse class="outer-collapse">
          <el-collapse-item title="外箱尺寸（选填）" name="box">
            <OuterPackFields :model="formData" :show-hint="false" />
          </el-collapse-item>
        </el-collapse>
      </el-form>
    </div>

    <template #footer>
      <el-button @click="closeGuard.close(() => (dialogVisible = false))">取 消</el-button>
      <el-button type="primary" :loading="formLoading" @click="submitForm">确 定</el-button>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import * as SelectionApi from '@/api/jsc/operation/selection'
import type { JscSelectionVO } from '@/api/jsc/operation/selection'
import type { JscHsCodeVO } from '@/api/jsc/basedata/hs-code'
import ArchiveSelect from '@/views/jsc/components/ArchiveSelect.vue'
import JscHsCodeSelect from '@/views/jsc/components/JscHsCodeSelect.vue'
import OuterPackFields from '@/views/jsc/components/OuterPackFields.vue'
import { useDirtyClose } from '@/views/jsc/components/useDirtyClose'
import { checkPermi } from '@/utils/permission'
import { formatNumber, formatPercent } from '@/views/jsc/components/format'

/** 转为商品弹窗：持 confirm 权限（采购主管）转的直接生效建商品，采购转的进“待确认转商品” */
defineOptions({ name: 'JscSelectionConvertDialog' })

const message = useMessage()

const dialogVisible = ref(false)
const formLoading = ref(false)
const formRef = ref()
const row = ref<JscSelectionVO>()
const dialogTitle = computed(() => `转为商品${row.value ? `：${row.value.name}` : ''}`)

const defaultFormData = () => ({
  supplierId: undefined as number | undefined,
  refPrice: undefined as number | undefined,
  hsCode: undefined as string | undefined,
  needInspection: undefined as boolean | undefined,
  addToHsArchive: false,
  hasOuterPack: undefined as boolean | undefined,
  boxLength: undefined as number | undefined,
  boxWidth: undefined as number | undefined,
  boxHeight: undefined as number | undefined,
  boxGrossWeight: undefined as number | undefined
})
const formData = ref(defaultFormData())
const closeGuard = useDirtyClose(() => formData.value)

/** HS 编码是手填的、档案里没有的 → 才显示“同时加入 HS 档案” */
const isNewHs = ref(false)

const formRules = {
  supplierId: [{ required: true, message: '默认供应商不能为空', trigger: 'change' }],
  refPrice: [
    {
      required: true,
      validator: (_rule: any, value: number | undefined, callback: (error?: Error) => void) =>
        value == null || value <= 0 ? callback(new Error('参考不含税单价必须大于 0')) : callback(),
      trigger: 'change'
    }
  ],
  hsCode: [{ required: true, message: 'HS 编码不能为空', trigger: 'change' }],
  needInspection: [
    {
      validator: (
        _rule: any,
        value: boolean | undefined,
        callback: (error?: Error) => void
      ) => (value == null ? callback(new Error('是否商检不能为空')) : callback()),
      trigger: 'change'
    }
  ]
}

/** 选了档案里的编码：按监管条件带出“是否商检”的建议值（可改）；手填的新编码没有档案，自己选 */
const onHsChange = (_code: string | undefined, record: JscHsCodeVO | undefined) => {
  isNewHs.value = !!_code && !record
  formData.value.addToHsArchive = false
  formData.value.needInspection = record ? (record.suggestNeedInspection ?? undefined) : undefined
}

/** 下拉吐宽类型，收窄成 boolean */
const setNeedInspection = (value: string | number | boolean | undefined) => {
  formData.value.needInspection = value as boolean | undefined
}

/** 打开弹窗：带出运营提交时填的参考价和外箱，能省一点是一点 */
const open = (selectionRow: JscSelectionVO) => {
  row.value = selectionRow
  dialogVisible.value = true
  formData.value = {
    ...defaultFormData(),
    refPrice: selectionRow.refPurchasePrice ?? undefined,
    hasOuterPack: selectionRow.hasOuterPack ?? undefined,
    boxLength: selectionRow.boxLength ?? undefined,
    boxWidth: selectionRow.boxWidth ?? undefined,
    boxHeight: selectionRow.boxHeight ?? undefined,
    boxGrossWeight: selectionRow.boxGrossWeight ?? undefined
  }
  isNewHs.value = false
  formRef.value?.clearValidate()
  closeGuard.reset()
}
defineExpose({ open })

const emit = defineEmits(['success'])
const submitForm = async () => {
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return
  formLoading.value = true
  try {
    const f = formData.value
    const noPack = f.hasOuterPack === false
    await SelectionApi.convertSelection({
      id: row.value!.id!,
      supplierId: f.supplierId!,
      refPrice: f.refPrice!,
      hsCode: f.hsCode!,
      needInspection: f.needInspection!,
      addToHsArchive: isNewHs.value && f.addToHsArchive,
      // 外箱：没动过（undefined）不传（后端不动）；选了“无外包装”尺寸不传
      hasOuterPack: f.hasOuterPack,
      boxLength: noPack ? undefined : f.boxLength,
      boxWidth: noPack ? undefined : f.boxWidth,
      boxHeight: noPack ? undefined : f.boxHeight,
      boxGrossWeight: noPack ? undefined : f.boxGrossWeight
    })
    // 采购主管（持 confirm 权限）转的直接生效建商品；采购转的还要主管确认
    const direct = checkPermi(['jsc:selection:confirm'])
    message.success(direct ? '已转为正式商品' : '已提交，待采购主管确认')
    dialogVisible.value = false
    emit('success')
  } finally {
    formLoading.value = false
  }
}
</script>

<style lang="scss" scoped>
.conv-form :deep(.el-form-item) {
  margin-bottom: 14px;
}

.conv-form :deep(.el-form-item__label) {
  padding-bottom: 4px !important;
  line-height: 22px;
  color: var(--el-text-color-regular);
}

.outer-collapse {
  border-top-width: 0;

  :deep(.el-collapse-item__header) {
    font-weight: 600;
  }
}
</style>
