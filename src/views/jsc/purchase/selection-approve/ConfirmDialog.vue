<template>
  <!-- 确认转商品弹窗（v1.17）：采购主管在“待确认转商品”出发；只读展示采购填的商品信息 → 确认 / 退回 -->
  <Dialog v-model="dialogVisible" :title="dialogTitle" width="720px">
    <div v-loading="formLoading">
      <el-descriptions :column="2" border>
        <el-descriptions-item label="品名" :span="2">{{ row?.name || '-' }}</el-descriptions-item>
        <el-descriptions-item label="项目">{{ row?.projectName || '-' }}</el-descriptions-item>
        <el-descriptions-item label="分类">{{ row?.categoryName || '-' }}</el-descriptions-item>
        <el-descriptions-item label="默认供应商">{{
          row?.supplierName || '-'
        }}</el-descriptions-item>
        <el-descriptions-item label="参考不含税单价（元）">
          {{ row?.refPrice != null ? formatPrice(row.refPrice) : '-' }}
        </el-descriptions-item>
        <el-descriptions-item label="HS 编码">{{ row?.hsCode || '-' }}</el-descriptions-item>
        <el-descriptions-item label="是否商检">
          <JscStatusTag domain="needInspection" :value="row?.needInspection ?? null" />
        </el-descriptions-item>
        <el-descriptions-item label="外箱尺寸" :span="2">
          <template v-if="row?.hasOuterPack === false">无外包装（装柜体积按单件尺寸估算）</template>
          <template
            v-else-if="
              row?.boxLength != null && row?.boxWidth != null && row?.boxHeight != null
            "
          >
            {{ formatNumber(row?.boxLength, 2) }} × {{ formatNumber(row?.boxWidth, 2) }} ×
            {{ formatNumber(row?.boxHeight, 2) }}（厘米）
            <span v-if="row?.boxGrossWeight != null" class="ml-8px text-gray-500"
              >毛重 {{ formatNumber(row?.boxGrossWeight, 4) }} kg</span
            >
          </template>
          <span v-else class="text-gray-400">未填（装柜体积按单件尺寸估算）</span>
        </el-descriptions-item>
        <el-descriptions-item v-if="convertUserName" label="采购转商品人">{{
          convertUserName
        }}</el-descriptions-item>
      </el-descriptions>
    </div>

    <template #footer>
      <el-button :loading="formLoading" @click="handleReject">退 回</el-button>
      <el-button type="primary" :loading="formLoading" @click="handleConfirm">确认转商品</el-button>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import { ElMessageBox } from 'element-plus'
import * as UserApi from '@/api/system/user'
import * as SelectionApi from '@/api/jsc/operation/selection'
import type { JscSelectionVO } from '@/api/jsc/operation/selection'
import JscStatusTag from '@/views/jsc/components/JscStatusTag.vue'
import { formatNumber, formatPrice } from '@/views/jsc/components/format'

/** 确认转商品弹窗：pass = true 建商品发 SKU；false 退回待转商品（原因必填） */
defineOptions({ name: 'JscSelectionConfirmDialog' })

const message = useMessage()

const dialogVisible = ref(false)
const formLoading = ref(false)
const row = ref<JscSelectionVO>()
const dialogTitle = computed(() => `确认转商品${row.value ? `：${row.value.name}` : ''}`)

/** 采购转商品人：后端 RespVO 不返回 convertUserName，拿 convertUserId 查一次用户名；查不到就不显示 */
const convertUserName = ref('')
const loadConvertUserName = async (userId?: number | null) => {
  convertUserName.value = ''
  if (!userId) return
  try {
    const users: UserApi.UserVO[] = await UserApi.getSimpleUserList()
    convertUserName.value = users.find((u) => u.id === userId)?.nickname || ''
  } catch {
    // 查不到名字就不显示这一栏，不挡确认流程
  }
}

/** 打开弹窗：直接吃列表行（页面已带 supplierName / hsCode / refPrice 暂存字段） */
const open = (selectionRow: JscSelectionVO) => {
  row.value = selectionRow
  dialogVisible.value = true
  loadConvertUserName(selectionRow.convertUserId)
}
defineExpose({ open })

const emit = defineEmits(['success'])

/** 确认：二次确认 → 建商品发 SKU */
const handleConfirm = async () => {
  await message.confirm(`确认把「${row.value?.name}」转成正式商品？会创建商品并分发 SKU。`)
  formLoading.value = true
  try {
    await SelectionApi.confirmSelectionConvert({ id: row.value!.id!, pass: true })
    message.success('已确认，商品已创建并分发 SKU')
    dialogVisible.value = false
    emit('success')
  } finally {
    formLoading.value = false
  }
}

/** 退回：弹原因（必填）→ 退回待转商品，采购改完再转 */
const handleReject = async () => {
  let reason: string
  try {
    const { value } = await ElMessageBox.prompt('请输入退回原因（必填）', '退回待转商品', {
      confirmButtonText: '确定退回',
      cancelButtonText: '取消',
      inputType: 'textarea',
      inputPlaceholder: '例如：参考价偏低，重新核价后再转',
      inputValidator: (value: string) => Boolean(value?.trim()) || '退回原因不能为空'
    })
    reason = value.trim()
  } catch {
    return // 用户取消
  }
  formLoading.value = true
  try {
    await SelectionApi.confirmSelectionConvert({ id: row.value!.id!, pass: false, reason })
    message.success('已退回，选品回到待转商品')
    dialogVisible.value = false
    emit('success')
  } finally {
    formLoading.value = false
  }
}
</script>
