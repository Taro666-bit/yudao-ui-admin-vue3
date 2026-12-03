/** jsc 页面共享常量（非业务枚举，和 enums.ts 分开放） */

/**
 * jsc 列表页默认每页条数。
 * 芋道原生页面各自写死 pageSize: 10，没有全局配置项；jsc 自己的页面统一引用这里，要改只改一处。
 * 分页组件 Pagination 的下拉仍可选 10/20/30/50/100，用户临时切了不影响这里。
 */
export const JSC_PAGE_SIZE = 50
