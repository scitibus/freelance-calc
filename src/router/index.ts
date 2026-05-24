import { createRouter, createWebHistory } from 'vue-router'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/mutual-termination',
      name: 'mutual-termination',
      component: () => import('@/pages/MutualTerminationPage.vue'),
    },
    {
      path: '/unemployment-benefit',
      name: 'unemployment-benefit',
      component: () => import('@/pages/UnemploymentBenefitPage.vue'),
    },
    {
      path: '/freelance-revenue',
      name: 'freelance-revenue',
      component: () => import('@/pages/FreelanceRevenuePage.vue'),
    },
  ],
})

export default router