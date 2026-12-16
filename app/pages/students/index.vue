<script setup lang="ts">
import { useConnectedPersonnelStore } from '~/stores/connectedPersonnel'
import StudentSummaryList from '~/components/student/StudentSummaryList.vue'
import UserRole from '~~/shared/types/role'

definePageMeta({
  middleware: ['auth', 'role'],
  role: UserRole.Teacher
})

const personnelStore = useConnectedPersonnelStore()

</script>

<template>
  <UDashboardPanel>
    <template #header>
      <UDashboardNavbar :title="'Etudiants du département ' + personnelStore.getSelectedDepartment?.departement.nom">
        <template #leading>
          <UDashboardSidebarCollapse />
        </template>
      </UDashboardNavbar>
    </template>

    <template #body>
      <div>
        <StudentSummaryList 
          :year="personnelStore.getCurrentYear"
          :departementId="personnelStore.getSelectedDepartment?.departement.id"
        />
      </div>
    </template>
  </UDashboardPanel>
</template>
