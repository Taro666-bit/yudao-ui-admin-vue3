<template>
  <Dialog v-model="dialogVisible" :title="dialogTitle" width="720px" :before-close="closeGuard.beforeClose">
    <el-form
      ref="formRef"
      v-loading="formLoading"
      :model="formData"
      :rules="formRules"
      label-width="110px"
    >
      <el-row>
        <el-col :span="12">
          <el-form-item label="项目名称" prop="name">
            <el-input v-model="formData.name" placeholder="请输入项目名称" maxlength="100" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="项目负责人" prop="ownerUserId">
            <el-select
              v-model="formData.ownerUserId"
              filterable
              placeholder="请选择运营员工"
              class="w-1/1"
            >
              <el-option v-for="owner in ownerList" :key="owner.userId" :label="owner.nickname" :value="owner.userId" />
            </el-select>
            <!-- 第 14 批 #3：只能选有运营角色（运营主管、运营员工）的员工；第 10 批 A-8：保存后自动加进成员 -->
            <div class="w-full text-12px leading-18px text-gray-400">只能选运营员工；保存后自动加入成员</div>
          </el-form-item>
        </el-col>
        <el-col :span="24">
          <el-form-item label="涉及国家/地区" prop="countryCodes">
            <el-select v-model="formData.countryCodes" multiple filterable placeholder="请选择国家/地区" class="w-1/1">
              <el-option
                v-for="dict in getStrDictOptions(DICT_TYPE.JSC_COUNTRY)"
                :key="dict.value"
                :label="dict.label"
                :value="dict.value"
              />
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="排序" prop="sort">
            <el-input-number v-model="formData.sort" :min="0" :precision="0" controls-position="right" />
            <div class="w-full text-12px leading-18px text-gray-400">下拉和列表的顺序</div>
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="状态" prop="status">
            <el-switch
              v-model="formData.status"
              :active-value="CommonStatusEnum.ENABLE"
              :inactive-value="CommonStatusEnum.DISABLE"
              active-text="启用"
              inactive-text="停用"
            />
            <div class="w-full text-12px leading-18px text-gray-400">停用后下拉里不再出现，历史单据不动</div>
          </el-form-item>
        </el-col>
      </el-row>
    </el-form>
    <template #footer>
      <el-button @click="closeGuard.close(() => (dialogVisible = false))">取 消</el-button>
      <el-button type="primary" :loading="formLoading" @click="submitForm">确 定</el-button>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import { DICT_TYPE, getStrDictOptions } from '@/utils/dict'
import { CommonStatusEnum } from '@/utils/constants'
import * as ProjectApi from '@/api/jsc/basedata/project'
import { useDirtyClose } from '@/views/jsc/components/useDirtyClose'

/** 项目 新增 / 编辑弹窗 */
defineOptions({ name: 'JscProjectForm' })

const message = useMessage()

const dialogVisible = ref(false)
const dialogTitle = ref('')
const formLoading = ref(false)
const formType = ref('')
const formRef = ref()
/* 第 14 批 #3：候选人 = 有运营角色（运营主管、运营员工）的启用用户，不再取全量用户 */
const ownerList = ref<ProjectApi.JscProjectOwnerVO[]>([])

const defaultFormData = (): ProjectApi.JscProjectVO => ({
  id: undefined,
  name: '',
  ownerUserId: undefined,
  countryCodes: [],
  sort: 0,
  status: CommonStatusEnum.ENABLE
})
const formData = ref<ProjectApi.JscProjectVO>(defaultFormData())
const closeGuard = useDirtyClose(() => formData.value)

const formRules = reactive({
  name: [{ required: true, message: '项目名称不能为空', trigger: 'blur' }],
  ownerUserId: [{ required: true, message: '项目负责人不能为空', trigger: 'change' }],
  countryCodes: [{ required: true, type: 'array', min: 1, message: '涉及国家/地区不能为空', trigger: 'change' }],
  status: [{ required: true, message: '状态不能为空', trigger: 'change' }]
})

/** 打开弹窗 */
const open = async (type: string, id?: number) => {
  dialogVisible.value = true
  dialogTitle.value = type === 'create' ? '新建项目' : '编辑项目'
  formType.value = type
  resetForm()
  if (id) {
    formLoading.value = true
    try {
      const data = await ProjectApi.getProject(id)
      formData.value = { ...data, countryCodes: data.countryCodes || [] }
      closeGuard.reset()
    } finally {
      formLoading.value = false
    }
  }
  ownerList.value = await ProjectApi.getProjectOwnerList()
}
defineExpose({ open })

const emit = defineEmits(['success'])
const submitForm = async () => {
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return
  formLoading.value = true
  try {
    const data = formData.value as unknown as ProjectApi.JscProjectVO
    if (formType.value === 'create') {
      await ProjectApi.createProject(data)
      message.success('新建成功')
    } else {
      await ProjectApi.updateProject(data)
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
  formRef.value?.clearValidate()
  closeGuard.reset()
}
</script>
