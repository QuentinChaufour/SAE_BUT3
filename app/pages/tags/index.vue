<script setup lang="ts">
import TagModal from '~/components/departments/tags/TagModal.vue'
import TagsTable from '~/components/departments/tags/TagsTable.vue'
import UserRole from '~~/shared/types/role'

definePageMeta({
  middleware: ['auth', 'role'],
  role: [UserRole.Secretary]
})

const store = useConnectedPersonnelStore()
const idDepartment = store.getSelectedDepartment!.departement.id

const tagsTable = useTemplateRef('tagsTable')
</script>

<template>
  <UDashboardPanel>
    <template #header>
      <UDashboardNavbar title="Domaines">
        <template #leading>
          <UDashboardSidebarCollapse />
        </template>

        <template #right>
          <TagModal
            :id-department="idDepartment"
            @saved="tagsTable?.refresh()"
          />
        </template>
      </UDashboardNavbar>
    </template>

    <template #body>
      <TagsTable
        ref="tagsTable"
        :department-id="idDepartment"
        @edit-name="tagsTable?.refresh()"
      />
    </template>
  </UDashboardPanel>
</template>
