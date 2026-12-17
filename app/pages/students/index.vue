<script setup lang="ts">
import { useConnectedPersonnelStore } from '~/stores/connectedPersonnel'
import StudentSummaryList from '~/components/student/StudentSummaryList.vue'
import UserRole from '~~/shared/types/role'

definePageMeta({
  middleware: ['auth', 'role'],
  role: UserRole.Teacher
})

const personnelStore = useConnectedPersonnelStore()
const session = useUserSession()

const year = computed(() => {
  if (!personnelStore.getCurrentYear) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Missing current year'
    })
  }
  return personnelStore.getCurrentYear
})

const departementId = computed(() => {
  const selectedDepartment = personnelStore.getSelectedDepartment
  if (!selectedDepartment || !selectedDepartment.departement.id) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Missing selected department'
    })
  }
  return selectedDepartment.departement.id
})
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
          :year="year"
          :departement-id="departementId"
          has-favorites
          :teacher-id="session.user.value?.numId as string"
        />
      </div>
    </template>
  </UDashboardPanel>
</template>
