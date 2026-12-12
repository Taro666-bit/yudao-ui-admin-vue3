<template>
  <Dialog v-model="visible" :title="`拆分 / 挪柜 · ${item?.productSku || ''}`" width="640px">
    <template v-if="item && srcContainer">
      <el-alert type="info" :closable="false" class="!mb-14px">
        <template #title>
          当前在 <b>{{ srcContainer.containerNo || '未填柜号' }}（{{ srcContainer.containerType }}）</b>：
          {{ item.productSku }} {{ item.productName }}（{{ item.supplierName }} · {{ item.purchaseOrderNo }}），
          已装 <b>{{ fmtInt(item.planQty) }}</b> 件（{{ fmtNum(item.rowVolume) }} m³ / {{ fmtNum(item.rowWeight, 1) }} kg）
        </template>
      </el-alert>

      <!-- ① 挪出数量 -->
      <div class="mb-16px">
        <div class="mb-6px text-13px font-500">
          <span class="text-red-500 mr-2px">*</span>① 要挪出去多少件？
          <span class="text-12px font-400 text-gray-400 ml-6px">部分数量 = 拆分装两柜；全部 = 整行挪走</span>
        </div>
        <div class="flex items-center flex-wrap gap-8px">
          <el-input-number
            v-model="moveQty"
            :min="1"
            :max="item.planQty"
            :precision="0"
            controls-position="right"
            class="!w-130px"
          />
          <span class="text-12px text-gray-500">件</span>
          <el-button
            v-if="item.planQty >= 2"
            size="small"
            round
            @click="moveQty = Math.floor(item.planQty / 2)"
          >
            挪一半（{{ Math.floor(item.planQty / 2) }}）
          </el-button>
          <el-button size="small" round @click="moveQty = item.planQty">
            整行挪走（{{ item.planQty }}）
          </el-button>
        </div>

        <!-- 实时拆分预览 -->
        <div class="split-preview mt-10px">
          <div class="preview-box">
            <div class="text-12px text-gray-500">留在原柜</div>
            <div class="preview-num">{{ fmtInt(remainQty) }} 件</div>
            <div class="text-12px text-gray-400">{{ fmtNum(remainVol) }} m³</div>
          </div>
          <div class="text-18px text-blue-500 font-600">→</div>
          <div class="preview-box">
            <div class="text-12px text-gray-500">本次挪出</div>
            <div class="preview-num text-blue-500">{{ fmtInt(moveQty) }} 件</div>
            <div class="text-12px text-gray-400">{{ fmtNum(moveVol) }} m³</div>
          </div>
        </div>
      </div>

      <!-- ② 去向选择 -->
      <div>
        <div class="mb-8px text-13px font-500">
          <span class="text-red-500 mr-2px">*</span>② 挪到哪里？
        </div>

        <div class="flex flex-col gap-8px">
          <!-- 已有其他柜 -->
          <div
            v-for="c in otherContainers"
            :key="c.id"
            class="target-card"
            :class="{ active: targetMode === 'EXISTING_CONTAINER' && targetContainerId === c.id }"
            @click="selectExisting(c.id)"
          >
            <el-radio
              :model-value="targetMode === 'EXISTING_CONTAINER' ? targetContainerId : -1"
              :value="c.id"
            >
              <span></span>
            </el-radio>
            <div class="flex-1 min-w-0">
              <div class="flex items-center gap-6px flex-wrap text-13px font-500">
                <span>挪进已有柜：{{ c.containerNo || '未填柜号' }}（{{ c.containerType }}）</span>
                <el-tag v-if="c.status === 'READY'" size="small" type="warning">已核对 · 挪入将自动解锁</el-tag>
                <el-tag
                  v-if="Number(c.volumeUsed || 0) + moveVol > Number(c.capacityVolume || 999)"
                  size="small"
                  type="danger"
                >
                  挪入后超容积
                </el-tag>
              </div>
              <div class="text-12px text-gray-500 mt-2px">
                当前体积 {{ fmtNum(c.volumeUsed) }} m³ → 挪入后预计
                <b>{{ fmtNum(Number(c.volumeUsed || 0) + moveVol) }}</b> / {{ fmtNum(c.capacityVolume) }} m³
              </div>
            </div>
          </div>

          <!-- 一步建新柜 -->
          <div
            class="target-card"
            :class="{ active: targetMode === 'NEW_CONTAINER' }"
            @click="targetMode = 'NEW_CONTAINER'"
          >
            <el-radio :model-value="targetMode" value="NEW_CONTAINER"><span></span></el-radio>
            <div class="flex-1 min-w-0">
              <div class="text-13px font-500">一步新建一个柜子并挪进去</div>
              <div class="text-12px text-gray-500 mt-2px">自动在本出运单下添加新柜，一步完成装入</div>
              <div v-if="targetMode === 'NEW_CONTAINER'" class="grid grid-cols-3 gap-8px mt-10px" @click.stop>
                <el-select v-model="newContainerType" size="small" placeholder="柜型">
                  <el-option
                    v-for="opt in CONTAINER_TYPE_OPTIONS"
                    :key="opt.value"
                    :label="opt.value"
                    :value="opt.value"
                  />
                </el-select>
                <el-input v-model="newContainerNo" size="small" placeholder="新柜号（选填）" />
                <el-input v-model="newBlNo" size="small" placeholder="提单号（选填）" />
              </div>
            </div>
          </div>

          <!-- 退回待装池 -->
          <div
            class="target-card"
            :class="{ active: targetMode === 'WAITING_POOL' }"
            @click="targetMode = 'WAITING_POOL'"
          >
            <el-radio :model-value="targetMode" value="WAITING_POOL"><span></span></el-radio>
            <div class="flex-1 min-w-0">
              <div class="text-13px font-500">退回「待装柜货物」池</div>
              <div class="text-12px text-gray-500 mt-2px">
                本次挪出的 {{ fmtInt(moveQty) }} 件退回全公司待装柜池，等下一船再拼柜
              </div>
            </div>
          </div>
        </div>
      </div>
    </template>

    <template #footer>
      <div class="flex items-center justify-between w-full">
        <span class="text-12px text-gray-500">一步完成拆分与挪柜，待装池余量自动守恒</span>
        <div>
          <el-button @click="visible = false">取消</el-button>
          <el-button type="primary" :loading="submitting" @click="handleConfirm">确认挪动</el-button>
        </div>
      </div>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import * as SimpleApi from '@/api/jsc/shipping/simple'
