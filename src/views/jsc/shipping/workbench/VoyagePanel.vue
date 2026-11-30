<template>
  <div v-if="vessel">
    <!-- 顶部按钮（03 739～751 行）：按 status 显示——NOT_DEPARTED【出运】；IN_TRANSIT【撤销出运】【强制撤销出运】【标记到港】；ARRIVED【标记完成】 -->
    <ContentWrap>
      <div class="flex flex-wrap items-center gap-8px">
        <el-button
          v-if="vessel.status === 'NOT_DEPARTED'"
          type="primary"
          @click="openDepart"
          v-hasPermi="['jsc:vessel:depart']"
        >
          <Icon icon="ep:promotion" class="mr-3px" />出运
        </el-button>
        <template v-if="vessel.status === 'IN_TRANSIT'">
          <el-button @click="openUndo" v-hasPermi="['jsc:vessel:undo-depart']">
            <Icon icon="ep:back" class="mr-3px" />撤销出运
          </el-button>
          <el-button type="danger" plain @click="openForceRevoke" v-hasPermi="['jsc:vessel:force-revoke']">
            <Icon icon="ep:warning" class="mr-3px" />强制撤销出运
          </el-button>
        </template>
        <span class="ml-auto flex items-center gap-8px">
          <el-button
            v-if="vessel.status === 'IN_TRANSIT'"
            type="primary"
            plain
            @click="openMark('arrived')"
            v-hasPermi="['jsc:vessel:mark-arrived']"
          >
            标记到港
          </el-button>
          <el-button
            v-if="vessel.status === 'ARRIVED'"
            type="primary"
            plain
            @click="openMark('completed')"
            v-hasPermi="['jsc:vessel:mark-completed']"
          >
            标记完成
          </el-button>
        </span>
      </div>
    </ContentWrap>

    <!-- 区块 1：航程时间线（四节点：未出运 → 在途 → 已到港 → 已完成；当前节点高亮） -->
    <ContentWrap title="航程时间线">
      <el-steps :active="stepIndex" finish-status="success" align-center class="mb-12px">
        <el-step title="未出运" />
        <el-step title="在途">
          <template v-if="vessel.actualEtd" #description>出运日期 {{ vessel.actualEtd }}</template>
        </el-step>
        <el-step title="已到港">
          <template v-if="vessel.arrivedDate" #description>到港日期 {{ vessel.arrivedDate }}</template>
        </el-step>
        <el-step title="已完成">
          <template v-if="vessel.completedDate" #description>入仓日期 {{ vessel.completedDate }}</template>
        </el-step>
      </el-steps>
      <!-- 【复制提单号】：一个直接复制；多个列出供选 -->
      <div class="flex items-center gap-8px text-13px">
        <span class="text-gray-500">提单号</span>
        <template v-if="vessel.blNos?.length">
          <el-button v-for="no in vessel.blNos" :key="no" link type="primary" @click="copyBl(no)">
            <Icon :icon="copiedBl === no ? 'ep:check' : 'ep:copyDocument'" class="mr-3px" />{{ no }}
          </el-button>
        </template>
        <span v-else>-</span>
      </div>
    </ContentWrap>

    <!-- 区块 2：资料档案袋（锚点 = 船讯；提单号是资料的属性）。没有 jsc:archive:query 的角色（如采购助理）整块不显示 -->
    <ContentWrap v-if="canQueryArchive" title="资料档案袋">
      <template #header>
        <span class="text-13px text-gray-500">完整度 <b :class="{ 'text-red-500': completeness.uploaded < completeness.total }">{{ completeness.uploaded }}</b> / {{ completeness.total }}</span>
      </template>
      <div class="mb-8px flex flex-wrap items-center gap-8px">
        <!-- 每个类型标签显示“已传/缺失”，缺的标红（如“发票 2/3 缺宁波厂”） -->
        <el-tag
          v-for="item in completeness.items || []"
          :key="item.docType"
          :type="item.uploaded >= item.required ? 'success' : 'danger'"
          :disable-transitions="true"
          effect="plain"
        >
          {{ docTypeLabel(item.docType) }} {{ item.uploaded }}/{{ item.required }}
          <template v-if="item.uploaded < item.required && item.missingNames?.length">缺 {{ item.missingNames.join('、') }}</template>
        </el-tag>
        <el-button class="ml-auto" type="primary" size="small" @click="handleUpload" v-hasPermi="['jsc:archive:upload']">
          <Icon icon="ep:upload" class="mr-3px" />上传资料
        </el-button>
      </div>
      <el-table :data="archives" v-loading="archiveLoading" size="small" border>
        <el-table-column label="类型" width="130">
          <template #default="{ row }">{{ docTypeLabel(row.docType) }}</template>
        </el-table-column>
        <!-- 自动归档的显示为虚线标签 -->
        <el-table-column label="来源" width="100" align="center">
          <template #default="{ row }">
            <el-tag v-if="row.source !== 'MANUAL'" size="small" type="info" class="jsc-archive-auto" :disable-transitions="true">自动归档</el-tag>
            <span v-else class="text-gray-500">上传</span>
          </template>
        </el-table-column>
        <el-table-column label="提单号" prop="blNo" width="150">
          <template #default="{ row }">{{ row.blNo || '-' }}</template>
        </el-table-column>
        <el-table-column label="供应商" prop="supplierName" min-width="120">
          <template #default="{ row }">{{ row.supplierName || '-' }}</template>
        </el-table-column>
        <el-table-column label="文件名" min-width="200" show-overflow-tooltip>
          <template #default="{ row }">
            <el-link type="primary" :href="row.fileUrl" target="_blank" :underline="false">{{ row.fileName || row.fileUrl }}</el-link>
          </template>
        </el-table-column>
        <el-table-column label="备注" prop="remark" min-width="140" show-overflow-tooltip>
          <template #default="{ row }">{{ row.remark || '-' }}</template>
        </el-table-column>
        <el-table-column label="上传人" prop="creatorName" width="100">
          <template #default="{ row }">{{ row.creatorName || '-' }}</template>
        </el-table-column>
        <el-table-column label="上传时间" prop="createTime" width="160" />
        <el-table-column label="操作" width="80" align="center" fixed="right">
          <template #default="{ row }">
            <!-- 只能删 source = MANUAL 的；AUTO_* 由来源单据联动 -->
            <el-button v-if="row.source === 'MANUAL'" link type="danger" @click="handleDeleteArchive(row)" v-hasPermi="['jsc:archive:delete']">删除</el-button>
          </template>
        </el-table-column>
        <template #empty>
          <JscEmptyState :text="JSC_EMPTY_HINT.noArchive" />
        </template>
      </el-table>
    </ContentWrap>

    <!-- 区块 3：目的港清关资料清单（只打勾 + 传附件，不生成） -->
    <ContentWrap title="目的港清关资料清单">
      <template #header>
        <span class="text-13px text-gray-500">已齐 <b>{{ checklist.filter((i) => i.checked).length }}</b> / {{ checklist.length }}</span>
      </template>
      <div class="mb-8px text-right">
        <el-button size="small" @click="checklistRef?.open(vessel!.id)" v-hasPermi="['jsc:clearance-checklist:update']">维护</el-button>
      </div>
      <el-table :data="checklist" v-loading="checklistLoading" size="small" border>
        <el-table-column label="已齐" width="70" align="center">
          <!-- 勾了变绿；没勾的默认色（不催） -->
          <template #default="{ row }">
            <Icon v-if="row.checked" icon="ep:circle-check-filled" class="text-18px" style="color: var(--el-color-success)" />
            <Icon v-else icon="ep:remove" class="text-16px" style="color: var(--el-color-info)" />
          </template>
        </el-table-column>
        <el-table-column label="资料名称" prop="itemName" min-width="260" />
        <el-table-column label="附件" min-width="200">
          <template #default="{ row }">
            <el-link v-if="row.fileUrl" type="primary" :href="row.fileUrl" target="_blank" :underline="false">查看</el-link>
            <span v-else class="text-gray-400">-</span>
          </template>
        </el-table-column>
        <el-table-column label="来源" width="90" align="center">
          <template #default="{ row }">
            <span class="text-12px text-gray-400">{{ row.source === 'SYSTEM' ? '系统' : '自加' }}</span>
          </template>
        </el-table-column>
        <template #empty>
          <span class="text-13px text-gray-500">还没有清单</span>
        </template>
      </el-table>
    </ContentWrap>

    <ArchiveUploadDialog ref="uploadRef" @success="loadArchives" />
    <ClearanceChecklistDialog ref="checklistRef" @success="loadChecklist" />

    <!-- 第 5 步弹窗 -->
    <DepartDialog ref="departRef" @success="emitReload" @goto="gotoTab" />
    <UndoDepartDialog ref="undoRef" @success="emitReload" />
    <ForceRevokeDialog ref="forceRef" @success="emitReload" />
    <MarkVoyageDialog ref="markRef" @success="emitReload" />
  </div>
  <ContentWrap v-else>
    <JscEmptyState :text="JSC_EMPTY_HINT.noVessel" />
  </ContentWrap>
