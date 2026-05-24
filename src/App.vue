<script setup lang="ts">
import AppHeader from '@/components/layout/AppHeader.vue'
import AppSidebar from '@/components/layout/AppSidebar.vue'
</script>

<template>
  <el-container class="app-container">
    <AppHeader />
    <el-container>
      <AppSidebar />
      <el-main>
        <router-view />
      </el-main>
    </el-container>
  </el-container>
</template>

<style scoped>
.app-container {
  height: 100vh;
}

.el-main {
  background: var(--el-bg-color-page);
}
</style>
