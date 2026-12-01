<template>
  <div class="p-20px">
    <el-card shadow="never">
      <div class="flex items-center gap-20px">
        <div>
          <div class="text-24px font-bold">{{ title }}</div>
          <div class="text-14px text-gray-500 mt-8px">
            {{ today }} · {{ nickname }}，欢迎回来
          </div>
        </div>
      </div>
    </el-card>
  </div>
</template>

<script lang="ts" setup>
import { useAppStore } from '@/store/modules/app'
import { useUserStore } from '@/store/modules/user'

defineOptions({ name: 'Home' })

const appStore = useAppStore()
const userStore = useUserStore()
const title = computed(() => appStore.getTitle)
const nickname = computed(() => userStore.getUser.nickname)
const today = new Date().toLocaleDateString('zh-CN', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  weekday: 'long'
})
</script>
