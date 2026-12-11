<template>
  <!-- 添加 / 编辑柜子弹窗（表单弹窗 720px；03「添加柜子弹窗」） -->
  <Dialog
    v-model="dialogVisible"
    :title="formData.id ? '编辑柜子' : '添加柜子'"
    width="720px"
    :before-close="closeGuard.beforeClose"
  >
    <el-form ref="formRef" :model="formData" :rules="rules" label-width="110px">
      <el-row :gutter="16">
        <el-col :span="12">
          <!-- 提单号：下拉可输入；下拉里列本船讯已有的提单号（选已有的 = 同一个提单号）；可后补 -->
          <el-form-item label="提单号" prop="blNo">
            <el-select
              v-model="formData.blNo"
              ref="blSelectRef"
              filterable
              allow-create
              default-first-option
              clearable
              placeholder="可后补；下拉里是本船讯已有的提单号"
              class="w-1/1"
              @blur="onBlBlur"
              @change="onBlChange"
            >
              <el-option v-for="no in existingBlNos" :key="no" :label="no" :value="no" />
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="柜号" prop="containerNo">
            <el-input v-model="formData.containerNo" placeholder="可后补，装货当天才知道" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="柜型" prop="containerType">
            <el-radio-group v-model="formData.containerType">
              <el-radio-button value="20GP">20尺</el-radio-button>
              <el-radio-button value="40GP">40尺</el-radio-button>
              <el-radio-button value="40HQ">40尺HQ</el-radio-button>
              <el-radio-button value="45HQ">45尺</el-radio-button>
            </el-radio-group>
            <div class="w-full text-12px text-gray-400">容量 / 重量上限按配置管理里的柜型容量表带出</div>
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <!-- 海外仓（v1.33 起非必填）：货到目的国才知道放哪个仓，可以先空着；找不到时提示“请联系管理员添加”，不放 +新建 -->
          <el-form-item label="海外仓" prop="warehouseId">
            <ArchiveSelect archive="warehouse" v-model="formData.warehouseId" />
            <div class="w-full text-12px leading-18px text-gray-400">选填；货到目的国才知道放哪个仓，可以后补</div>
          </el-form-item>
        </el-col>
        <el-col :span="24">
          <div class="mb-6px text-13px text-gray-500">送柜信息（可选，货代提供，可以后到再补）</div>
        </el-col>
        <el-col :span="12">
          <el-form-item label="送柜日期" prop="dispatchTime">
            <el-date-picker v-model="formData.dispatchTime" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" class="!w-1/1" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="地点" prop="dispatchPlace">
            <el-input v-model="formData.dispatchPlace" placeholder="工厂或集货点" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="司机电话" prop="driverPhone">
            <el-input v-model="formData.driverPhone" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="车牌" prop="driverPlate">
            <el-input v-model="formData.driverPlate" />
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
import * as ContainerApi from '@/api/jsc/shipping/container'
import type { JscContainerDetailVO, JscContainerFormVO } from '@/api/jsc/shipping/container'
import type { JscContainerVO } from '@/api/jsc/shipping/vessel'
import ArchiveSelect from '@/views/jsc/components/ArchiveSelect.vue'
import { useDirtyClose } from '@/views/jsc/components/useDirtyClose'

/**
 * 添加 / 编辑柜子（03 页签① 区块 2）：提单号、柜号可空（空了单元格标黄，不拦）。
 * 编辑时改提单号，原 / 新提单号任一“已提交”截单 → 后端拦，文案是 v1.4 那句（前端只显示后端 msg）。
 */
defineOptions({ name: 'JscContainerForm' })

const message = useMessage()
const emit = defineEmits<{ success: [id?: number] }>()

const dialogVisible = ref(false)
const formLoading = ref(false)
const formRef = ref()
const formData = ref<ContainerFormState>(emptyForm())
/** 本船讯已有的提单号（下拉里列出来） */
const existingBlNos = ref<string[]>([])
const vesselId = ref<number>()

type ContainerFormState = JscContainerFormVO & { vesselId?: number }

const rules = {
  containerType: [{ required: true, message: '柜型不能为空', trigger: 'change' }]
  // v1.33：海外仓非必填（货到目的国才知道放哪个仓）
}

