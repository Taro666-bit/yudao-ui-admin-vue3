<template>
  <!-- 商品只读内容（纯展示）：商品详情弹窗、确认转商品弹窗共用；数据由父组件传入，自己不发请求 -->
  <div>
    <!-- 一、基本信息 -->
    <div class="detail-section-title">基本信息</div>
    <el-descriptions :column="3" border class="mb-16px">
      <el-descriptions-item label="SKU">{{ product.sku || '-' }}</el-descriptions-item>
      <el-descriptions-item label="品名">{{ product.name || '-' }}</el-descriptions-item>
      <el-descriptions-item label="分类">{{ product.categoryName || '-' }}</el-descriptions-item>
      <el-descriptions-item label="来源">{{ sourceLabel }}</el-descriptions-item>
      <el-descriptions-item label="资料完整度">{{
        product.dataComplete == null ? '-' : product.dataComplete ? '齐全' : '缺项'
      }}</el-descriptions-item>
    </el-descriptions>

    <!-- 二、尺寸重量：loadCalc 是装柜行算法（要件数），详情只展示后端存的字段 -->
    <div class="detail-section-title">尺寸重量</div>
    <el-descriptions :column="3" border class="mb-16px">
      <el-descriptions-item label="单件长（厘米）">{{
        fmtNum(product.length, 2)
      }}</el-descriptions-item>
      <el-descriptions-item label="单件宽（厘米）">{{
        fmtNum(product.width, 2)
      }}</el-descriptions-item>
      <el-descriptions-item label="单件高（厘米）">{{
        fmtNum(product.height, 2)
      }}</el-descriptions-item>
      <el-descriptions-item label="有无外包装">{{ hasOuterPackLabel }}</el-descriptions-item>
      <el-descriptions-item label="外箱长（厘米）">{{
        fmtNum(product.boxLength, 2)
      }}</el-descriptions-item>
      <el-descriptions-item label="外箱宽（厘米）">{{
        fmtNum(product.boxWidth, 2)
      }}</el-descriptions-item>
      <el-descriptions-item label="外箱高（厘米）">{{
        fmtNum(product.boxHeight, 2)
      }}</el-descriptions-item>
      <el-descriptions-item label="外箱毛重（千克）">{{
        fmtNum(product.boxGrossWeight, 2)
      }}</el-descriptions-item>
      <el-descriptions-item label="体积（m³）">{{
        fmtNum(product.unitVolume, 6)
      }}</el-descriptions-item>
      <el-descriptions-item label="净重（千克）">{{
        fmtNum(product.netWeight, 4)
      }}</el-descriptions-item>
      <el-descriptions-item label="毛重（千克）">{{
        fmtNum(product.grossWeight, 4)
      }}</el-descriptions-item>
      <el-descriptions-item label="每箱装数">{{ fmtNum(product.packQty, 0) }}</el-descriptions-item>
    </el-descriptions>

    <!-- 三、报关 -->
    <div class="detail-section-title">报关</div>
    <el-descriptions :column="3" border class="mb-16px">
      <el-descriptions-item label="HS 编码">{{ product.hsCode || '-' }}</el-descriptions-item>
      <el-descriptions-item label="是否商检">{{ needInspectionLabel }}</el-descriptions-item>
      <el-descriptions-item label="法定计量单位">{{ product.legalUnit || '-' }}</el-descriptions-item>
      <el-descriptions-item label="英文品名">{{ product.englishName || '-' }}</el-descriptions-item>
      <el-descriptions-item label="申报要素" :span="3">{{
        product.declElements || '-'
      }}</el-descriptions-item>
    </el-descriptions>

    <!-- 四、供货供应商（VO 无币种字段；refPrice 是参考不含税单价） -->
    <div class="detail-section-title">供货供应商</div>
    <el-table :data="product.suppliers || []" border class="mb-16px" size="small">
      <el-table-column label="供应商" min-width="180" show-overflow-tooltip>
        <template #default="{ row }">{{ row.supplierName || '-' }}</template>
      </el-table-column>
      <el-table-column label="参考单价（元，不含税）" width="160" align="right">
        <template #default="{ row }">{{ fmtNum(row.refPrice, 2) }}</template>
      </el-table-column>
      <el-table-column label="税点（%）" width="100" align="right">
        <template #default="{ row }">{{ fmtNum(row.taxPercent, 2) }}</template>
      </el-table-column>
      <el-table-column label="是否默认" width="90" align="center">
        <template #default="{ row }">
          <el-tag v-if="row.isDefault" :disable-transitions="true" type="success">默认</el-tag>
          <span v-else>-</span>
        </template>
      </el-table-column>
    </el-table>

    <!-- 五、认证要求 -->
    <div class="detail-section-title">认证要求（暂时不用）</div>
    <div v-if="(product.certs || []).length" class="mb-16px">
      <el-tag
        v-for="(cert, idx) in product.certs"
        :key="idx"
        class="mr-8px mb-4px"
        :disable-transitions="true"
      >
        {{ cert.countryCode ? `${cert.countryCode} · ` : '' }}{{ cert.certName }}
      </el-tag>
    </div>
    <div v-else class="detail-empty mb-16px">-</div>

    <!-- 六、备注（商品 VO 无备注字段，占位） -->
    <div class="detail-section-title">备注</div>
    <div class="detail-empty">-</div>
  </div>
</template>

<script setup lang="ts">
import type { JscProductVO } from '@/api/jsc/basedata/product'

/** 商品只读内容：父组件拿到商品数据后传进来；不自己拉接口，方便多个弹窗复用 */
defineOptions({ name: 'JscProductDetailPanel' })

const props = defineProps<{
  product: Partial<JscProductVO>
}>()

/** 来源：VO 注释的三个值（SELECTION 选品通过 / IMPORT 导入 / MANUAL 手工新建），无字典，前端直接映射 */
const SOURCE_LABEL: Record<string, string> = {
  SELECTION: '选品通过',
  IMPORT: '导入',
  MANUAL: '手工新建'
}
const sourceLabel = computed(() => SOURCE_LABEL[props.product.sourceType || ''] || '-')

const hasOuterPackLabel = computed(() => {
  const v = props.product.hasOuterPack
  if (v == null) return '有'
  return v ? '有' : '无'
})

const needInspectionLabel = computed(() => {
  const v = props.product.needInspection
  if (v == null) return '待确认'
  return v ? '是' : '否'
})

/** 数字展示：空显示 -，0 照显；去尾零照 format 的习惯走 toFixed + trim */
const fmtNum = (v?: number | null, digits = 2) => {
  if (v == null) return '-'
  const s = Number(v).toFixed(digits)
  return digits > 0 ? s.replace(/\.?0+$/, (m) => (m.startsWith('.') ? '' : m)) : s
}
</script>

<style lang="scss" scoped>
.detail-section-title {
  margin-bottom: 8px;
  font-weight: 600;
}

.detail-empty {
  color: var(--el-text-color-secondary);
}

.mb-16px :deep(.el-descriptions__cell) {
  word-break: break-all;
}
</style>
