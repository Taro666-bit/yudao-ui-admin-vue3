<template>
  <!-- 左：整棵分类树，展开、按排序；节点上【新增子分类】【编辑】【上移】【下移】【删除】 -->
  <el-row :gutter="16">
    <el-col :span="9">
      <ContentWrap>
        <div class="mb-10px flex items-center justify-between">
          <span class="font-bold">商品分类</span>
          <el-button type="primary" plain size="small" @click="openForm('create')" v-hasPermi="['jsc:category:create']">
            <Icon icon="ep:plus" class="mr-5px" />新增一级分类
          </el-button>
        </div>
        <el-tree
          v-if="tree.length"
          ref="treeRef"
          class="jsc-category-tree"
          v-loading="moving"
          :data="tree"
          node-key="id"
          default-expand-all
          highlight-current
          :expand-on-click-node="false"
          :props="{ label: 'name', children: 'children' }"
          @node-click="onNodeClick"
        >
          <template #default="{ data }">
            <div class="jsc-cat-node">
              <div class="min-w-0 flex-1 truncate">
                <span>{{ data.name }}</span>
                <!-- 中间节点标灰“仅分组”；叶子节点显示商品数 -->
                <el-tag v-if="!isLeaf(data)" class="ml-6px" type="info" size="small" :disable-transitions="true">
                  仅分组
                </el-tag>
                <span v-if="isLeaf(data)" class="ml-6px text-12px text-gray-400">
                  {{ data.code || '未填编码' }} · {{ data.productCount ?? 0 }} 个商品
                </span>
              </div>
              <!-- 节点上的操作：鼠标移到这一行才显示 -->
              <div class="jsc-cat-ops" @click.stop>
                <el-button
                  link
                  type="primary"
                  size="small"
                  @click="openForm('create', undefined, data.id)"
                  v-hasPermi="['jsc:category:create']"
                >
                  新增子分类
                </el-button>
                <el-button link type="primary" size="small" @click="openForm('update', data.id)" v-hasPermi="['jsc:category:update']">
                  编辑
                </el-button>
                <el-button link type="primary" size="small" :disabled="!canMove(data, -1)" @click="move(data, -1)" v-hasPermi="['jsc:category:update']">
                  上移
                </el-button>
                <el-button link type="primary" size="small" :disabled="!canMove(data, 1)" @click="move(data, 1)" v-hasPermi="['jsc:category:update']">
                  下移
                </el-button>
                <el-button link type="danger" size="small" @click="handleDelete(data)" v-hasPermi="['jsc:category:delete']">
                  删除
                </el-button>
              </div>
            </div>
          </template>
        </el-tree>
        <JscEmptyState v-else :text="JSC_EMPTY_HINT.category">
          <el-button v-hasPermi="['jsc:category:create']" type="primary" @click="openForm('create')">
            <Icon icon="ep:plus" class="mr-5px" />新增一级分类
          </el-button>
        </JscEmptyState>
      </ContentWrap>
    </el-col>

    <!-- 右：选中分类下的商品；点商品 → 商品页该条 -->
    <el-col :span="15">
      <ContentWrap>
        <div class="mb-10px font-bold">
          {{ currentNode ? `${currentNode.name} 下的商品` : '请选择左侧的分类' }}
        </div>
        <el-alert
          v-if="currentNode && !isLeaf(currentNode)"
          type="info"
          :closable="false"
          show-icon
          title="中间分类仅分组，商品挂在叶子分类上。请选一个叶子分类查看商品。"
        />
        <template v-else-if="currentNode">
          <el-table v-loading="productLoading" :data="productList" @row-click="goProduct">
            <el-table-column label="SKU 编码" prop="sku" min-width="140" />
            <el-table-column label="品名" prop="name" min-width="200" show-overflow-tooltip />
            <el-table-column label="长 / 宽 / 高（厘米）" min-width="170">
              <template #default="{ row }">{{ row.length }} × {{ row.width }} × {{ row.height }}</template>
            </el-table-column>
            <el-table-column label="每箱装数" prop="packQty" width="100" align="center" />
            <el-table-column label="更新时间" width="180" align="center" :formatter="dateFormatter" />
          </el-table>
          <Pagination
            :total="productTotal"
            v-model:page="productQuery.pageNo"
            v-model:limit="productQuery.pageSize"
            @pagination="getProductList"
          />
        </template>
      </ContentWrap>
    </el-col>
  </el-row>

  <!-- 节点弹窗：分类名称、上级分类、分类编码、排序 -->
  <CategoryForm ref="formRef" @success="loadTree" />
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router'
import { dateFormatter } from '@/utils/formatTime'
import { handleTree } from '@/utils/tree'
import * as CategoryApi from '@/api/jsc/basedata/category'
import * as ProductApi from '@/api/jsc/basedata/product'
import { JSC_PAGE_SIZE } from '@/api/jsc/common/constants'
import CategoryForm from './CategoryForm.vue'
import JscEmptyState from '@/views/jsc/components/JscEmptyState.vue'
import { JSC_EMPTY_HINT } from '@/views/jsc/components/list'

/** 运营 > 商品分类（运营主管维护）：多级分类树，SKU 必须挂在叶子节点上 */
defineOptions({ name: 'JscCategory' })

const message = useMessage()
const router = useRouter()