</template>

<script setup lang="ts">
import * as ArchiveApi from '@/api/jsc/shipping/archive'
import type { JscArchiveCompletenessVO, JscArchiveFileVO } from '@/api/jsc/shipping/archive'
import * as ChecklistApi from '@/api/jsc/shipping/clearance-checklist'
import type { JscClearanceChecklistItemVO } from '@/api/jsc/shipping/clearance-checklist'
import * as ContainerApi from '@/api/jsc/shipping/container'
import type { JscVesselDetailVO } from '@/api/jsc/shipping/vessel'
import { checkPermi } from '@/utils/permission'
import JscEmptyState from '@/views/jsc/components/JscEmptyState.vue'
import { JSC_EMPTY_HINT } from '@/views/jsc/components/list'
import ArchiveUploadDialog from './dialogs/ArchiveUploadDialog.vue'
import ClearanceChecklistDialog from './dialogs/ClearanceChecklistDialog.vue'
import DepartDialog from './dialogs/DepartDialog.vue'
import UndoDepartDialog from './dialogs/UndoDepartDialog.vue'
import ForceRevokeDialog from './dialogs/ForceRevokeDialog.vue'
import MarkVoyageDialog from './dialogs/MarkVoyageDialog.vue'
import { useCopyText } from './textFormat'

