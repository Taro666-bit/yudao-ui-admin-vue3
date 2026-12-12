<template>
  <Dialog
    v-model="visible"
    :title="formData.id ? '编辑出口报关单' : '新增一张出口报关单'"
    width="780px"
  >
    <el-alert type="info" :closable="false" class="!mb-12px">
      <template #title>
        跨柜合 1 单 = 把不同柜子的行勾进同一张报关单；1 柜拆多单 = 把同一个柜子的不同 SKU 勾进不同报关单（买单行自动排除；勾选已被其他报关单关联的行时会自动转移归属）。
      </template>
    </el-alert>

    <el-form :model="formData" label-width="88px" class="mb-10px">
      <el-row :gutter="16">
        <el-col :span="12">
          <el-form-item label="报关单号">
            <el-input
              v-model="formData.declNo"
              placeholder="选填，如 310120260513878299"
              maxlength="100"
            />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="备注">
            <el-input v-model="formData.remark" placeholder="选填" maxlength="300" />
          </el-form-item>
        </el-col>
        <el-col :span="24">
          <el-form-item label="报关单文件">
            <div class="flex items-center gap-10px flex-wrap w-full">
              <el-upload
                :show-file-list="false"
                :http-request="handleUpload"
                accept=".pdf,.png,.jpg,.jpeg,.webp"
              >
                <el-button type="primary" plain size="small" :loading="uploading">
                  {{ formData.fileUrl ? '重新上传 / 替换文件' : '上传出口报关单（PDF / 图片）' }}
                </el-button>
              </el-upload>
              <template v-if="formData.fileUrl">
                <a
                  :href="formData.fileUrl"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="text-13px text-blue-500 hover:underline font-mono"
                >
                  {{ formData.fileName || '已上传文件' }}
                </a>
                <el-button link type="danger" size="small" @click="clearFile">移除</el-button>
              </template>
              <span v-else class="text-12px text-gray-400">选填，可先建记录后补文件</span>
            </div>
          </el-form-item>
        </el-col>
      </el-row>
    </el-form>

    <div class="mb-6px text-13px font-500">
      关联的正报货物明细（已选 {{ selectedIds.length }} 行）
    </div>
    <el-table
      ref="tableRef"
      :data="normalLoadRows"
      size="small"
      border
      max-height="280"
      empty-text="本出运单暂无正报装柜明细（买单货无需关联报关单）"
      @selection-change="onSelectionChange"
    >
      <el-table-column type="selection" width="42" align="center" />
      <el-table-column label="柜号" width="130" show-overflow-tooltip>
        <template #default="{ row }">
          <span class="font-mono">{{ row.containerNo || '未填柜号' }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="purchaseOrderNo" label="采购单号" width="138" />
      <el-table-column prop="supplierName" label="供应商" width="110" show-overflow-tooltip />
      <el-table-column label="SKU / 品名" min-width="150" show-overflow-tooltip>
        <template #default="{ row }">
          <span class="font-mono font-500">{{ row.productSku }}</span>
          <span class="ml-4px text-gray-500">{{ row.productName }}</span>
        </template>
      </el-table-column>
      <el-table-column label="实装 / 计划" width="95" align="right">
        <template #default="{ row }">
          {{ row.actualQty != null ? fmtInt(row.actualQty) : '-' }} / {{ fmtInt(row.planQty) }}
        </template>
      </el-table-column>
      <el-table-column label="当前归属" width="120" align="center">
        <template #default="{ row }">
          <el-tag
            v-if="row.declId && row.declId === formData.id"
            size="small"
            type="success"
          >
            本报关单
          </el-tag>
          <el-tag
            v-else-if="row.declId"
            size="small"
            type="warning"
          >
            {{ row.declNo ? `报关单#${row.declIndex}` : `报关单#${row.declIndex || '?'}` }}
          </el-tag>
          <span v-else class="text-12px text-gray-400">未关联</span>
        </template>
      </el-table-column>
    </el-table>

    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="primary" :loading="submitting" @click="handleSubmit">保存报关单</el-button>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import type { UploadRequestOptions } from 'element-plus'
import * as FileApi from '@/api/infra/file'
import * as SimpleApi from '@/api/jsc/shipping/simple'
import type {
  SimpleDeclVO,
  SimpleLoadItemVO,
  SimpleVesselDetailRespVO
} from '@/api/jsc/shipping/simple'
import { fmtInt } from '../simpleHelpers'

defineOptions({ name: 'JscSimpleDeclDialog' })

interface LoadRowWithCtr extends SimpleLoadItemVO {
  containerNo?: string
}

const message = useMessage()
const emit = defineEmits<{ success: [] }>()

const visible = ref(false)
const submitting = ref(false)
const uploading = ref(false)
const tableRef = ref()
const normalLoadRows = ref<LoadRowWithCtr[]>([])
const selectedIds = ref<number[]>([])

const formData = reactive({
  id: undefined as number | undefined,
  vesselId: 0,
  declNo: '',
  fileName: '',
  fileUrl: '',
  remark: ''
})

const open = (vessel: SimpleVesselDetailRespVO, decl?: SimpleDeclVO | null) => {
  formData.id = decl?.id
  formData.vesselId = vessel.id
  formData.declNo = decl?.declNo || ''
  formData.fileName = decl?.fileName || ''
  formData.fileUrl = decl?.fileUrl || ''
  formData.remark = decl?.remark || ''

  const rows: LoadRowWithCtr[] = []
  for (const c of vessel.containers) {
    for (const it of c.loadItems) {
      if (it.settleMethod === 'BUYOUT') continue
      rows.push({ ...it, containerNo: c.containerNo || c.containerType })
    }
  }
  normalLoadRows.value = rows

  const preChecked = new Set<number>(decl?.loadItemIds || [])
  selectedIds.value = [...preChecked]
  visible.value = true

  nextTick(() => {
    tableRef.value?.clearSelection()
    for (const r of normalLoadRows.value) {
      if (preChecked.has(r.id)) {
        tableRef.value?.toggleRowSelection(r, true)
      }
    }
  })
}

const onSelectionChange = (selection: LoadRowWithCtr[]) => {
  selectedIds.value = selection.map((s) => s.id)
}

const handleUpload = async (options: UploadRequestOptions) => {
  uploading.value = true
  try {
    const res: any = await FileApi.updateFile({ file: options.file, directory: 'jsc/simple-decl' })
    const url = typeof res === 'string' ? res : res?.data
    if (!url) {
      message.error('文件上传失败，未返回文件地址')
      return
    }
    formData.fileUrl = url
    formData.fileName = options.file.name
    message.success('文件已上传')
  } finally {
    uploading.value = false
  }
}

const clearFile = () => {
  formData.fileUrl = ''
  formData.fileName = ''
}

const handleSubmit = async () => {
  submitting.value = true
  try {
    await SimpleApi.saveSimpleDecl({
      id: formData.id,
      vesselId: formData.vesselId,
      declNo: formData.declNo.trim() || undefined,
      loadItemIds: selectedIds.value,
      fileName: formData.fileName || undefined,
      fileUrl: formData.fileUrl || undefined,
      remark: formData.remark.trim() || undefined
    })
    message.success(formData.id ? '已更新出口报关单' : '已新增出口报关单')
    visible.value = false
    emit('success')
  } finally {
    submitting.value = false
  }
}

defineExpose({ open })
</script>
