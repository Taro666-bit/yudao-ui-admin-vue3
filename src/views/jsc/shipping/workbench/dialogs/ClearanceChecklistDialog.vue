<template>
  <!-- 清关资料清单弹窗（带明细表，960px；03 页签④ 区块 3）：资料名称、已齐（勾了变绿）、附件；【增行】【删行】；【保存】整体替换 -->
  <Dialog
    v-model="dialogVisible"
    title="目的港清关资料清单"
    width="960px"
    :before-close="closeGuard.beforeClose"
  >
    <div class="mb-8px flex items-center justify-between">
      <span class="text-13px text-gray-500">只打勾 + 传附件，不生成文件；系统带的默认行可以删，删了不再补回。</span>
      <el-button type="primary" plain size="small" @click="addRow" v-hasPermi="['jsc:clearance-checklist:update']">
        <Icon icon="ep:plus" class="mr-3px" />增行
      </el-button>
    </div>
    <el-table :data="items" border size="small" max-height="440">
      <el-table-column label="已齐" width="80" align="center">
        <template #default="{ row }">
          <!-- 勾了变绿；没勾的默认色（不催） -->
          <el-checkbox v-model="row.checked" @change="recalcSort" />
        </template>
      </el-table-column>
      <el-table-column label="资料名称" min-width="260">
        <template #default="{ row }">
          <el-input v-model="row.itemName" size="small" />
          <span v-if="row.source === 'SYSTEM' && row.id" class="ml-4px text-12px text-gray-400">系统</span>
        </template>
      </el-table-column>
      <el-table-column label="附件" min-width="260">
        <template #default="{ row }">
          <UploadFile v-model="row.fileUrl" :limit="1" :file-type="['pdf', 'png', 'jpg', 'jpeg']" :is-show-tip="false" />
        </template>
      </el-table-column>
      <el-table-column label="操作" width="80" align="center">
        <template #default="{ $index }">
          <el-button link type="danger" @click="removeRow($index)" v-hasPermi="['jsc:clearance-checklist:update']">删行</el-button>
        </template>
      </el-table-column>
    </el-table>
    <template #footer>
      <el-button @click="closeGuard.close(() => (dialogVisible = false))">取 消</el-button>
      <el-button type="primary" :loading="loading" @click="submitForm" v-hasPermi="['jsc:clearance-checklist:update']">保 存</el-button>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import * as ChecklistApi from '@/api/jsc/shipping/clearance-checklist'
import type { JscClearanceChecklistItemVO } from '@/api/jsc/shipping/clearance-checklist'
import { useDirtyClose } from '@/views/jsc/components/useDirtyClose'

/** 清关资料清单（03 页签④ 区块 3）：系统给默认行（按目的国），物流可增行删行；保存 = 整体替换；无状态限制 */
defineOptions({ name: 'JscClearanceChecklistDialog' })

const message = useMessage()
const emit = defineEmits<{ success: [] }>()

const dialogVisible = ref(false)
const loading = ref(false)
const vesselId = ref<number>()
const items = ref<JscClearanceChecklistItemVO[]>([])
let keySeed = 0

const closeGuard = useDirtyClose(() => items.value)

/** 打开：传船讯 id，拉清单 */
const open = async (id: number) => {
  vesselId.value = id
  items.value = []
  dialogVisible.value = true
  const list = await ChecklistApi.getClearanceChecklist(id)
  items.value = (list || []).map((it) => ({ ...it, checked: !!it.checked, fileUrl: it.fileUrl || '', _key: ++keySeed }))
  recalcSort()
  closeGuard.reset()
}

const recalcSort = () => {
  items.value.forEach((it, index) => (it.sort = index))
}

const addRow = () => {
  items.value.push({ itemName: '', checked: false, fileUrl: '', sort: items.value.length, source: 'USER', _key: ++keySeed })
}

const removeRow = (index: number) => {
  items.value.splice(index, 1)
  recalcSort()
}

const submitForm = async () => {
  if (!vesselId.value) return
  if (items.value.some((it) => !it.itemName.trim())) {
    message.warning('资料名称不能为空')
    return
  }
  loading.value = true
  try {
    // 整体替换：id 非空的更新、id 空的插入、不在请求里的逻辑删
    await ChecklistApi.saveClearanceChecklist({
      vesselId: vesselId.value,
      items: items.value.map((it, index) => ({
        id: it.id,
        itemName: it.itemName.trim(),
        checked: !!it.checked,
        fileUrl: it.fileUrl || null,
        sort: index
      }))
    })
    message.success('清关资料清单已保存')
    dialogVisible.value = false
    emit('success')
  } finally {
    loading.value = false
  }
}

defineExpose({ open })
</script>
