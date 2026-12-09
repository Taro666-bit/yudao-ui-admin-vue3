<template>
  <Dialog v-model="dialogVisible" :title="dialogTitle" width="720px" :before-close="closeGuard.beforeClose">
    <el-form
      ref="formRef"
      v-loading="formLoading"
      :model="formData"
      :rules="formRules"
      label-width="100px"
    >
      <el-row>
        <el-col :span="12">
          <el-form-item label="店铺名称" prop="name">
            <el-input v-model="formData.name" placeholder="请输入店铺名称" maxlength="100" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <!-- 项目归超管维护：下拉旁不放 +新建，找不到时提示“请联系管理员添加” -->
          <el-form-item label="所属项目" prop="projectId">
            <ArchiveSelect archive="project" v-model="formData.projectId" @change="onProjectChange" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="国家/地区" prop="countryCode">
            <el-select v-model="formData.countryCode" filterable placeholder="请选择国家/地区" class="w-1/1">
              <el-option
                v-for="dict in countryOptions"
                :key="dict.value"
                :label="dict.label"
                :value="dict.value"
              />
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="平台" prop="platformCode">
            <el-select v-model="formData.platformCode" filterable placeholder="请选择平台" class="w-1/1">
              <el-option
                v-for="dict in getStrDictOptions(DICT_TYPE.JSC_PLATFORM)"
                :key="dict.value"
                :label="dict.label"
                :value="dict.value"
              />
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="运营员工" prop="operatorUserId">
            <el-select
              v-model="formData.operatorUserId"
              filterable
              placeholder="请选择运营员工"
              class="w-1/1"
              :loading="operatorLoading"
              :no-data-text="formData.projectId ? '先去「项目」页把人加进成员' : '请先选择所属项目'"
            >
              <el-option v-for="user in operatorOptions" :key="user.id" :label="user.nickname" :value="user.id" />
            </el-select>
            <div class="w-full text-12px leading-18px text-gray-400">
              只能选所属项目的成员；只作默认负责人提示，不作权限依据
            </div>
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="绑定海外仓" prop="warehouseId">
            <ArchiveSelect archive="warehouse" v-model="formData.warehouseId" />
            <div class="w-full text-12px leading-18px text-gray-400">采购单选了店铺就带出这个仓</div>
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
import { DICT_TYPE, getStrDictOptions, type StringDictDataType } from '@/utils/dict'
import { CommonStatusEnum } from '@/utils/constants'
import * as ProjectApi from '@/api/jsc/basedata/project'
import * as ShopApi from '@/api/jsc/basedata/shop'
import ArchiveSelect from '@/views/jsc/components/ArchiveSelect.vue'
import type { JscArchiveVO } from '@/views/jsc/components/archiveRegistry'
import { useDirtyClose } from '@/views/jsc/components/useDirtyClose'

/** 店铺 新增 / 编辑弹窗 */
defineOptions({ name: 'JscShopForm' })

const message = useMessage()

const dialogVisible = ref(false)
const dialogTitle = ref('')
const formLoading = ref(false)
const formType = ref('')
const formRef = ref()
/** 运营员工候选 = 所属项目的成员 ∩ 持运营角色（运营主管、运营员工）的启用用户（v1.21「先项目、后店铺」） */
type OperatorUser = { id: number; nickname: string }
const operatorOptions = ref<OperatorUser[]>([])
const operatorLoading = ref(false)

const defaultFormData = (): ShopApi.JscShopVO => ({
  id: undefined,
  name: '',
  projectId: undefined,
  countryCode: undefined,
  platformCode: undefined,
  operatorUserId: undefined,
  warehouseId: undefined,
  status: CommonStatusEnum.ENABLE
})
const formData = ref<ShopApi.JscShopVO>(defaultFormData())
const closeGuard = useDirtyClose(() => formData.value)

const allCountryOptions = () => getStrDictOptions(DICT_TYPE.JSC_COUNTRY)
/** 国家/地区下拉的选项：选了项目就是该项目的“涉及国家/地区”（04 第 1 步验收②），没选时是全部 */
const countryOptions = ref<StringDictDataType[]>(allCountryOptions())