/**
 * 页签 ④ 航程与资料（第 5 步补全）：顶部按钮（【出运】【撤销出运】【强制撤销出运】【标记到港】【标记完成】按 status 显示）
 * + 航程时间线（四节点，日期读 actualEtd / arrivedDate / completedDate）+ 资料档案袋 + 目的港清关资料清单。
 */
defineOptions({ name: 'JscVoyagePanel' })

const props = defineProps<{ vessel?: JscVesselDetailVO | null }>()
const emit = defineEmits<{ reload: []; goto: [tab: 'vessel' | 'loading' | 'customs'] }>()

const message = useMessage()
const { copyText } = useCopyText()
const copiedBl = ref('')

const departRef = ref<InstanceType<typeof DepartDialog>>()
const undoRef = ref<InstanceType<typeof UndoDepartDialog>>()
const forceRef = ref<InstanceType<typeof ForceRevokeDialog>>()
const markRef = ref<InstanceType<typeof MarkVoyageDialog>>()

// ======================== 顶部按钮（第 5 步） ========================
const openDepart = () => {
  if (!props.vessel) return
  departRef.value?.open({ vesselId: props.vessel.id, voyage: props.vessel.voyage })
}
const openUndo = () => {
  if (!props.vessel) return
  undoRef.value?.open(props.vessel.id)
}
const openForceRevoke = () => {
  if (!props.vessel) return
  forceRef.value?.open(props.vessel.id)
}
const openMark = (mode: 'arrived' | 'completed') => {
  if (!props.vessel) return
  markRef.value?.open({ vesselId: props.vessel.id, mode })
}
/** 出运弹窗缺项的"去截单 / 去报关"：只跳页签，不直接出运（03 962 行） */
const gotoTab = (tab: 'vessel' | 'loading' | 'customs') => emit('goto', tab)
const emitReload = () => emit('reload')

// ======================== 时间线 ========================
const stepIndex = computed(() => {
  switch (props.vessel?.status) {
    case 'IN_TRANSIT':
      return 1
    case 'ARRIVED':
      return 2
    case 'COMPLETED':
      return 3
    default:
      return 0
  }
})

