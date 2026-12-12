<template>
  <Dialog v-model="visible" :title="`标记已发清关放行单 · ${voyage}`" width="540px">
    <el-form label-position="top">
      <el-form-item label="清关公司（谁来清关，方便留底）">
        <el-select
          v-model="formData.clearanceProviderId"
          filterable
          clearable
          placeholder="选择目的港清关公司（选填）"
          class="w-1/1"
        >
          <el-option
            v-for="sp in providerOptions"
            :key="sp.id"
            :label="sp.servicePort ? `${sp.name}（${sp.servicePort}）` : sp.name"
            :value="sp.id!"
          />
        </el-select>
      </el-form-item>

      <el-form-item label="发送方式 / 备注（选填，点快捷标签或手写）">
        <div class="flex flex-wrap gap-6px mb-8px w-full">
          <el-button
            v-for="chip in QUICK_NOTES"
            :key="chip.label"
            size="small"
            round
            :type="formData.clearanceSentNote === chip.text ? 'primary' : 'default'"
            plain
            @click="formData.clearanceSentNote = chip.text"
          >
            {{ chip.label }}
          </el-button>
        </div>
        <el-input
          v-model="formData.clearanceSentNote"
          placeholder="如：已通过邮件/微信把放行单发给清关行对接人"
          maxlength="300"
        />
      </el-form-item>

      <el-form-item label="上传放行单 / 邮件截图 / 聊天记录截图（非必填，可传多份，也可直接跳过）">
        <div class="w-full">
          <el-upload
            :show-file-list="false"
            :http-request="handleUpload"
            accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.xls,.xlsx"
            multiple
          >
            <el-button type="primary" plain size="small" :loading="uploading">
              + 上传凭证文件（可多选）
            </el-button>
          </el-upload>
          <div v-if="formData.clearanceFiles.length" class="flex flex-wrap gap-6px mt-10px">
            <el-tag
              v-for="(f, idx) in formData.clearanceFiles"
              :key="`${f.url}-${idx}`"
              closable
              type="primary"
              effect="plain"
              @close="formData.clearanceFiles.splice(idx, 1)"
            >
              <a :href="f.url" target="_blank" rel="noopener noreferrer" class="hover:underline">
                {{ f.name }}
              </a>
            </el-tag>
          </div>
          <div v-else class="mt-6px text-12px text-gray-400">
            暂未添加文件（不传也可以直接点「确认已发送」）
          </div>
        </div>
      </el-form-item>
    </el-form>

    <template #footer>
      <div class="flex items-center justify-between w-full">
        <span class="text-12px text-gray-500">确认后立刻消除到港前 15 天清关预警</span>
        <div>
          <el-button @click="visible = false">取消</el-button>
          <el-button type="primary" :loading="submitting" @click="handleSubmit">确认已发送</el-button>
        </div>
      </div>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import type { UploadRequestOptions } from 'element-plus'
import * as FileApi from '@/api/infra/file'
import * as SimpleApi from '@/api/jsc/shipping/simple'
import type { SimpleFileItem } from '@/api/jsc/shipping/simple'
import { getSimpleServiceProviderList, type JscServiceProviderVO } from '@/api/jsc/basedata/service-provider'

defineOptions({ name: 'JscSimpleClearanceSendDialog' })

const QUICK_NOTES = [
  { label: '邮件发送', text: '已邮件发给清关公司' },
  { label: '微信发送', text: '已微信发给清关对接人' },
  { label: '货代转发', text: '已由货代转发给目的港清关' },
  { label: '正本寄出', text: '已寄正本提单/放行文件' }
]

const message = useMessage()
const emit = defineEmits<{ success: [] }>()

const visible = ref(false)
const submitting = ref(false)
const uploading = ref(false)
const voyage = ref('')
const providerOptions = ref<JscServiceProviderVO[]>([])

const formData = reactive({
  vesselId: 0,
  clearanceProviderId: undefined as number | undefined,
  clearanceSentNote: '',
  clearanceFiles: [] as SimpleFileItem[]
})

const loadProviders = async () => {
  try {
    providerOptions.value = await getSimpleServiceProviderList()
  } catch {
    providerOptions.value = []
  }
}

const open = (payload: {
  vesselId: number
  voyage: string
  clearanceProviderId?: number | null
  clearanceSentNote?: string
  clearanceFiles?: SimpleFileItem[]
}) => {
  voyage.value = payload.voyage
  formData.vesselId = payload.vesselId
  formData.clearanceProviderId = payload.clearanceProviderId ?? undefined
  formData.clearanceSentNote = payload.clearanceSentNote || ''
  formData.clearanceFiles = (payload.clearanceFiles || []).map((f) => ({ ...f }))
  visible.value = true
  loadProviders()
}

const handleUpload = async (options: UploadRequestOptions) => {
  uploading.value = true
  try {
    const res: any = await FileApi.updateFile({ file: options.file, directory: 'jsc/simple-clearance' })
    const url = typeof res === 'string' ? res : res?.data
    if (!url) {
      message.error('文件上传失败，未返回文件地址')
      return
    }
    formData.clearanceFiles.push({
      name: options.file.name,
      url,
      category: 'CLEARANCE'
    })
    message.success(`已上传：${options.file.name}`)
  } finally {
    uploading.value = false
  }
}

const handleSubmit = async () => {
  submitting.value = true
  try {
    await SimpleApi.markClearanceSent({
      vesselId: formData.vesselId,
      clearanceProviderId: formData.clearanceProviderId ?? null,
      clearanceSentNote: formData.clearanceSentNote.trim() || undefined,
      clearanceFiles: formData.clearanceFiles
    })
    message.success('已标记发送清关放行单')
    visible.value = false
    emit('success')
  } finally {
    submitting.value = false
  }
}

defineExpose({ open })
</script>
