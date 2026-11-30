<template>
  <!-- 出运弹窗（表单弹窗 720px；03 927～937 行）：弹窗一打开就查（pre-check-depart），两组清单全列出 -->
  <Dialog v-model="dialogVisible" title="出运" width="720px">
    <div v-loading="loading">
      <div class="mb-12px text-14px">
        船名/航次：<b>{{ pre?.voyage || '-' }}</b>
      </div>
      <JscPreCheckList :checks="pre?.checks || []" :draft-missing="pre?.draftMissing || []" @goto="onGoto" />

      <!-- 三项检查 + 草稿缺项全过 → 填实际开船日（必填，默认今天，可改；带出到合同"账期起算日"） -->
      <el-form v-if="pre?.allPassed" class="mt-16px" label-width="110px">
        <el-form-item label="实际开船日" required>
          <el-date-picker v-model="actualEtd" type="date" value-format="YYYY-MM-DD" placeholder="必填，默认今天" class="!w-240px" />
        </el-form-item>
      </el-form>
      <el-alert
        v-else-if="pre && !pre.allPassed"
        type="warning"
        :closable="false"
        show-icon
        title="还有缺项没补齐，补完后重新打开本弹窗再出运。"
        class="mt-12px"
      />
    </div>
    <template #footer>
      <el-button @click="dialogVisible = false">取 消</el-button>
      <el-button type="primary" :loading="submitting" :disabled="!pre?.allPassed || !actualEtd" @click="submitForm" v-hasPermi="['jsc:vessel:depart']">
        确 定
      </el-button>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import { ElMessageBox } from 'element-plus'
import dayjs from 'dayjs'
import * as DeclarationApi from '@/api/jsc/shipping/declaration'
import type { JscPreCheckDepartRespVO } from '@/api/jsc/shipping/declaration'
import JscPreCheckList from '@/views/jsc/components/JscPreCheckList.vue'

/**
 * 出运弹窗（03）：打开即调 pre-check-depart，两组清单（三项检查 + 草稿缺项）全列出，不等到点确定才报错；
 * 全过才显示实际开船日（默认今天）→【确定】→ 二次确认 → depart。缺项 tab → emit('goto') 切页签。
 */
defineOptions({ name: 'JscDepartDialog' })

const message = useMessage()
const emit = defineEmits<{ success: []; goto: [tab: 'vessel' | 'loading' | 'customs'] }>()

const dialogVisible = ref(false)
const loading = ref(false)
const submitting = ref(false)
const vesselId = ref<number>()
const pre = ref<JscPreCheckDepartRespVO>()
const actualEtd = ref('')

const open = async (payload: { vesselId: number; voyage?: string | null }) => {
  vesselId.value = payload.vesselId
  pre.value = undefined
  actualEtd.value = dayjs().format('YYYY-MM-DD')
  dialogVisible.value = true
  loading.value = true
  try {
    pre.value = await DeclarationApi.preCheckDepart({ vesselId: payload.vesselId })
  } catch {
    pre.value = undefined
  } finally {
    loading.value = false
  }
}

const onGoto = (tab: 'vessel' | 'loading' | 'customs') => {
  dialogVisible.value = false
  emit('goto', tab)
}

const submitForm = async () => {
  if (!vesselId.value || !actualEtd.value) return
  try {
    await ElMessageBox.confirm(`确定出运？实际开船日 ${actualEtd.value}。出运后柜子上锁、按供应商生成合同草稿。`, '出运', {
      confirmButtonText: '确定出运',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch {
    return
  }
  submitting.value = true
  try {
    const ids = await DeclarationApi.departVessel({ vesselId: vesselId.value, actualEtd: actualEtd.value })
    message.success(`已出运，生成 ${ids?.length || 0} 张合同草稿`)
    dialogVisible.value = false
    emit('success')
  } finally {
    submitting.value = false
  }
}

defineExpose({ open })
</script>
