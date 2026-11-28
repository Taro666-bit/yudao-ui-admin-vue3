<template>
  <!-- 成员区块（03 项目页；第 3 批 #12、第 10 批 A-8）：选一个项目 → 勾选用户 → 保存即生效。只有超管能维护 -->
  <ContentWrap>
    <div class="mb-12px flex items-center justify-between">
      <span class="font-bold">成员</span>
      <span class="text-12px text-gray-400">
        被勾到的运营员工能看这个项目的选品记录和业务单据；数据范围只看这里，店铺档案上的“运营员工”不作权限依据。
        只能勾有运营角色（运营主管、运营员工）的员工
      </span>
    </div>
    <el-form :inline="true" class="-mb-15px">
      <el-form-item label="项目">
        <el-select v-model="inner" filterable placeholder="请选择项目" class="!w-240px">
          <el-option v-for="item in projects" :key="item.id" :label="item.name" :value="item.id!" />
        </el-select>
      </el-form-item>
      <el-form-item>
        <el-input v-model="keyword" placeholder="搜索用户" clearable prefix-icon="ep:search" class="!w-200px" />
      </el-form-item>
    </el-form>

    <el-table
      ref="tableRef"
      v-loading="loading"
      :data="filteredUsers"
      row-key="id"
      max-height="360"
      @select="onSelect"
      @select-all="onSelectAll"
    >
      <el-table-column type="selection" width="55" :selectable="() => canAssign" />
      <el-table-column label="用户" prop="nickname" min-width="160" />
      <el-table-column label="说明" min-width="160">
        <template #default="{ row }">
          <el-tag v-if="row.id === ownerUserId" :disable-transitions="true">项目负责人</el-tag>
        </template>
      </el-table-column>
    </el-table>

    <div class="mt-12px flex items-center justify-between">
      <span class="text-12px text-gray-400">
        项目负责人保存时会自动加进成员，移不掉；要换人先在项目里改负责人。
      </span>
      <el-button
        v-hasPermi="['jsc:project:assign-member']"
        type="primary"
        :loading="saving"
        :disabled="!inner"
        @click="save"
      >
        保存
      </el-button>
    </div>
  </ContentWrap>
</template>

<script setup lang="ts">
import { hasPermission } from '@/directives/permission/hasPermi'
import * as ProjectApi from '@/api/jsc/basedata/project'

/** 项目的成员区块：给项目勾选用户 */
defineOptions({ name: 'JscProjectMemberPanel' })

const props = defineProps<{
  projects: ProjectApi.JscProjectVO[]
  projectId?: number
}>()
const emit = defineEmits<{ 'update:projectId': [id: number | undefined]; success: [] }>()

const message = useMessage()

const inner = computed({
  get: () => props.projectId,
  set: (value: number | undefined) => emit('update:projectId', value)
})
/** 持 jsc:project:assign-member 才能勾、能保存（03 3.3） */
const canAssign = hasPermission(['jsc:project:assign-member'])

const loading = ref(false)
const saving = ref(false)
const tableRef = ref()
const keyword = ref('')
/** 可勾的成员 = 有运营角色（运营主管、运营员工）的启用用户，同负责人候选人（第 14 批 #3 的 owner-list） */
type MemberUser = { id: number; nickname: string }
const userList = ref<MemberUser[]>([])

const ownerUserId = computed(() => props.projects.find((item) => item.id === inner.value)?.ownerUserId)
const filteredUsers = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  if (!kw) return userList.value
  return userList.value.filter((user) => (user.nickname || '').toLowerCase().includes(kw))
})

/** 勾选结果（在 tableRef 里勾选会自己维护，这里只在“取消勾选被拦回”时把它勾回去） */
const onSelect = (selection: MemberUser[], row: MemberUser) => {
  const checked = selection.some((user) => user.id === row.id)
  // 从成员里取消勾选负责人：提示“此人仍是项目负责人”。确认后可以移除，但保存时后端照样把他并回成员
  if (!checked && row.id === ownerUserId.value) {
    message
      .confirm('此人仍是项目负责人。保存时系统会自动把他保留在成员里；要移除请先修改项目负责人。')
      .then(() => message.info('保存后负责人仍在成员里'))
      .catch(() => tableRef.value?.toggleRowSelection(row, true))
  }
}
const onSelectAll = (selection: MemberUser[]) => {
  const owner = userList.value.find((user) => user.id === ownerUserId.value)
  if (owner && !selection.some((user) => user.id === owner.id)) {
    // 全部取消时不动负责人，避免误移
    tableRef.value?.toggleRowSelection(owner, true)
  }
}

const load = async () => {
  if (!inner.value) return
  loading.value = true
  try {
    if (userList.value.length === 0) {
      // member-list 只回 userId 不带昵称，所以用 owner-list 的结果当候选名单（id → 昵称）
      userList.value = (await ProjectApi.getProjectOwnerList()).map((item) => ({ id: item.userId, nickname: item.nickname }))
    }
    const members = await ProjectApi.getProjectMemberList(inner.value)
    // 换了项目：先清掉上一个项目的勾选
    await nextTick()
    tableRef.value?.clearSelection()
    const userIds = members.map((item) => item.userId)
    userList.value
      .filter((user) => userIds.includes(user.id))
      .forEach((user) => tableRef.value?.toggleRowSelection(user, true))
  } finally {
    loading.value = false
  }
}

const save = async () => {
  if (!inner.value) return
  const userIds: number[] = tableRef.value
    ?.getSelectionRows()
    .map((user: MemberUser) => user.id)
  saving.value = true
  try {
    await ProjectApi.assignProjectMember({ projectId: inner.value, userIds })
    message.success('保存成功')
    await load()
  } finally {
    saving.value = false
  }
}
watch(inner, load, { immediate: true })
</script>
