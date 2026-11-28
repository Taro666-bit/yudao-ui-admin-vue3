<template>
  <!-- 导入弹窗（03 〇节「导入弹窗」）：下载模板 → 上传 Excel → 系统先查必填项和重复；整批全部通过才导入 -->
  <Dialog v-model="dialogVisible" :title="title" :width="hasErrors ? 960 : 480">
    <div class="flex items-center gap-10px">
      <span class="jsc-step-no">1</span>
      <span>下载模板，按模板填写</span>
      <el-button link type="primary" @click="downloadTemplate">
        <Icon icon="ep:download" class="mr-3px" />下载模板
      </el-button>
    </div>
    <div class="mt-14px flex items-center gap-10px">
      <span class="jsc-step-no">2</span>
      <span>上传填好的 Excel，整批全部通过才导入</span>
    </div>
    <el-upload
      v-model:file-list="fileList"
      class="mt-10px"
      drag
      accept=".xlsx, .xls"
      :auto-upload="false"
      :limit="1"
      :on-change="onFileChange"
      :on-remove="onFileRemove"
      :on-exceed="onExceed"
    >
      <Icon icon="ep:upload-filled" :size="40" class="text-gray-300" />
      <div class="el-upload__text">将文件拖到此处，或<em>点击上传</em></div>
      <template #tip>
        <div class="el-upload__tip">仅允许导入 xls、xlsx 格式文件。</div>
      </template>
    </el-upload>

    <!-- ③ 有问题的逐行列出：第几行、哪一列、什么问题 -->
    <template v-if="result && hasErrors">
      <el-alert
        class="mt-16px"
        type="warning"
        show-icon
        :closable="false"
        :title="`共 ${result.total} 行，${result.errorCount} 行有问题，整批未导入。请改完重新上传。`"
      />
      <el-table :data="result.errors" border max-height="320" class="mt-10px">
        <el-table-column label="第几行" prop="row" width="90" align="center" />
        <el-table-column label="哪一列" prop="column" width="220" show-overflow-tooltip />
        <el-table-column label="什么问题" prop="message" min-width="240" show-overflow-tooltip />
      </el-table>
    </template>

    <template #footer>
      <el-button @click="dialogVisible = false">取 消</el-button>
      <el-button v-if="result && hasErrors" type="primary" plain @click="downloadErrors">
        <Icon icon="ep:download" class="mr-5px" />下载错误行
      </el-button>
      <el-button type="primary" :loading="uploading" :disabled="!file" @click="submitForm">
        确 定
      </el-button>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import download from '@/utils/download'
import type { JscImportResultVO } from '@/api/jsc/common/import'

/**
 * Excel 导入弹窗（商品、供应商、服务商、店铺、海外仓、HS 编码六类档案共用）。
 * 怎么取模板、怎么上传由使用方传入（各档案的 import-template / import 接口不一样）。
 */
defineOptions({ name: 'JscImportDialog' })

const props = defineProps<{
  title: string // 弹窗标题，如“导入供应商”
  templateName: string // 模板文件名，如“供应商导入模板.xlsx”
  /** 下载模板（各档案的 import-template 接口，返回 Blob） */
  getTemplate: () => Promise<Blob>
  /** 上传并导入（各档案的 import 接口，入参 FormData 里的字段名是 file） */
  importer: (data: FormData) => Promise<JscImportResultVO>
}>()

const emit = defineEmits<{ success: [] }>()

const message = useMessage()

const dialogVisible = ref(false)
const uploading = ref(false)
const fileList = ref([])
const file = ref<File>()
const result = ref<JscImportResultVO>()
const hasErrors = computed(() => !!result.value && result.value.errorCount > 0)

/** 打开弹窗 */
const open = () => {
  dialogVisible.value = true
  reset()
}
defineExpose({ open })

const reset = () => {
  result.value = undefined
  file.value = undefined
  fileList.value = []
}

const onFileChange = (uploadFile: any) => {
  file.value = uploadFile.raw
  result.value = undefined
}
const onFileRemove = () => {
  file.value = undefined
}
const onExceed = () => {
  message.error('最多只能上传一个文件！')
}

/** 下载模板 */
const downloadTemplate = async () => {
  const res = await props.getTemplate()
  download.excel(res, props.templateName)
}

/** 上传并导入 */
const submitForm = async () => {
  if (!file.value) {
    message.error('请上传文件')
    return
  }
  const data = new FormData()
  data.append('file', file.value)
  uploading.value = true
  try {
    const res = await props.importer(data)
    result.value = res
    if (!res.errorCount) {
      message.success(`成功导入 ${res.total} 条`)
      dialogVisible.value = false
      emit('success')
    }
  } finally {
    uploading.value = false
  }
}

/** 下载错误行：把后端返回的错误清单导成 CSV（行号、列、问题），Excel / WPS 可直接打开 */
const downloadErrors = () => {
  const errors = result.value?.errors || []
  const escape = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`
  const lines = [['行号', '列', '问题'], ...errors.map((e) => [e.row, e.column, e.message])]
  const csv = '\ufeff' + lines.map((line) => line.map(escape).join(',')).join('\r\n')
  download.excel(
    new Blob([csv], { type: 'text/csv;charset=utf-8' }),
    `${props.title}-错误行.csv`
  )
}
</script>

<style lang="scss" scoped>
.jsc-step-no {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background-color: var(--el-color-primary);
  color: #fff;
  font-size: 12px;
  flex-shrink: 0;
}
</style>
