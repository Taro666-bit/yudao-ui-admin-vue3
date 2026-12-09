<template>
  <!-- 商品只读详情弹窗（选品记录页【查看商品】用）：只展示不编辑，footer 只有「关 闭」 -->
  <Dialog v-model="dialogVisible" title="商品详情" width="860px">
    <div v-loading="formLoading">
      <ProductDetailPanel :product="product" />
    </div>
    <template #footer>
      <el-button @click="dialogVisible = false">关 闭</el-button>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import * as ProductApi from '@/api/jsc/basedata/product'
import ProductDetailPanel from './ProductDetailPanel.vue'

/** 商品只读详情：选品记录页【查看商品】打开，只看不改 */
defineOptions({ name: 'JscProductDetail' })

const dialogVisible = ref(false)
const formLoading = ref(false)
const product = ref<Partial<ProductApi.JscProductVO>>({})

/** 打开只读详情：按 id 拉商品详情回填 */
const open = async (id: number) => {
  dialogVisible.value = true
  formLoading.value = true
  product.value = {}
  try {
    product.value = (await ProductApi.getProduct(id)) as Partial<ProductApi.JscProductVO>
  } finally {
    formLoading.value = false
  }
}
defineExpose({ open })
</script>