const copyBl = async (no: string) => {
  const ok = await copyText(no)
  if (ok) {
    copiedBl.value = no
    message.success(`已复制 ${no}`)
    setTimeout(() => (copiedBl.value = ''), 1500)
  } else {
    message.warning('复制失败，请手动选择文本复制')
  }
}

// ======================== 档案袋 ========================
const DOC_TYPE_LABEL: Record<string, string> = {
  BL: '提单',
  DECLARATION: '报关单',
  INSPECTION: '商检报告',
  INVOICE: '发票',
  RELEASE: '清关放行单',
  GUARANTEE: '电放保函',
  FEE_CONFIRM: '费用确认通知书',
  PURCHASE_CONTRACT: '采购合同',
  AUTO_SI: '截单数据',
  AUTO_LOADING_LIST: '装柜清单',
  AUTO_CHECK_DIFF: '核对差异记录',
  AUTO_DISPATCH: '派柜 / 司机信息'
}
const docTypeLabel = (type: string) => DOC_TYPE_LABEL[type] || (type.startsWith('AUTO_') ? `自动归档（${type.slice(5)}）` : type)

const archiveLoading = ref(false)
const archives = ref<JscArchiveFileVO[]>([])
const completeness = reactive<{ total: number; uploaded: number; items: JscArchiveCompletenessVO['items'] }>({ total: 0, uploaded: 0, items: [] })
const uploadRef = ref<InstanceType<typeof ArchiveUploadDialog>>()
/** 档案袋两个接口都要 jsc:archive:query；没权限的角色整块不显示、也不调接口
 *  （芋道 axios 拦截器对 code≠0 一律弹红通知，.catch 拦不住通知——12-01 shot-step5 抓到：采购助理进页签④弹 2 次） */
const canQueryArchive = checkPermi(['jsc:archive:query'])

const loadArchives = async () => {
  if (!props.vessel || !canQueryArchive) return
  archiveLoading.value = true
  try {
    const [list, c] = await Promise.all([
      ArchiveApi.getArchiveList(props.vessel.id),
      ArchiveApi.getArchiveCompleteness(props.vessel.id).catch(() => null)
    ])
    archives.value = list || []
    if (c) {
      completeness.total = c.total
      completeness.uploaded = c.uploaded
      completeness.items = c.items || []
    }
  } finally {
    archiveLoading.value = false
  }
}

/** 打开上传弹窗：发票的供应商要选“这条船讯装过货的供应商”，vessel/get 没带装柜明细，按柜子逐个取一次详情 */
const handleUpload = async () => {
  const v = props.vessel!
  const details = await Promise.all((v.containers || []).map((c) => ContainerApi.getContainerDetail(c.id).catch(() => null)))
  const loadItems = details.flatMap((d) => d?.loadItems || [])
  uploadRef.value?.open({
    vesselId: v.id,
    containers: v.containers || [],
    loadItems,
    releaseMethod: v.releaseMethod
  })
}

const handleDeleteArchive = async (row: JscArchiveFileVO) => {
  try {
    await message.confirm(`确定删除「${row.fileName || ''}」？`, '删除资料')
    await ArchiveApi.deleteArchive(row.id)
    message.success('已删除')
    loadArchives()
  } catch {}
}

// ======================== 清关资料清单 ========================
const checklistLoading = ref(false)
const checklist = ref<JscClearanceChecklistItemVO[]>([])
const checklistRef = ref<InstanceType<typeof ClearanceChecklistDialog>>()

const loadChecklist = async () => {
  if (!props.vessel) return
  checklistLoading.value = true
  try {
    checklist.value = (await ChecklistApi.getClearanceChecklist(props.vessel.id)) || []
  } finally {
    checklistLoading.value = false
  }
}

watch(
  () => props.vessel?.id,
  () => {
    if (props.vessel?.id) {
      loadArchives()
      loadChecklist()
    } else {
      archives.value = []
      checklist.value = []
    }
  },
  { immediate: true }
)
</script>

<style lang="scss" scoped>
/* 自动归档：虚线标签 */
.jsc-archive-auto {
  border-style: dashed;
}
</style>
