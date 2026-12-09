<template>
  <div class="w-full">
    <div class="flex w-full items-center gap-6px">
      <!-- 商品分类：树选，只能选叶子 -->
      <el-tree-select
        v-if="isTree"
        v-model="inner"
        :data="treeData"
        :props="treeProps"
        node-key="id"
        filterable
        default-expand-all
        :placeholder="placeholder"
        :disabled="disabled"
        :clearable="clearable"
        :loading="loading"
        class="min-w-0 flex-1"
        @change="onChange"
      />
      <!-- 其它档案：下拉，可搜索 -->
      <el-select
        v-else
        v-model="inner"
        class="min-w-0 flex-1"
        filterable
        :clearable="clearable"
        :filter-method="onFilter"
        :placeholder="placeholder"
        :disabled="disabled"
        :loading="loading"
        :no-data-text="noDataText || noMatchText"
        @change="onChange"
        @visible-change="onVisibleChange"
      >
        <el-option v-for="item in filteredOptions" :key="item.id" :label="labelOf(item)" :value="item.id!" />
        <!-- 商品：不放 +新建（正式商品只能从选品审批通过产生），下拉底部给去「选品记录」提交的链接 -->
        <template v-if="archive === 'product' && canSubmitSelection" #footer>
          <el-link type="primary" :underline="false" @click="goSelection">
            没有这个品？去「选品记录」提交
          </el-link>
        </template>
      </el-select>
      <!-- 下拉右侧的“+”小按钮：只有四类档案、且持该档案的 create 标识才显示 -->
      <el-button
        v-if="showPlus"
        v-hasPermi="[plusPermission]"
        type="primary"
        plain
        title="新建"
        @click="quickCreateRef?.open()"
      >
        <Icon icon="ep:plus" />
      </el-button>
    </div>
    <ArchiveQuickCreate v-if="showPlus" ref="quickCreateRef" :archive="archive" @created="onCreated" />
  </div>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router'
import { handleTree } from '@/utils/tree'
import { hasPermission } from '@/directives/permission/hasPermi'
import ArchiveQuickCreate from './ArchiveQuickCreate.vue'
import {
  JSC_ARCHIVE_LABEL,
  JSC_ARCHIVE_PLUS_PERMISSION,
  JSC_ARCHIVE_TITLE,
  getArchiveSimpleList,
  type JscArchive,
  type JscArchiveVO
} from './archiveRegistry'

/**
 * 档案下拉 + 可选【+新建】。
 * plusNew 只有供应商、服务商、收货人抬头、商品分类四类才生效（这里再挡一道：没在表里的档案即使传了也不显示）。
 * 项目、店铺、海外仓、我方抬头、商品：搜索不到时下拉底部提示（noMatchText）。
 */
defineOptions({ name: 'ArchiveSelect' })

const props = withDefaults(
  defineProps<{
    archive: JscArchive
    modelValue?: number | null
    /** 是否显示下拉右侧的 +（还要有该档案的 create 权限） */
    plusNew?: boolean
    /** +按钮用的权限标识，默认取该档案自己的 create 标识 */
    plusPermission?: string
    placeholder?: string
    disabled?: boolean
    clearable?: boolean
    /** 取下拉数据时透传给后端的筛选（如收货人按目的国 countryCode） */
    params?: Record<string, any>
    /** 取回来后在本地再过滤一道（如店铺只列某个项目下的） */
    filter?: (item: JscArchiveVO) => boolean
    /**
     * 下拉为空时显示的话（v1.23）。不传 = 用原来的 noMatchText（搜索不到 / 请联系管理员添加）；
     * 传了就整个盖掉——给「过滤后确实没有可选项」的场合说一句更贴切的话（如"你名下还没有店铺"）
     */
    noDataText?: string
  }>(),
  {
    modelValue: undefined,
    plusNew: false,
    plusPermission: undefined,
    placeholder: undefined,
    disabled: false,
    clearable: true,
    params: undefined,
    filter: undefined,
    noDataText: undefined
  }
)

const emit = defineEmits<{
  'update:modelValue': [value: number | undefined]
  change: [record: JscArchiveVO | undefined]
}>()

const loading = ref(false)
const options = ref<JscArchiveVO[]>([])
const keyword = ref('')
const quickCreateRef = ref<InstanceType<typeof ArchiveQuickCreate>>()

