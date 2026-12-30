import { createRouter, createWebHistory } from 'vue-router'

import { useAuthStore } from '@/stores/auth'
import HomeView from '@/views/HomeView.vue'
import { checkAccess } from './guards'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    // Public pages
    { path: '/', name: 'home', component: HomeView, meta: { fullBleed: true } },
    { path: '/catalogue', name: 'catalog', component: () => import('@/views/CatalogView.vue') },
    {
      path: '/products/:id(\\d+)',
      name: 'product',
      component: () => import('@/views/ProductView.vue'),
      props: (route) => ({ id: Number(route.params.id) }),
    },
    { path: '/cart', name: 'cart', component: () => import('@/views/CartView.vue') },
    {
      path: '/associations',
      name: 'associations',
      component: () => import('@/views/AssociationsView.vue'),
    },
    {
      path: '/associations/:slug',
      name: 'association',
      component: () => import('@/views/AssociationView.vue'),
      props: true,
    },

    // Visitors only
    {
      path: '/login',
      name: 'login',
      component: () => import('@/views/LoginView.vue'),
      meta: { guestOnly: true },
    },
    {
      path: '/register',
      name: 'register',
      component: () => import('@/views/RegisterView.vue'),
      meta: { guestOnly: true },
    },
    // #113: forgotten password; the link of the email opens /reset-password
    // even when someone is logged in on this browser
    {
      path: '/forgot-password',
      name: 'forgot-password',
      component: () => import('@/views/ForgotPasswordView.vue'),
      meta: { guestOnly: true },
    },
    {
      path: '/reset-password',
      name: 'reset-password',
      component: () => import('@/views/ResetPasswordView.vue'),
    },

    // Customers (the API only lets customers place orders)
    {
      path: '/checkout',
      name: 'checkout',
      component: () => import('@/views/CheckoutView.vue'),
      meta: { roles: ['CUSTOMER'] },
    },
    // Every logged-in user (#124: GDPR rights)
    {
      path: '/account',
      name: 'account',
      component: () => import('@/views/AccountView.vue'),
      meta: { requiresAuth: true },
    },
    {
      path: '/orders',
      name: 'orders',
      component: () => import('@/views/OrdersView.vue'),
      meta: { roles: ['CUSTOMER'] },
    },
    {
      path: '/favorites',
      name: 'favorites',
      component: () => import('@/views/FavoritesView.vue'),
      meta: { roles: ['CUSTOMER'] },
    },

    // Administrators
    { path: '/admin', redirect: { name: 'admin-dashboard' } },
    {
      path: '/admin/dashboard',
      name: 'admin-dashboard',
      component: () => import('@/views/admin/DashboardView.vue'),
      meta: { roles: ['ADMIN'] },
    },
    {
      path: '/admin/products',
      name: 'admin-products',
      component: () => import('@/views/admin/AdminProductsView.vue'),
      meta: { roles: ['ADMIN'] },
    },
    {
      path: '/admin/orders',
      name: 'admin-orders',
      component: () => import('@/views/admin/AdminOrdersView.vue'),
      meta: { roles: ['ADMIN'] },
    },
    {
      path: '/admin/associations',
      name: 'admin-associations',
      component: () => import('@/views/admin/AdminAssociationsView.vue'),
      meta: { roles: ['ADMIN'] },
    },
    {
      path: '/admin/users',
      name: 'admin-users',
      component: () => import('@/views/admin/AdminUsersView.vue'),
      meta: { roles: ['ADMIN'] },
    },
    // #237: switch a feature on or off, for everyone or some associations
    {
      path: '/admin/features',
      name: 'admin-features',
      component: () => import('@/views/admin/AdminFeaturesView.vue'),
      meta: { roles: ['ADMIN'] },
    },

    // Association managers: same pages, limited to their association (BR12)
    { path: '/manager', redirect: { name: 'manager-dashboard' } },
    {
      path: '/manager/dashboard',
      name: 'manager-dashboard',
      component: () => import('@/views/admin/DashboardView.vue'),
      meta: { roles: ['MANAGER'] },
      props: { managerPage: true },
    },
    {
      path: '/manager/orders',
      name: 'manager-orders',
      component: () => import('@/views/admin/AdminOrdersView.vue'),
      meta: { roles: ['MANAGER'] },
      props: { managerPage: true },
    },
    {
      path: '/manager/products',
      name: 'manager-products',
      component: () => import('@/views/admin/AdminProductsView.vue'),
      meta: { roles: ['MANAGER'] },
      props: () => ({ associationId: useAuthStore().user?.associationId ?? null }),
    },

    {
      path: '/:pathMatch(.*)*',
      name: 'not-found',
      component: () => import('@/views/NotFoundView.vue'),
    },
  ],
  scrollBehavior: () => ({ top: 0 }),
})

router.beforeEach((to) => checkAccess(to, useAuthStore()))

export default router
