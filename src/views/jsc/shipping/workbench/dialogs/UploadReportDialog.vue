<template>
  <!-- 上传报告弹窗（带明细表 960px；03 673 行）：上传 PDF + 选覆盖哪几行 + 逐行填电子底账号 / 底账数量 / 有效期 -->
  <Dialog v-model="dialogVisible" title="上传商检报告" width="960px" :before-close="closeGuard.beforeClose">
    <div v-loading="loading">
      <div class="mb-12px text-14px">
        供应商：<b>{{ decl?.supplierName || '-' }}</b>
        <span class="ml-16px">报关合同号：<b>{{ decl?.contractNo || '-' }}</b></span>
      </div>
      <el-form label-width="90px">
        <el-form-item label="报告文件" required>
          <UploadFile
            v-model="fileUrl"
            :limit="1"
            :file-type="['pdf']"
            :file-size="20"
            :is-show-tip="true"
          />
          <div class="w-full text-12px text-gray-400">PDF；文件先上传到文件服务，保存后记在对应明细行上、自动归档档案袋</div>
        </el-form-item>
      </el-form>

      <!-- 勾这份报告覆盖哪几行 + 逐行填电子底账号 / 底账数量 / 有效期 -->
      <el-table :data="decl?.items || []" border size="small" @selection-change="(rows: JscInspectionItemVO[]) => (selected = rows)">
        <el-table-column type="selection" width="42" :selectable="() => true" />
        <el-table-column label="SKU" prop="sku" width="130" show-overflow-tooltip />
        <el-table-column label="英文品名" prop="englishName" min-width="140" show-overflow-tooltip>
          <template #default="{ row }">{{ row.englishName || '-' }}</template>
        </el-table-column>
        <el-table-column label="HS 编码" prop="hsCode" width="120" show-overflow-tooltip>
          <template #default="{ row }">{{ row.hsCode || '-' }}</template>
        </el-table-column>
        <el-table-column label="计划数" prop="planQty" width="90" align="right" />
        <el-table-column label="电子底账号" min-width="150">
          <template #default="{ row }">
            <el-input v-model="rowForms[row.id].eAccount" size="small" placeholder="上传报告时填，逐行记" />
          </template>
        </el-table-column>
        <el-table-column label="底账数量" width="130">
          <template #default="{ row }">
            <el-input-number v-model="rowForms[row.id].ledgerQty" :min="0" :precision="0" :controls="false" size="small" class="!w-1/1" />
          </template>
        </el-table-column>
        <el-table-column label="有效期" width="150">
          <template #default="{ row }">
            <el-date-picker v-model="rowForms[row.id].validUntil" type="date" value-format="YYYY-MM-DD" size="small" class="!w-1/1" />
          </template>
        </el-table-column>
      </el-table>
    </div>
    <template #footer>
      <el-button @click="closeGuard.close(() => (dialogVisible = false))">取 消</el-button>
      <el-button type="primary" :loading="submitting" :disabled="!fileUrl" @click="submitForm" v-hasPermi="['jsc:customs:record-inspection']">
        确 定
      </el-button>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import * as DeclarationApi from '@/api/jsc/shipping/declaration'
import type { JscInspectionItemVO, JscSupplierDeclVO } from '@/api/jsc/shipping/declaration'
import { useDirtyClose } from '@/views/jsc/components/useDirtyClose'

/**
 * 上传报告（03 B 区）：上传 PDF + 勾覆盖哪几行 + 逐行填电子底账号、底账数量、有效期。
 * fileUrl 走芋道 /infra/file/upload（UploadFile 组件已做）；保存 → 记在对应明细行上、自动归档档案袋。
 */
defineOptions({ name: 'JscUploadReportDialog' })

const message = useMessage()
const emit = defineEmits<{ success: [] }>()

const dialogVisible = ref(false)
const loading = ref(false)
const submitting = ref(false)
const decl = ref<JscSupplierDeclVO>()
const vesselId = ref<number>()
const fileUrl = ref('')
const selected = ref<JscInspectionItemVO[]>([])
/** 每行的电子底账号 / 底账数量 / 有效期（弹窗打开时按现有值预填） */
const rowForms = ref<Record<number, { eAccount: string; ledgerQty: number | null; validUntil: string | null }>>({})

const closeGuard = useDirtyClose(() => ({ fileUrl: fileUrl.value, rowForms: rowForms.value }))

const open = async (payload: { vesselId: number; supplierDeclId: number }) => {
  vesselId.value = payload.vesselId
  decl.value = undefined
  fileUrl.value = ''
  selected.value = []
  rowForms.value = {}
  dialogVisible.value = true
  loading.value = true
  try {
    // 按需调 supplier-decl/list 拿这张卡的明细（B 区没有现成数据时用）
    const list = await DeclarationApi.getSupplierDeclList({ vesselId: payload.vesselId })
    decl.value = list?.find((d) => d.id === payload.supplierDeclId)
    if (decl.value) initRowForms(decl.value.items || [])
  } finally {
    loading.value = false
  }
}

/** 兼容两种打开方式：传整卡（B 区直接点）或只传明细（CustomsPanel 里已有数据就不重复调） */
const openWithDecl = (payload: { vesselId: number; decl: JscSupplierDeclVO }) => {
  vesselId.value = payload.vesselId
  decl.value = payload.decl
  fileUrl.value = ''
  selected.value = []
  initRowForms(payload.decl.items || [])
  dialogVisible.value = true
  closeGuard.reset()
}

const initRowForms = (items: JscInspectionItemVO[]) => {
  const forms: Record<number, { eAccount: string; ledgerQty: number | null; validUntil: string | null }> = {}
  items.forEach((item) => {
    forms[item.id] = { eAccount: item.eAccount || '', ledgerQty: item.ledgerQty ?? null, validUntil: item.ledgerValidUntil || null }
  })
  rowForms.value = forms
}

const submitForm = async () => {
  if (!decl.value || !vesselId.value || !fileUrl.value) return
  if (!selected.value.length) {
    message.warning('先勾选这份报告覆盖的商品行')
    return
  }
  const missing = selected.value.filter((item) => !rowForms.value[item.id]?.eAccount || rowForms.value[item.id]?.ledgerQty == null)
  if (missing.length) {
    message.warning(`还有 ${missing.length} 行没填电子底账号或底账数量`)
    return
  }
  submitting.value = true
  try {
    await DeclarationApi.recordInspectionReport({
      vesselId: vesselId.value,
      supplierDeclId: decl.value.id,
      fileUrl: fileUrl.value,
      fileName: fileNameOf(fileUrl.value),
      items: selected.value.map((item) => ({
        inspectionItemId: item.id,
        eAccount: rowForms.value[item.id].eAccount,
        ledgerQty: rowForms.value[item.id].ledgerQty!,
        validUntil: rowForms.value[item.id].validUntil || null
      }))
    })
    message.success('报告已回传')
    dialogVisible.value = false
    emit('success')
  } finally {
    submitting.value = false
  }
}

const fileNameOf = (url: string) => {
  try {
    return decodeURIComponent(url.split('/').pop() || '') || '商检报告'
  } catch {
    return '商检报告'
  }
}

defineExpose({ open, openWithDecl })
</script>