import type { SimpleContainerVO, SimpleLoadItemVO } from '@/api/jsc/shipping/simple'
import { calcRowVolume, CONTAINER_TYPE_OPTIONS, fmtInt, fmtNum } from '../simpleHelpers'

defineOptions({ name: 'JscSimpleSplitMoveDialog' })

const message = useMessage()
const emit = defineEmits<{ success: [] }>()

const visible = ref(false)
const submitting = ref(false)
const item = ref<SimpleLoadItemVO | null>(null)
const srcContainer = ref<SimpleContainerVO | null>(null)
const allContainers = ref<SimpleContainerVO[]>([])

const moveQty = ref(1)
const targetMode = ref<'EXISTING_CONTAINER' | 'NEW_CONTAINER' | 'WAITING_POOL'>('WAITING_POOL')
const targetContainerId = ref<number | undefined>(undefined)
const newContainerType = ref('40HQ')
const newContainerNo = ref('')
const newBlNo = ref('')

const otherContainers = computed(() =>
  allContainers.value.filter((c) => c.id !== srcContainer.value?.id)
)
const remainQty = computed(() => Math.max(0, (item.value?.planQty || 0) - (moveQty.value || 0)))
const moveVol = computed(() => (item.value ? calcRowVolume(moveQty.value, item.value) : 0))
const remainVol = computed(() => (item.value ? calcRowVolume(remainQty.value, item.value) : 0))

const selectExisting = (cId: number) => {
  targetMode.value = 'EXISTING_CONTAINER'
  targetContainerId.value = cId
}

const open = (
  loadItem: SimpleLoadItemVO,
  container: SimpleContainerVO,
  containers: SimpleContainerVO[]
) => {
  item.value = loadItem
  srcContainer.value = container
  allContainers.value = containers
  moveQty.value = loadItem.planQty >= 2 ? Math.floor(loadItem.planQty / 2) : loadItem.planQty
  const others = containers.filter((c) => c.id !== container.id)
  if (others.length > 0) {
    targetMode.value = 'EXISTING_CONTAINER'
    targetContainerId.value = others[0].id
  } else {
    targetMode.value = 'NEW_CONTAINER'
    targetContainerId.value = undefined
  }
  newContainerType.value = '40HQ'
  newContainerNo.value = ''
  newBlNo.value = ''
  visible.value = true
}

const handleConfirm = async () => {
  if (!item.value) return
  if (!moveQty.value || moveQty.value < 1 || moveQty.value > item.value.planQty) {
    message.warning(`挪出数量需在 1 ~ ${item.value.planQty} 之间`)
    return
  }
  if (targetMode.value === 'EXISTING_CONTAINER' && !targetContainerId.value) {
    message.warning('请选择目标柜子')
    return
  }
  submitting.value = true
  try {
    const res = await SimpleApi.splitOrMoveLoadItem({
      loadItemId: item.value.id,
      moveQty: moveQty.value,
      targetMode: targetMode.value,
      targetContainerId: targetMode.value === 'EXISTING_CONTAINER' ? targetContainerId.value : undefined,
      newContainerType: targetMode.value === 'NEW_CONTAINER' ? newContainerType.value : undefined,
      newContainerNo: targetMode.value === 'NEW_CONTAINER' ? newContainerNo.value.trim() || undefined : undefined,
      newBlNo: targetMode.value === 'NEW_CONTAINER' ? newBlNo.value.trim() || undefined : undefined
    })
    if (res.targetContainerUnlocked) {
      message.success('已完成挪柜（目标柜原已核对，已自动解锁待重新核对）')
    } else if (res.createdNewContainer) {
      message.success('已一步新建柜子并完成挪入')
    } else {
      message.success('已完成拆分 / 挪柜')
    }
    visible.value = false
    emit('success')
  } finally {
    submitting.value = false
  }
}

defineExpose({ open })
</script>

<style scoped lang="scss">
.split-preview {
  display: flex;
  align-items: center;
  justify-content: space-around;
  padding: 10px 14px;
  border-radius: 6px;
  border: 1px solid var(--el-color-primary-light-7);
  background: var(--el-color-primary-light-9);
}
.preview-box {
  text-align: center;
}
.preview-num {
  font-size: 18px;
  font-weight: 600;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}
.target-card {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 6px;
  border: 1px solid var(--el-border-color-light);
  background: var(--el-fill-color-blank);
  cursor: pointer;
  transition: border-color 0.15s, background-color 0.15s;

  &:hover {
    border-color: var(--el-border-color-darker);
  }
  &.active {
    border-color: var(--el-color-primary);
    background: var(--el-color-primary-light-9);
  }
}
</style>
