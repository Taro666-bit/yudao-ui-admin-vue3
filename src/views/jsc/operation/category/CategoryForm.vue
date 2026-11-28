<template>
  <Dialog v-model="dialogVisible" :title="dialogTitle" width="720px" :before-close="closeGuard.beforeClose">
    <el-form
      ref="formRef"
      v-loading="formLoading"
      :model="formData"
      :rules="formRules"
      label-width="90px"
    >
      <el-form-item label="上级分类" prop="parentId">
        <el-tree-select
          v-model="formData.parentId"
          :data="parentTree"
          :props="treeProps"
          node-key="id"
          check-strictly
          default-expand-all
          placeholder="不选 = 一级分类"
          clearable
          class="w-1/1"
        />
        <div class="w-full text-12px leading-18px text-gray-400">层级不固定，可挪；空 = 一级分类</div>
      </el-form-item>
      <el-form-item label="分类名称" prop="name">
        <el-input v-model="formData.name" placeholder="请输入分类名称" maxlength="100" />
      </el-form-item>
      <el-form-item label="分类编码" prop="code">
        <el-input v-model="formData.code" placeholder="2–4 位大写字母或数字" maxlength="8" />
        <div class="w-full text-12px leading-18px text-gray-400">
          叶子分类必填（中间分类可不填）；新商品 SKU 编码 = 分类编码 + 5 位流水
        </div>
      </el-form-item>
      <el-form-item label="排序" prop="sort">
        <el-input-number v-model="formData.sort" :min="0" :precision="0" controls-position="right" />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="closeGuard.close(() => (dialogVisible = false))">取 消</el-button>
      <el-button type="primary" :loading="formLoading" @click="submitForm">确 定</el-button>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import { handleTree } from '@/utils/tree'
import * as CategoryApi from '@/api/jsc/basedata/category'
import { useDirtyClose } from '@/views/jsc/components/useDirtyClose'

/**
 * 商品分类节点弹窗：分类名称、上级分类、分类编码、排序。
 * 打开方式：open('create', undefined, 父id | 0)、open('update', id)。
 */
defineOptions({ name: 'JscCategoryForm' })

const message = useMessage()

const dialogVisible = ref(false)
const dialogTitle = ref('')
const formLoading = ref(false)
const formType = ref('')
const formRef = ref()
const parentTree = ref<CategoryApi.JscCategoryVO[]>([])
/** el-tree-select 的取值映射：value 对应 id（写成变量，不写内联对象） */
const treeProps = { label: 'name', value: 'id', children: 'children' }
/** 正在编辑的节点（编辑时判断它是不是叶子：叶子才必须有分类编码） */
const editingNode = ref<CategoryApi.JscCategoryVO>()

const defaultFormData = (): CategoryApi.JscCategoryVO => ({
  id: undefined,
  name: '',
  parentId: 0,
  code: '',
  sort: 0
})
const formData = ref<CategoryApi.JscCategoryVO>(defaultFormData())
const closeGuard = useDirtyClose(() => formData.value)

/** 叶子分类（新建的一定是叶子；编辑的节点没有子节点）必须有分类编码：2–4 位大写字母或数字 */
const codeRequired = computed(
  () => formType.value === 'create' || !(editingNode.value?.children && editingNode.value.children.length > 0)
)
const formRules = computed(() => ({
  name: [{ required: true, message: '分类名称不能为空', trigger: 'blur' }],
  code: [
    {
      validator: (_rule: any, value: string | undefined, callback: (error?: Error) => void) => {
        if (!value) {
          return codeRequired.value ? callback(new Error('叶子分类的分类编码不能为空')) : callback()
        }
        return /^[A-Z0-9]{2,4}$/.test(value) ? callback() : callback(new Error('2–4 位大写字母或数字'))
      },
      trigger: 'blur'
    }
  ]
}))

/** 打开弹窗 */
const open = async (type: string, id?: number, parentId?: number) => {
  dialogVisible.value = true
  formType.value = type
  resetForm()
  // 上级分类下拉：第一项是“（作为一级分类）”
  const list = await CategoryApi.getSimpleCategoryList()
  const selfId = id
  // 编辑时不能把自己选成上级（选到自己的子孙会成环，由后端拦）
  const tree = handleTree(
    list.filter((item) => item.id !== selfId).map((item) => ({ ...item }))
  )
  parentTree.value = [{ id: 0, name: '（作为一级分类）', children: tree }]
  if (type === 'create') {
    dialogTitle.value = parentId ? '新增子分类' : '新增一级分类'
    formData.value.parentId = parentId || 0
  } else {
    dialogTitle.value = '编辑分类'
    formLoading.value = true
    try {
      const data = await CategoryApi.getCategory(id!)
      editingNode.value = data
      formData.value = { ...data, parentId: data.parentId || 0, code: data.code || '' }
    } finally {
      formLoading.value = false
    }
  }
  closeGuard.reset()
}
defineExpose({ open })

const emit = defineEmits(['success'])
const submitForm = async () => {
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return
  formLoading.value = true
  try {
    const data = { ...formData.value, children: undefined }
    if (formType.value === 'create') {
      await CategoryApi.createCategory(data)
      message.success('新建成功')
    } else {
      await CategoryApi.updateCategory(data)
      message.success('保存成功')
    }
    dialogVisible.value = false
    emit('success')
  } finally {
    formLoading.value = false
  }
}

const resetForm = () => {
  formData.value = defaultFormData()
  editingNode.value = undefined
  formRef.value?.clearValidate()
  closeGuard.reset()
}
</script>
