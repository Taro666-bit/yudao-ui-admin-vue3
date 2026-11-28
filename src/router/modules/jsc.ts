import { Layout } from '@/utils/routerHelper'

/**
 * JSC 跨境电商中台 - 静态路由（开发期临时用，正式路由由后端菜单表驱动，见 04 4.11.4 / 5.1 的菜单 SQL）
 *
 * - 「开发第 1 步」的 9 个正式页面（路径、组件、路由名照 03 第四部分路由表）排在最前面；
 * - 后面是还没重做的原型页面（第 2～6 步逐步换成正式页面）；旧原型的 base/* 四个目录已按 04 4.11.5 重排 / 废弃；
 * - 菜单 SQL 进库后本文件及 permission.ts / router/index.ts 里的两处引用一起删掉（回到芋道原样）。
 */
const jscRouter: AppRouteRecordRaw[] = [
  {
    path: '/jsc',
    component: Layout,
    name: 'JscRoot',
    redirect: '/jsc/purchase/order',
    meta: { title: '跨境中台', icon: 'ep:ship', alwaysShow: true },
    children: [
      // ========== 基础数据（开发第 1 步，超管维护） ==========
      {
        path: 'base/project',
        name: 'JscProject',
        component: () => import('@/views/jsc/base/project/index.vue'),
        meta: { title: '项目', icon: 'ep:folder-opened' }
      },
      {
        path: 'base/shop',
        name: 'JscShop',
        component: () => import('@/views/jsc/base/shop/index.vue'),
        meta: { title: '店铺', icon: 'ep:shop' }
      },
      {
        path: 'base/warehouse',
        name: 'JscWarehouse',
        component: () => import('@/views/jsc/base/warehouse/index.vue'),
        meta: { title: '海外仓', icon: 'ep:house' }
      },
      {
        path: 'base/our-header',
        name: 'JscOurHeader',
        component: () => import('@/views/jsc/base/our-header/index.vue'),
        meta: { title: '我方抬头', icon: 'ep:postcard' }
      },
      // ========== 运营（开发第 1 步） ==========
      {
        path: 'operation/category',
        name: 'JscCategory',
        component: () => import('@/views/jsc/operation/category/index.vue'),
        meta: { title: '商品分类', icon: 'ep:collection' }
      },
      {
        path: 'operation/product',
        name: 'JscProduct',
        component: () => import('@/views/jsc/operation/product/index.vue'),
        meta: { title: '商品', icon: 'ep:goods' }
      },
      // ========== 采购（开发第 1 步） ==========
      {
        path: 'purchase/supplier',
        name: 'JscSupplier',
        component: () => import('@/views/jsc/purchase/supplier/index.vue'),
        meta: { title: '供应商档案', icon: 'ep:office-building' }
      },
      // ========== 物流（开发第 1 步） ==========
      {
        path: 'shipping/service-provider',
        name: 'JscServiceProvider',
        component: () => import('@/views/jsc/shipping/service-provider/index.vue'),
        meta: { title: '服务商档案', icon: 'ep:headset' }
      },
      {
        path: 'shipping/consignee',
        name: 'JscConsignee',
        component: () => import('@/views/jsc/shipping/consignee/index.vue'),
        meta: { title: '收货人抬头', icon: 'ep:avatar' }
      },
      // ========== 以下为尚未重做的原型页面（第 2～6 步处理） ==========
      // 选品
      {
        path: 'product/selection',
        name: 'JscProductSelection',
        component: () => import('@/views/jsc/product/selection/index.vue'),
        meta: { title: '选品记录', icon: 'ep:search' }
      },
      {
        path: 'product/pool',
        name: 'JscProductPool',
        component: () => import('@/views/jsc/product/pool/index.vue'),
        meta: { title: '选品池', icon: 'ep:collection' }
      },
      // 货链
      {
        path: 'purchase/order',
        name: 'JscPurchaseOrder',
        component: () => import('@/views/jsc/purchase/order/index.vue'),
        meta: { title: '采购单', icon: 'ep:document' }
      },
      {
        path: 'shipping/outbound',
        name: 'JscShippingOutbound',
        component: () => import('@/views/jsc/shipping/outbound/index.vue'),
        meta: { title: '出货计划', icon: 'ep:box' }
      },
      {
        path: 'shipping/plan',
        name: 'JscShippingPlan',
        component: () => import('@/views/jsc/shipping/plan/index.vue'),
        meta: { title: '出运计划', icon: 'ep:ship' }
      },
      {
        path: 'shipping/customs',
        name: 'JscShippingCustoms',
        component: () => import('@/views/jsc/shipping/customs/index.vue'),
        meta: { title: '报关工作台', icon: 'ep:stamp', hidden: true }
      },
      {
        path: 'shipping/voyage',
        name: 'JscShippingVoyage',
        component: () => import('@/views/jsc/shipping/voyage/index.vue'),
        meta: { title: '出运单', icon: 'ep:position' }
      },
      {
        path: 'shipping/voyage/detail/:id',
        name: 'JscShippingVoyageDetail',
        component: () => import('@/views/jsc/shipping/voyage/detail/index.vue'),
        meta: { title: '出运单详情', hidden: true, activeMenu: '/jsc/shipping/voyage' }
      },
      // 钱链
      {
        path: 'payment/manage',
        name: 'JscPaymentManage',
        component: () => import('@/views/jsc/payment/manage/index.vue'),
        meta: { title: '付款管理', icon: 'ep:money' }
      },
      {
        path: 'contract/list',
        name: 'JscContractList',
        component: () => import('@/views/jsc/contract/list/index.vue'),
        meta: { title: '采购合同', icon: 'ep:tickets' }
      }
    ]
  }
]

export default jscRouter
