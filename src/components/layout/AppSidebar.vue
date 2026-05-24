<script setup lang="ts">
import { useRouter, useRoute } from 'vue-router'

const router = useRouter()
const route = useRoute()

const handleSelect = (index: string) => {
  router.push(index)
}
</script>

<template>
  <el-aside class="app-sidebar">
    <el-menu
      :default-active="route.path"
      router
      @select="handleSelect"
    >
      <el-menu-item index="/mutual-termination">
        <span>Mutual Termination Calculator</span>
      </el-menu-item>
      <el-menu-item index="/unemployment-benefit">
        <span>Unemployment Benefit Calculator</span>
      </el-menu-item>
      <el-menu-item index="/freelance-revenue">
        <span>Freelance Revenue Calculator</span>
      </el-menu-item>
    </el-menu>
  </el-aside>
</template>

<style scoped>
.app-sidebar {
  border-right: 1px solid var(--el-border-color-light);
}
</style>