<script setup lang="ts">
import type { NavigationMenuItem } from '@nuxt/ui'
import UserMenu from './UserMenu.vue'
import UserRole from '~~/shared/types/role.js'
import StudentFormationSwitcher from './sidebar/StudentFormationSwitcher.vue'
import PersonnelDepartmentSwitcher from './sidebar/PersonnelDepartmentSwitcher.vue'

const open = ref(true)

const session = useUserSession()
const role = session.user.value?.role

function getLinksByRole(role: UserRole | undefined): NavigationMenuItem[] {
  if (!role) return []

  switch (role) {
    case UserRole.Student:
      return [{
        label: 'Recherche de stages',
        icon: 'i-lucide-search',
        to: '/student/search/'
      }]
    case UserRole.Secretary:
      return [
        ...getLinksByRole(UserRole.Teacher),
        {
          label: 'Enseignants',
          icon: 'i-lucide-users',
          to: '/teachers/'
        },
        {
          label: 'Domaines',
          icon: 'i-lucide-tag',
          to: '/tags/'
        }
      ]
    case UserRole.Teacher:
      return [
        {
          label: 'Tableau de bord',
          icon: 'i-lucide-layout-dashboard',
          to: '/dashboard/'
        }, {
          label: 'Étudiants',
          icon: 'i-lucide-users',
          to: '/students/'
        },
        {
          label: 'Soutenances',
          icon: 'i-lucide-calendar',
          to: '/soutenances/generate/' // TODO: A remplacer par /soutenances/ une fois que la page sera faite
        },
        {
          label: 'Entreprises',
          icon: 'i-lucide-building',
          to: '/companies/'
        }
      ]
    case UserRole.Admin:
      return [
        {
          label: 'Départements',
          icon: 'i-lucide-building',
          to: '/departments/'
        },
        {
          label: 'Administrateurs',
          icon: 'i-lucide-user',
          to: '/admins/'
        }
      ]
    default:
      return []
  }
}
</script>

<template>
  <UDashboardGroup unit="rem">
    <UDashboardSidebar
      id="default"
      v-model:open="open"
      collapsible
      resizable
      class="bg-elevated/25"
      :ui="{ footer: 'lg:border-t lg:border-default' }"
    >
      <template #header>
        <UIcon
          name="i-logos-nuxt-icon"
          class="size-8"
        />
      </template>

      <template #default="{ collapsed }">
        <UNavigationMenu
          :collapsed="collapsed"
          :items="getLinksByRole(role)"
          orientation="vertical"
          tooltip
          popover
        />

        <StudentFormationSwitcher
          v-if="role === UserRole.Student"
          :collapsed="collapsed"
          orientation="vertical"
          tooltip
          class="mt-auto"
        />
        <PersonnelDepartmentSwitcher
          v-else-if="[UserRole.Teacher, UserRole.Secretary].includes(role!)"
          :collapsed="collapsed"
          orientation="vertical"
          tooltip
          class="mt-auto"
        />
      </template>

      <template #footer="{ collapsed }">
        <UserMenu :collapsed="collapsed" />
      </template>
    </UDashboardSidebar>

    <slot />
  </UDashboardGroup>
</template>
