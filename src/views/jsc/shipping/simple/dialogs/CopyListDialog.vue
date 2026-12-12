<template>
  <Dialog v-model="visible" :title="title" width="640px">
    <div v-if="desc" class="mb-10px text-13px text-gray-500">{{ desc }}</div>
    <pre class="copy-pre">{{ content }}</pre>
    <template #footer>
      <el-button @click="visible = false">关闭</el-button>
      <el-button type="primary" @click="handleCopy">一键复制</el-button>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
defineOptions({ name: 'JscSimpleCopyListDialog' })

const message = useMessage()
const visible = ref(false)
const title = ref('清单')
const desc = ref('')
const content = ref('')

const open = (payload: { title: string; desc?: string; content: string }) => {
  title.value = payload.title
  desc.value = payload.desc || ''
  content.value = payload.content
  visible.value = true
}

const handleCopy = async () => {
  try {
    await navigator.clipboard.writeText(content.value)
    message.success('已复制到剪贴板')
  } catch {
    const ta = document.createElement('textarea')
    ta.value = content.value
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    document.execCommand('copy')
    document.body.removeChild(ta)
    message.success('已复制到剪贴板')
  }
}

defineExpose({ open })
</script>

<style scoped lang="scss">
.copy-pre {
  margin: 0;
  padding: 12px 14px;
  border-radius: 6px;
  border: 1px solid var(--el-border-color-light);
  background: var(--el-fill-color-lighter);
  color: var(--el-text-color-primary);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
  line-height: 1.7;
  white-space: pre-wrap;
  word-break: break-all;
  max-height: 440px;
  overflow: auto;
}
</style>
