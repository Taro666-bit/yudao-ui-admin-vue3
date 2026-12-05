<template>
  <!-- 外箱尺寸输入（2026-12-03 v1.1）：商品编辑 / 新建、选品提交、选品采购审批三处共用；非必填，知道就填 -->
  <div class="w-full">
    <!-- 标题/开关行：不再放 el-col，避免被窄栅格挤成竖排；关掉“有外包装”只隐藏外箱 4 项（后端照样保存，不偷偷清） -->
    <div class="mb-8px flex flex-wrap items-center gap-x-12px gap-y-4px">
      <span class="text-14px">有无外包装</span>
      <!-- 后端 null = 视为有外包装；开关只认 true / false，所以 model.hasOuterPack === false 才显示“关” -->
      <el-switch
        :model-value="model.hasOuterPack !== false"
        :disabled="disabled"
        :before-change="onBeforeToggle"
        @update:model-value="onToggle"
      />
      <span class="text-12px text-gray-400">{{ model.hasOuterPack === false ? '没有：装柜体积按单件尺寸估' : '有：填下方外箱尺寸' }}</span>
    </div>
    <!-- 外箱 4 项：固定一行 4 个（span 固定 6，忽略外部传入），标签在上方，和各表单的 top 标签一致 -->
    <el-row v-if="model.hasOuterPack !== false" :gutter="16">
      <el-col :span="6">
        <el-form-item label="外箱长（厘米）" label-position="top" :prop="propPrefix ? `${propPrefix}.boxLength` : 'boxLength'">
          <el-input-number v-model="model.boxLength" :disabled="disabled" :min="0" :precision="2" :controls="false" placeholder="选填" class="!w-1/1" />
        </el-form-item>
      </el-col>
      <el-col :span="6">
        <el-form-item label="外箱宽（厘米）" label-position="top" :prop="propPrefix ? `${propPrefix}.boxWidth` : 'boxWidth'">
          <el-input-number v-model="model.boxWidth" :disabled="disabled" :min="0" :precision="2" :controls="false" placeholder="选填" class="!w-1/1" />
        </el-form-item>
      </el-col>
      <el-col :span="6">
        <el-form-item label="外箱高（厘米）" label-position="top" :prop="propPrefix ? `${propPrefix}.boxHeight` : 'boxHeight'">
          <el-input-number v-model="model.boxHeight" :disabled="disabled" :min="0" :precision="2" :controls="false" placeholder="选填" class="!w-1/1" />
        </el-form-item>
      </el-col>
      <el-col :span="6">
        <el-form-item label="外箱毛重（千克）" label-position="top" :prop="propPrefix ? `${propPrefix}.boxGrossWeight` : 'boxGrossWeight'">
          <el-input-number v-model="model.boxGrossWeight" :disabled="disabled" :min="0" :precision="4" :controls="false" placeholder="选填" class="!w-1/1" />
        </el-form-item>
      </el-col>
    </el-row>
    <div v-if="showHint" class="mb-6px text-12px leading-18px text-gray-400">
      装柜算法：有外箱尺寸按「箱数 × 外箱体积」算；没有按「单件体积 × 件数」估算，装柜弹窗会标黄。
    </div>
  </div>
</template>

<script setup lang="ts">
/** 外箱 5 项的表单片段（v-model 整个对象；三处表单共用，字段名一致才不会填错） */
defineOptions({ name: 'JscOuterPackFields' })

type OuterPackModel = {
  hasOuterPack?: boolean | null
  boxLength?: number | null
  boxWidth?: number | null
  boxHeight?: number | null
  boxGrossWeight?: number | null
}

const props = withDefaults(
  defineProps<{
    model: OuterPackModel
    /** @deprecated 兼容旧调用方保留；组件内部固定 6（一行 4 个），传入值不再生效 */
    span?: number
    disabled?: boolean
    /** 表单项 prop 前缀（el-form 的 model 是嵌套对象时用） */
    propPrefix?: string
    /** 是否显示算法说明 */
    showHint?: boolean
  }>(),
  { span: 6, disabled: false, propPrefix: '', showHint: true }
)

const message = useMessage()

/** 有外箱尺寸填着的时候关掉“有外包装”要确认一下：后端不会清，只是不算了 */
const onBeforeToggle = async () => {
  const { model } = props
  // 要关（当前是有）且外箱 4 项有值 → 确认
  if (model.hasOuterPack !== false) {
    const hasBoxValues = [model.boxLength, model.boxWidth, model.boxHeight, model.boxGrossWeight].some((v) => v != null && v !== 0)
    if (!hasBoxValues) return true
    try {
      await message.confirm('关掉“有外包装”后，装柜会改按单件尺寸估算体积；已填的外箱尺寸不会清掉，再打开还在。确定关吗？')
    } catch {
      return false
    }
  }
  return true
}

/** 开关吐出来 true / false；写回 model（null 读出来按有外包装显示，一动就变成明确的 true / false） */
const onToggle = (value: string | number | boolean) => {
  props.model.hasOuterPack = !!value
}
</script>