const closeGuard = useDirtyClose(() => formData.value)

/**
 * 提单号输入兜底（Element Plus 2.13.7）：点组件外部时 v-click-outside 同步把 expanded 置 false，
 * 其 watch 在同一 flush 里清空 states.inputValue（useSelect.mjs:163-165），而 blur 是之后
 * nextTick 才合成 emit 的（晚于清空）——所以 blur 里读 inputValue / DOM value 永远是空串。
 * 且 el-select 没有对外 emit input-value-change / update:input-value（emits 只有
 * update:modelValue / change / remove-tag / clear / visible-change / focus / blur / popup-scroll），
 * 故改为「打字瞬间用原生 input 事件把草稿存进非响应式变量，失焦时读草稿写入」。
 * 只在 blNo 还是空时写入：回车/点选项已选中的值不被后打的草稿覆盖；change 时清草稿防残留。
 */
const blSelectRef = ref()
let blDraft = ''
let blInputEl: HTMLInputElement | null = null
const onBlInputEvt = (e: Event) => {
  blDraft = String((e.target as HTMLInputElement | null)?.value ?? '').trim()
}
const onBlBlur = () => {
  nextTick(() => {
    if (blDraft && !formData.value.blNo) formData.value.blNo = blDraft
    blDraft = ''
  })
}
const onBlChange = () => {
  blDraft = ''
}
const bindBlInput = () => {
  const root: any = blSelectRef.value
  const input: HTMLInputElement | null = root?.$el?.querySelector('input') ?? null
  if (!input || input === blInputEl) return
  unbindBlInput()
  input.addEventListener('input', onBlInputEvt)
  blInputEl = input
}
const unbindBlInput = () => {
  blInputEl?.removeEventListener('input', onBlInputEvt)
  blInputEl = null
}
onBeforeUnmount(unbindBlInput)

function emptyForm(): ContainerFormState {
  return {
    blNo: null,
    containerNo: null,
    containerType: '40HQ',
    warehouseId: null,
    dispatchTime: null,
    dispatchPlace: null,
    driverPhone: null,
    driverPlate: null
  }
}

/** 打开：create 传船讯 id + 已有柜子（取已有提单号、默认沿用上一个柜的仓）；update 传柜子详情 */
const open = (payload: { vesselId?: number; containers?: JscContainerVO[]; container?: JscContainerDetailVO }) => {
  vesselId.value = payload.vesselId ?? payload.container?.vesselId
  existingBlNos.value = [
    ...new Set((payload.containers || []).map((c) => c.blNo || '').filter(Boolean))
  ]
  dialogVisible.value = true
  nextTick(() => {
    formRef.value?.resetFields()
    bindBlInput()
    blDraft = ''
    if (payload.container) {
      const c = payload.container
      formData.value = {
        id: c.id,
        vesselId: undefined,
        version: c.version,
        blNo: c.blNo ?? null,
        containerNo: c.containerNo ?? null,
        containerType: c.containerType,
        warehouseId: c.warehouseId ?? null,
        dispatchTime: c.dispatchTime ?? null,
        dispatchPlace: c.dispatchPlace ?? null,
        driverPhone: c.driverPhone ?? null,
        driverPlate: c.driverPlate ?? null
      }
    } else {
      const form = emptyForm()
      // 同一条船讯的第二个柜默认沿用上一个柜的仓（可空，可改）
      const last = payload.containers?.[payload.containers.length - 1]
      if (last?.warehouseId) form.warehouseId = last.warehouseId
      formData.value = form
    }
    closeGuard.reset()
  })
}

const submitForm = async () => {
  await formRef.value?.validate()
  formLoading.value = true
  try {
    const { id, version, ...rest } = formData.value
    if (id) {
      await ContainerApi.updateContainer({ id, version: version!, ...rest })
      message.success('编辑成功')
      dialogVisible.value = false
      emit('success', id)
    } else {
      const newId = await ContainerApi.createContainer({ vesselId: vesselId.value!, ...rest })
      message.success('添加成功，柜子状态待装柜')
      dialogVisible.value = false
      emit('success', newId)
    }
  } finally {
    formLoading.value = false
  }
}

defineExpose({ open })
</script>
