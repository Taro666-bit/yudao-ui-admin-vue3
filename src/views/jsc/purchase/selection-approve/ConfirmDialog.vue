<template>
  <!-- 确认转商品弹窗（v1.27）：采购主管在“待确认转商品”出发；只读展示采购建的预录商品 → 确认 / 退回 -->
  <Dialog v-model="dialogVisible" :title="dialogTitle" width="860px">
    <div v-loading="formLoading">
      <!-- 预录状态提示：商品已建好（发了 SKU），确认前不能下单 -->
      <el-alert
        v-if="product.id"
        type="warning"
        show-icon
        :closable="false"
        class="mb-16px"
        title="该商品由采购转为商品时预录，还没成为正式商品：确认前不能下采购单，确认后自动启用"
      />
      <ProductDetailPanel v-if="product.id" :product="product" />
      <!-- 商品详情拉不到（没权限 / 被删）：退回展示选品行上的暂存字段，不挡确认流程 -->
      <el-descriptions v-else :column="2" border>
        <el-descriptions-item label="品名" :span="2">{{ row?.name || '-' }}</el-descriptions-item>
        <el-descriptions-item label="项目">{{ row?.projectName || '-' }}</el-descriptions-item>
        <el-descriptions-item label="分类">{{ row?.categoryName || '-' }}</el-descriptions-item>
        <el-descriptions-item label="HS 编码">{{ row?.hsCode || '-' }}</el-descriptions-item>
        <el-descriptions-item label="是否商检">
          <JscStatusTag domain="needInspection" :value="row?.needInspection ?? null" />
        </el-descriptions-item>
      </el-descriptions>
      <div v-if="convertUserName" class="mt-12px text-13px text-gray-500">
        采购转商品人：{{ convertUserName }}
      </div>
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
import * as ProductApi from '@/api/jsc/basedata/product'
import * as SelectionApi from '@/api/jsc/operation/selection'
import type { JscSelectionVO } from '@/api/jsc/operation/selection'
import ProductDetailPanel from '@/views/jsc/operation/product/ProductDetailPanel.vue'
import JscStatusTag from '@/views/jsc/components/JscStatusTag.vue'

/** 确认转商品弹窗（v1.27）：pass = true 预录商品 → 正式（启用）；false 退回，预录商品停用、采购重转建新商品 */
defineOptions({ name: 'JscSelectionConfirmDialog' })

const message = useMessage()

const dialogVisible = ref(false)
const formLoading = ref(false)
const row = ref<JscSelectionVO>()
const product = ref<Partial<ProductApi.JscProductVO>>({})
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

/** v1.27：转商品时商品已经建好（预录），按 productId 拉详情给主管看；拉不到就只显示选品行的暂存字段 */
const loadProduct = async (productId?: number | null) => {
  product.value = {}
  if (!productId) return
  try {
    product.value = (await ProductApi.getProduct(productId)) as Partial<ProductApi.JscProductVO>
  } catch {
    product.value = {}
  }
}

/** 打开弹窗：吃列表行；v1.27 起待确认行带 productId（预录商品） */
const open = async (selectionRow: JscSelectionVO) => {
  row.value = selectionRow
  dialogVisible.value = true
  formLoading.value = true
  try {
    await Promise.all([loadProduct(selectionRow.productId), loadConvertUserName(selectionRow.convertUserId)])
  } finally {
    formLoading.value = false
  }
}
defineExpose({ open })

const emit = defineEmits(['success'])

/** 确认：二次确认 → 预录商品转正式（启用） */
const handleConfirm = async () => {
  await message.confirm(`确认把「${row.value?.name}」转为正式商品？确认后商品启用、可以下采购单。`)
  formLoading.value = true
  try {
    await SelectionApi.confirmSelectionConvert({ id: row.value!.id!, pass: true })
    message.success('已确认，商品已启用')
    dialogVisible.value = false
    emit('success')
  } finally {
    formLoading.value = false
  }
}

/** 退回：弹原因（必填）→ 预录商品停用（不删）、选品回到待转商品，采购改完重新转（建新商品） */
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
    message.success('已退回，预录商品已停用，选品回到待转商品')
    dialogVisible.value = false
    emit('success')
  } finally {
    formLoading.value = false
  }
}
</script>
