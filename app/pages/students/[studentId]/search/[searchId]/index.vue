<script setup lang="ts">
import Dossier from "~/components/dossier/Dossier.vue";
import UserRole from '~~/shared/types/role'

definePageMeta({
  middleware: ['auth', 'role'],
  role: UserRole.Teacher
})

const studentId = useRoute().params
console.log('Router params', studentId)
const numEtu = Array.isArray(studentId) ? studentId[0] : studentId

if (!numEtu) {
  throw createError({
    statusCode: 404,
    statusMessage: 'L’étudiant est introuvable.'
  })
}

const searchId = useRoute().params.searchId
const idDossier = Array.isArray(searchId) ? Number(searchId[0]) : Number(searchId)

const teacherStore = useConnectedPersonnelStore()

const departmentId = teacherStore.getSelectedDepartment?.departement.id

if(!departmentId) {
  throw createError({
    statusCode: 404,
    statusMessage: 'Le département sélectionné est introuvable.'
  })
}

</script>

<template>
  <UDashboardPanel>
    <template #header>
      <UDashboardNavbar :title="'Recherche de stages'">
        <template #leading>
          <UDashboardSidebarCollapse />
        </template>
      </UDashboardNavbar>
    </template>

    <template #body>
      <Dossier
        :num-etu="numEtu"
        :id-dossier="idDossier"
        :departement-id="departmentId"
        :isread-only="true"
      />
    </template>
  </UDashboardPanel>
</template>