type CategoryNode = CategoryApi.JscCategoryVO

const treeRef = ref()
const tree = ref<CategoryNode[]>([])
const currentNode = ref<CategoryNode>()
const moving = ref(false)

const isLeaf = (node: CategoryNode) => !(node.children && node.children.length > 0)
/** 深度优先找：返回命中节点所在的那个数组（= 它和它的兄弟们） */
const findSiblings = (nodes: CategoryNode[], id: number): CategoryNode[] | undefined => {
  if (nodes.some((node) => node.id === id)) return nodes
  for (const node of nodes) {
    if (node.children?.length) {
      const found = findSiblings(node.children, id)
      if (found) return found
    }
  }
}
const findNode = (nodes: CategoryNode[], id: number): CategoryNode | undefined => {
  for (const node of nodes) {
    if (node.id === id) return node
    const found = node.children?.length ? findNode(node.children, id) : undefined
    if (found) return found
  }
}
const siblingsOf = (node: CategoryNode) => findSiblings(tree.value, node.id!) ?? []
const canMove = (node: CategoryNode, offset: number) => {
  const index = siblingsOf(node).findIndex((item) => item.id === node.id)
  return index + offset >= 0 && index + offset < siblingsOf(node).length
}

const loadTree = async () => {
  const list = await CategoryApi.getCategoryList()
  // 整棵树展开、按排序（排序号相同按 id）
  const sorted = [...list].sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0) || (a.id ?? 0) - (b.id ?? 0))
  tree.value = handleTree(sorted.map((node) => ({ ...node })))
  // 刷新后保持选中；没了（被删了）就清掉
  const kept = currentNode.value && findNode(tree.value, currentNode.value.id!)
  currentNode.value = kept || undefined
  if (kept) {
    await nextTick()
    treeRef.value?.setCurrentKey(kept.id)
  }
  await getProductList()
}

const onNodeClick = async (node: CategoryNode) => {
  currentNode.value = node
  productQuery.pageNo = 1
  await getProductList()
}

/**
 * 【上移】【下移】：和相邻的兄弟换位置。
 * 设计决定：移动后把这一组兄弟的排序重排成它们的顺序号（0、1、2…）再保存——
 * 只交换两个相同的排序号顺序不会变，重排才能保证移了就生效。
 * 第 14 批 #5：整组兄弟一次提交给批量排序接口（一个事务重编 sort）。
 */
const move = async (node: CategoryNode, offset: number) => {
  const siblings = siblingsOf(node)
  const index = siblings.findIndex((item) => item.id === node.id)
  const target = index + offset
  if (target < 0 || target >= siblings.length) return
  const reordered = [...siblings]
  ;[reordered[index], reordered[target]] = [reordered[target], reordered[index]]
  moving.value = true
  try {
    await CategoryApi.updateCategorySortBatch({
      parentId: node.parentId ?? 0, // 0 = 一级分类
      ids: reordered.map((item) => item.id!)
    })
    await loadTree()
  } finally {
    moving.value = false
  }
}

const formRef = ref()
const openForm = (type: string, id?: number, parentId?: number) => {
  formRef.value.open(type, id, parentId)
}

/** 删除：有子节点或挂着商品 → 后端拦住并提示先挪走 */
const handleDelete = async (node: CategoryNode) => {
  try {
    await message.delConfirm('确定删除？')
    await CategoryApi.deleteCategory(node.id!)
    if (currentNode.value?.id === node.id) {
      currentNode.value = undefined
    }
    await loadTree()
  } catch {}
}

// ======================== 右侧：选中分类下的商品 ========================
const productLoading = ref(false)
const productList = ref<ProductApi.JscProductVO[]>([])
const productTotal = ref(0)
const productQuery = reactive({
  pageNo: 1,
  pageSize: JSC_PAGE_SIZE,
  categoryId: undefined as number | undefined
})

const getProductList = async () => {
  if (!currentNode.value || !isLeaf(currentNode.value)) {
    productList.value = []
    productTotal.value = 0
    return
  }
  productQuery.categoryId = currentNode.value.id
  productLoading.value = true
  try {
    const data = await ProductApi.getProductPage(productQuery)
    productList.value = data.list
    productTotal.value = data.total
  } finally {
    productLoading.value = false
  }
}

/** 跳转：商品页该条（商品页按 ?id= 打开编辑弹窗）。路由 2026-12-03 v1.1 挪到「商品」分组下，组件文件没挪 */
const goProduct = (row: ProductApi.JscProductVO) => {
  router.push({ path: '/jsc/product/index', query: { id: String(row.id) } })
}

onMounted(loadTree)
</script>

<style lang="scss">
// 节点里放了两行内容时行要能撑开（只作用于本页的树）
.jsc-category-tree > .el-tree-node__content,
.jsc-category-tree .el-tree-node__children > .el-tree-node__content {
  height: auto;
  min-height: 32px;
  padding-top: 2px;
  padding-bottom: 2px;
}

.jsc-cat-node {
  display: flex;
  align-items: center;
  width: 100%;
  min-height: 26px;
  padding: 2px 0;

  .jsc-cat-ops {
    flex-shrink: 0;
    visibility: hidden;
  }

  .el-tree-node__content:hover & .jsc-cat-ops,
  &:hover .jsc-cat-ops {
    visibility: visible;
  }
}
</style>