const formRules = reactive({
  name: [{ required: true, message: '店铺名称不能为空', trigger: 'blur' }],
  projectId: [{ required: true, message: '所属项目不能为空', trigger: 'change' }],
  countryCode: [{ required: true, message: '国家/地区不能为空', trigger: 'change' }],
  platformCode: [{ required: true, message: '平台不能为空', trigger: 'change' }],
  operatorUserId: [{ required: true, message: '运营员工不能为空', trigger: 'change' }],
  warehouseId: [{ required: true, message: '绑定海外仓不能为空', trigger: 'change' }],
  status: [{ required: true, message: '状态不能为空', trigger: 'change' }]
})

/**
 * 按项目加载运营员工候选：项目成员（只有 userId）∩ owner-list（有运营角色的 userId → 昵称）。
 * 换项目后原来选的人不在新项目成员里就清掉。
 * keep：编辑回填时档案上存的人（老数据可能已不在成员里）→ 也列出来让用户看到是谁，保存时后端会拦、必须换人。
 */
const loadOperators = async (projectId: number | undefined, keep?: OperatorUser) => {
  operatorOptions.value = []
  if (!projectId) return
  operatorLoading.value = true
  try {
    const [members, owners] = await Promise.all([
      ProjectApi.getProjectMemberList(projectId),
      ProjectApi.getProjectOwnerList()
    ])
    const memberIds = new Set(members.map((item) => item.userId))
    operatorOptions.value = owners
      .filter((owner) => memberIds.has(owner.userId))
      .map((owner) => ({ id: owner.userId, nickname: owner.nickname }))
    if (keep && !memberIds.has(keep.id)) {
      operatorOptions.value.push({ id: keep.id, nickname: `${keep.nickname}（已不在成员，需更换）` })
      return
    }
    if (formData.value.operatorUserId && !memberIds.has(formData.value.operatorUserId)) {
      formData.value.operatorUserId = undefined
    }
  } finally {
    operatorLoading.value = false
  }
}

/** 选了项目：国家/地区下拉换成该项目的涉及国家；原选的国家不在里面就清掉 */
const onProjectChange = async (record: JscArchiveVO | undefined) => {
  if (!record?.id) {
    countryOptions.value = allCountryOptions()
    await loadOperators(undefined)
    return
  }
  const project = await ProjectApi.getProject(record.id)
  const codes = project.countryCodes || []
  const options = allCountryOptions()
  countryOptions.value = codes.length ? options.filter((dict) => codes.includes(dict.value)) : options
  if (formData.value.countryCode && !codes.includes(formData.value.countryCode)) {
    formData.value.countryCode = undefined
  }
  await loadOperators(record.id)
}

/** 打开弹窗 */
const open = async (type: string, id?: number) => {
  dialogVisible.value = true
  dialogTitle.value = type === 'create' ? '新建店铺' : '编辑店铺'
  formType.value = type
  resetForm()
  if (id) {
    formLoading.value = true
    try {
      const data = await ShopApi.getShop(id)
      // 编辑时国家/地区下拉先给全部（档案上存的值要能选到）；用户改了项目才收窄
      formData.value = { ...data }
      // 编辑时运营员工候选按档案上的项目加载；档案上存的人不在成员里（老数据）也要能回显
      await loadOperators(data.projectId, {
        id: data.operatorUserId!,
        nickname: data.operatorUserName || String(data.operatorUserId)
      })
      closeGuard.reset()
    } finally {
      formLoading.value = false
    }
  }
}
defineExpose({ open })

const emit = defineEmits(['success'])
const submitForm = async () => {
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return
  formLoading.value = true
  try {
    const data = formData.value as unknown as ShopApi.JscShopVO
    if (formType.value === 'create') {
      await ShopApi.createShop(data)
      message.success('新建成功')
    } else {
      await ShopApi.updateShop(data)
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
  countryOptions.value = allCountryOptions()
  operatorOptions.value = []
  formRef.value?.clearValidate()
  closeGuard.reset()
}
</script>
