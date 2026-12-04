<template>
  <!-- 外箱尺寸输入（2026-12-03 v1.1）：商品编辑 / 新建、选品提交、选品采购审批三处共用；非必填，知道就填 -->
  <div class="w-full">
    <!-- 开关 + 外箱 4 项同一行（4 + 5×4 = 24）；关掉“有外包装”只隐藏外箱 4 项（后端照样保存，不偷偷清） -->
    <el-row :gutter="16">
      <el-col :span="4">
        <el-form-item label="有无外包装" :prop="propPrefix ? `${propPrefix}.hasOuterPack` : 'hasOuterPack'" class="outer-pack-item">
          <!-- 后端 null = 视为有外包装；开关只认 true / false，所以 model.hasOuterPack === false 才显示“关” -->
          <el-switch
            :model-value="model.hasOuterPack !== false"
            :disabled="disabled"
            :before-change="onBeforeToggle"
            @update:model-value="onToggle"
          />
          <div class="w-full text-12px leading-18px text-gray-400">{{ model.hasOuterPack === false ? '没有：装柜体积按单件尺寸估' : '有：填右侧外箱尺寸' }}</div>
        </el-form-item>
      </el-col>
      <template v-if="model.hasOuterPack !== false">
        <el-col :span="5">
          <el-form-item label="外箱长（厘米）" :prop="propPrefix ? `${propPrefix}.boxLength` : 'boxLength'">
            <el-input-number v-model="model.boxLength" :disabled="disabled" :min="0" :precision="2" :controls="false" placeholder="选填" class="!w-1/1" />
          </el-form-item>
        </el-col>
        <el-col :span="5">
          <el-form-item label="外箱宽（厘米）" :prop="propPrefix ? `${propPrefix}.boxWidth` : 'boxWidth'">
            <el-input-number v-model="model.boxWidth" :disabled="disabled" :min="0" :precision="2" :controls="false" placeholder="选填" class="!w-1/1" />
          </el-form-item>
        </el-col>
        <el-col :span="5">
          <el-form-item label="外箱高（厘米）" :prop="propPrefix ? `${propPrefix}.boxHeight` : 'boxHeight'">
            <el-input-number v-model="model.boxHeight" :disabled="disabled" :min="0" :precision="2" :controls="false" placeholder="选填" class="!w-1/1" />
          </el-form-item>
        </el-col>
        <el-col :span="5">
          <el-form-item label="外箱毛重（千克）" :prop="propPrefix ? `${propPrefix}.boxGrossWeight` : 'boxGrossWeight'">
            <el-input-number v-model="model.boxGrossWeight" :disabled="disabled" :min="0" :precision="4" :controls="false" placeholder="选填" class="!w-1/1" />
          </el-form-item>
        </el-col>
      </template>
    </el-row>
    <div v-if="showHint" class="mb-6px -mt-6px text-12px leading-18px text-gray-400">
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
    /** 每项占几列（24 栅格）；默认 6 = 一行 4 个 */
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

<style lang="scss" scoped>
// 开关内容区允许换行：灰字提示换到开关下方，不和开关挤同一行
.outer-pack-item :deep(.el-form-item__content) {
  flex-wrap: wrap;
}
</style>
