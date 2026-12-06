// 付款弹窗测试专用 vitest 配置（2026-12-06「金额只读」任务临时加）：
// 根 vite.config.ts 的插件链（UnoCSS / ElementPlus 样式注入）在 node 外置加载 .css 会炸；
// 这里给组件测试一个最小插件链（Vue + AutoImport）+ css:false + happy-dom。
// 注意：不 import 'vitest/config'（配置被打到项目 node_modules/.vite-temp 下加载，pnpm 布局里没有 vitest 包会 ERR_MODULE_NOT_FOUND），
// 直接默认导出普通对象即可，defineConfig 只是类型辅助不是必需。
// 跑法：npx -p vitest@3.2.7 -p happy-dom@15.11.7 vitest run <spec> --globals --config vitest.pay.config.mts
// @ts-nocheck
import vue from '@vitejs/plugin-vue'
import AutoImport from 'unplugin-auto-import/vite'
import path from 'path'

export default {
  plugins: [
    vue(),
    AutoImport({
      include: [/\.[tj]sx?$/, /\.vue$/, /\.vue\?vue/],
      imports: [
        'vue',
        {
          '@/hooks/web/useMessage': ['useMessage']
        }
      ]
    })
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
      // async-validator 是 cjs（main=dist-node），vitest 直接跑（不走 optimizeDeps 预构建）时
      // cjs interop 断掉：element-plus form-item 拿到的 AsyncValidator 不是构造函数，
      // el-form 全量 validate 对 required 规则一律放行（reject 值 undefined 被吞）。
      // 强制指到 ESM 的 dist-web 后 interop 正常、校验生效（2026-12-06 付款弹窗测试实测）。
      'async-validator': path.resolve(
        __dirname,
        'node_modules/.pnpm/async-validator@4.2.5/node_modules/async-validator/dist-web/index.js'
      )
    },
    extensions: ['.mjs', '.js', '.ts', '.jsx', '.tsx', '.json']
  },
  test: {
    environment: 'happy-dom',
    css: false,
    globals: true,
    // 把 async-validator 内联进 vitest 处理（否则 cjs 外置加载时 interop 断，element-plus 校验静默失效）
    server: {
      deps: {
        inline: [/[\\/]node_modules[\\/](async-validator|element-plus|@element-plus)[\\/]/]
      }
    }
  }
}
