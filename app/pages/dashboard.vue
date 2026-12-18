<script setup lang="ts">
import ClassCard from '~/components/soutenance/ClassCard.vue'
import SoutenanceCard from '~/components/soutenance/SoutenanceCard.vue'
import TableSoutenances from '~/components/soutenance/TableSoutenances.vue'
import UserRole from '~~/shared/types/role'

definePageMeta({
  middleware: ['auth', 'role'],
  role: UserRole.Secretary
})

type ApiClassData = {
  name: string | null
  etudiants: number
  stages: number
  alternance: boolean
}

type ApiSoutenanceData = {
  name: string | null
  alternance: boolean
  stages: number
  soutenances: number
}

const store = useConnectedPersonnelStore()
const idDepartement = store.getSelectedDepartment!.departement.id
const currentYear = store.getCurrentYear!

const classesFetch = useLazyFetch<ApiClassData[]>('/api/classes/summary/stages', {
  query: { idDepartement, currentYear }
})
const soutenancesFetch = useLazyFetch<ApiSoutenanceData[]>('/api/classes/summary/soutenances', {
  query: { idDepartement, currentYear }
})

const [
  { data: apiClasses, pending: classesPending },
  { data: apiSoutenances, pending: soutenancesPending }
] = await Promise.all([classesFetch, soutenancesFetch])

const pending = computed(() => classesPending.value || soutenancesPending.value)

const classes = computed(() => apiClasses.value?.map(classData => ({
  ...classData,
  name: classData.name ?? 'Formation sans nom'
})))
const soutenances = computed(() => apiSoutenances.value?.map(soutenanceData => ({
  ...soutenanceData,
  name: soutenanceData.name ?? 'Formation sans nom'
})))
</script>

<template>
  <UDashboardPanel :ui="{ body: 'm-0 sm:p-0 sm:pt-2 sm:pb-5 overflow-y-auto gap-2' }">
    <template #header>
      <UDashboardNavbar :title="'Tableau de bord'">
        <template #leading>
          <UDashboardSidebarCollapse />
        </template>
      </UDashboardNavbar>
    </template>

    <template #body>
      <div
        v-if="pending"
        role="status"
        aria-live="polite"
      >
        <p>Chargement du tableau de bord...</p>
      </div>

      <template v-else>
        <UCard
          variant="outline"
          class="m-0 sm:m-3 md:m-4 shadow-md min-h-38 h-auto shrink-0"
          :ui="{ body: 'sm:pt-2 md:p-4 md:pb-1 sm:p-2' }"
        >
          <p>Étudiants</p>
          <div class="md:flex">
            <ClassCard
              v-for="item in classes"
              :key="item.name"
              :class-name="item.name"
              :alternance="item.alternance"
              :nb-etudiants="item.etudiants"
              :nb-stages="item.stages"
              class="mt-2"
            />
          </div>
        </UCard>

        <UCard
          variant="outline"
          class="m-0 sm:m-3 md:m-4 shadow-md min-h-38 h-auto shrink-0"
          :ui="{ body: 'sm:pt-2 md:p-4 md:pb-1 sm:p-2' }"
        >
          <p>Soutenances</p>
          <div class="md:flex">
            <SoutenanceCard
              v-for="item in soutenances"
              :key="item.name"
              :class-name="item.name"
              :alternance="item.alternance"
              :stages="item.stages"
              :soutenances="item.soutenances"
            />
          </div>
        </UCard>

        <UCard
          variant="outline"
          class="m-0 sm:m-3 md:m-4 shadow-md overflow-visible"
          :ui="{ body: 'sm:pt-1 sm:pb-1' }"
        >
          <TableSoutenances
            :departement-id="idDepartement"
            :current-year="currentYear"
          />
        </UCard>
      </template>
    </template>
  </UDashboardPanel>
</template>
