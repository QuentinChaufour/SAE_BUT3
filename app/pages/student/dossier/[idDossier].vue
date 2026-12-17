<script setup lang="ts">
import UserRole from '~~/shared/types/role'
import { useConnectedStudentStore } from '~/stores/connectedStudent'

import Dossier from '~/components/dossier/Dossier.vue'

definePageMeta({
  middleware: ['auth', 'role'],
  role: UserRole.Student
})

const idDossier = Number(useRoute().params.idDossier)
const session = useUserSession()
const studentStore = useConnectedStudentStore()

const departementId = studentStore.getSelectedPromotion?.formation.idDepartement

if (!departementId) {
  throw createError({
    statusCode: 404,
    statusMessage: 'Le département de la formation sélectionnée est introuvable.'
  })
}

const numEtu = session.user.value?.numId

if (!numEtu) {
  throw createError({
    statusCode: 401,
    statusMessage: 'Utilisateur non authentifié pour accéder au dossier.'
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
        :departement-id="departementId"
        :isread-only="studentStore.isreadOnlyYear"
      />
    </template>
  </UDashboardPanel>
</template>