const isTree = computed(() => props.archive === 'category')
const labelOf = (item: JscArchiveVO) => JSC_ARCHIVE_LABEL[props.archive](item) || String(item.id)
const placeholder = computed(
  () => props.placeholder ?? `请选择${JSC_ARCHIVE_TITLE[props.archive]}`
)

/** +新建：四类档案才有，且要有权限 */
const plusPermission = computed(
  () => props.plusPermission ?? JSC_ARCHIVE_PLUS_PERMISSION[props.archive] ?? ''
)
const showPlus = computed(
  () =>
    props.plusNew &&
    !!JSC_ARCHIVE_PLUS_PERMISSION[props.archive] &&
    (!plusPermission.value || hasPermission([plusPermission.value]))
)

/** 商品下拉底部的链接：有提交选品权限的人才给点。
 *  v1.19：采购线（持采购审批 / 转为商品）没有运营菜单，链接指到采购模块「选品审批」页；运营线照旧到运营「选品记录」 */
const canSubmitSelection = hasPermission(['jsc:selection:submit'])
const selectionEntryPath = hasPermission(['jsc:selection:approve-purchaser', 'jsc:selection:convert'])
  ? '/jsc/purchase/selection-approve'
  : '/jsc/operation/selection'
const router = useRouter()
const goSelection = () => {
  router.push({ path: selectionEntryPath })
}

/** 搜索不到时的提示（03：不放 +新建 的四类 → “请联系管理员添加”；带 +新建 的 → 点 + 新建；商品 → 下拉底部的链接） */
const noMatchText = computed(() => {
  if (props.archive === 'product') return '没有找到该商品'
  if (JSC_ARCHIVE_PLUS_PERMISSION[props.archive] && showPlus.value) return '没有找到？点右侧「+」新建'
  return '没有找到？请联系管理员添加'
})

const filteredOptions = computed(() => {
  const list = props.filter ? options.value.filter(props.filter) : options.value
  const kw = keyword.value.trim().toLowerCase()
  if (!kw) return list
  return list.filter((item) => labelOf(item).toLowerCase().includes(kw))
})
const treeData = computed(() => (isTree.value ? handleTree(options.value as any[]) : []))
/** 只能选叶子：有子节点的不让选 */
const treeProps = {
  label: 'name',
  value: 'id',
  children: 'children',
  disabled: (data: JscArchiveVO) => !!(data.children && data.children.length)
}

const inner = computed({
  get: () => props.modelValue ?? undefined,
  set: (value: number | undefined) => emit('update:modelValue', value)
})

const onFilter = (query: string) => {
  keyword.value = query
}
const onVisibleChange = (visible: boolean) => {
  if (!visible) keyword.value = ''
}
const onChange = (value: number | undefined) => {
  emit('change', options.value.find((item) => item.id === value))
}

const loadList = async () => {
  loading.value = true
  try {
    options.value = (await getArchiveSimpleList(props.archive, props.params)) || []
  } finally {
    loading.value = false
  }
}
/** v1.23：父组件要知道"过滤后到底有几项可选、第一项是谁"（如提交选品弹窗：项目只有 1 个就自动带出）。只读，不给改 */
const getOptionCount = () => filteredOptions.value.length
const getFirstOptionId = (): number | undefined => filteredOptions.value[0]?.id
/**
 * v1.23：首次挂载那次取数的 promise。父组件要等"选项到了"再判（await 它），不用自己再 reload 打一次接口。
 * 只保证首次；params 变化触发的重取不在这里。
 */
let resolveLoaded: () => void = () => {}
const whenLoaded = new Promise<void>((resolve) => { resolveLoaded = resolve })
defineExpose({ reload: loadList, getOptionCount, getFirstOptionId, whenLoaded })

/** +新建保存后：重新取数，自动选中刚建的那条（被筛选条件挡在下拉外的，也补进选项里，免得只显示 id） */
const onCreated = async (record: JscArchiveVO) => {
  await loadList()
  if (record.id != null && !options.value.some((item) => item.id === record.id)) {
    options.value.push(record)
  }
  inner.value = record.id
  emit('change', record)
}

watch(() => props.params, loadList, { deep: true })
onMounted(async () => {
  await loadList()
  resolveLoaded()
})
</script>
