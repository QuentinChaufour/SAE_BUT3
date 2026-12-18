<script setup lang="ts">
import { UBreadcrumb } from '#components'
import TagModal from '~/components/departments/tags/TagModal.vue'
import TagsTable from '~/components/departments/tags/TagsTable.vue'
import type { Departement } from '~~/generated/prisma/client'
import UserRole from '~~/shared/types/role'

definePageMeta({
  path: '/departments/:id(\\d+)/tags',
  middleware: ['auth', 'role'],
  role: [UserRole.Admin]
})

type DepartmentFetchData = Departement & {
  DepartementTag: {
    idTag: number
    nomTag: string
  }[]
}

const route = useRoute()

const { data } = await useFetch<DepartmentFetchData>(`/api/departments/${route.params.id}`)

if (!data.value) {
  throw createError({ statusCode: 404, statusMessage: 'Unknown department', fatal: true })
}

const tagsTable = useTemplateRef('tagsTable')
const breadcrumbs = [
  { label: `Département ${data.value.nom}`, to: '/departments' },
  { label: 'Domaines', to: `/departments/${route.params.id}/tags` }
]
</script>

<template>
  <UDashboardPanel>
    <template #header>
      <UDashboardNavbar>
        <template #trailing>
          <UBreadcrumb :items="breadcrumbs" />
        </template>

        <template #leading>
          <UDashboardSidebarCollapse />
        </template>

        <template #right>
          <TagModal
            :id-department="data!.idDepartement"
            @saved="tagsTable?.refresh()"
          />
        </template>
      </UDashboardNavbar>
    </template>

    <template #body>
      <TagsTable
        ref="tagsTable"
        :department-id="data!.idDepartement"
        @edit-name="tagsTable?.refresh()"
      />
    </template>
  </UDashboardPanel>
</template>
