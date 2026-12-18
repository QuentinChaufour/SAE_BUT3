<script setup lang="ts">
import CreateSearchModal from '~/components/student/search/CreateSearchModal.vue'
import StudentSearchTable from '~/components/student/search/StudentSearchTable.vue'
import UserRole from '~~/shared/types/role'

const session = useUserSession()
const store = useConnectedStudentStore()

definePageMeta({
  middleware: ['auth', 'role'],
  role: UserRole.Student
})

function toDossier(search: RechercheStageWithEntreprise) {
  console.log('toDossier', search)
  navigateTo(`/student/dossier/${search.idRecherche}`)
}

</script>

<template>
  <UDashboardPanel>
    <template #header>
      <UDashboardNavbar :title="'Recherche de stages'">
        <template #leading>
          <UDashboardSidebarCollapse />
        </template>

        <template #right>
          <CreateSearchModal @created="(search) => navigateTo(`/student/dossier/${search.idRecherche}`)" />
        </template>
      </UDashboardNavbar>
    </template>

    <template #body>
      <StudentSearchTable
        :num-etu="session.user.value!.numId"
        :id-inscription="store.getSelectedPromotion!.idInscription"
        :read-only="store.isreadOnlyYear"
        @selected="(search) => toDossier(search)"
        @edit="(search) => toDossier(search)"
      />
    </template>
  </UDashboardPanel>
</template>
