<template>
  <!-- HS 编码下拉：远程搜 HS 编码档案，可手填档案里没有的编码（是否“同时加入 HS 档案”由使用处自己放勾选框） -->
  <el-select
    v-model="inner"
    class="w-1/1"
    filterable
    remote
    clearable
    allow-create
    default-first-option
    :remote-method="search"
    :loading="loading"
    :disabled="disabled"
    :placeholder="placeholder"
    @change="onChange"
  >
    <el-option
      v-for="item in options"
      :key="item.code"
      :label="`${item.code} ${item.name}`"
      :value="item.code"
    />
  </el-select>
</template>

<script setup lang="ts">
import * as HsCodeApi from '@/api/jsc/basedata/hs-code'

/**
 * HS 编码下拉（搜 HS 编码档案，可手填）。
 * change 事件带选中的那条档案记录；手填的新编码没有档案记录，record 为 undefined。
 */
defineOptions({ name: 'JscHsCodeSelect' })

const props = withDefaults(
  defineProps<{
    modelValue?: string | null
    disabled?: boolean
    placeholder?: string
  }>(),
  { modelValue: undefined, disabled: false, placeholder: '输入编码或品名搜索' }
)

const emit = defineEmits<{
  'update:modelValue': [value: string | undefined]
  change: [code: string | undefined, record: HsCodeApi.JscHsCodeVO | undefined]
}>()

const loading = ref(false)
const options = ref<HsCodeApi.JscHsCodeVO[]>([])

const inner = computed({
  get: () => props.modelValue || undefined,
  set: (value: string | undefined) => emit('update:modelValue', value)
})

const search = async (keyword: string) => {
  loading.value = true
  try {
    const data = await HsCodeApi.getHsCodePage({ pageNo: 1, pageSize: 20, keyword: keyword.trim() })
    options.value = data.list
  } finally {
    loading.value = false
  }
}

const onChange = (code: string | undefined) => {
  emit('change', code, options.value.find((item) => item.code === code))
}

onMounted(() => {
  // 打开时先带一页档案，点开下拉就有东西可选
  search('')
})
</script>
