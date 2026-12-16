<script setup lang="ts">
import EtuList from '~/components/soutenance/EtuList.vue'
import type { Stage } from '../../../../shared/types/index'
import UserRole from '~~/shared/types/role'

definePageMeta({
  middleware: ['auth', 'role'],
  role: [UserRole.Secretary, UserRole.Teacher]
})

// ---------- Const de pagination ----------//

const page = ref(1)
const itemsPerPage = ref(20)
const total = ref(0)

// ---------- Data & fetch ----------//

const lesStages = ref<{ listStage: Stage[] }>({ listStage: [] })
const stages = ref<Stage[]>([])

const personnelStore = useConnectedPersonnelStore()

async function load(pageVal: number) {
  try {
    const data = await $fetch<{ listStage: Stage[], total: number }>(`/api/students/stages`, {
      query: {
        page: pageVal,
        year: personnelStore.getCurrentYear,
        idDepartement: personnelStore.getSelectedDepartment?.departement.id
      }
    })

    lesStages.value = data
    stages.value = lesStages.value.listStage

    total.value = data.total
  } catch (err) {
    console.error(err)
  }
}

async function update() {
  const pageUpdate = page.value
  await load(pageUpdate)
}

await load(page.value)
</script>

<template>
  <UDashboardPanel>
    <UDashboardNavbar :title="'Etudiants'">
      <template #leading>
        <UDashboardSidebarCollapse />
      </template>
    </UDashboardNavbar>

    <!-- Ajouter les filtres /!\ -->
    <div class="rounded-md border border-mist-500/25 m-5 p-3">
      <div class="grid grid-rows-1 grid-cols-6 p-2 font-bold">
        <p>Etudiant</p>
        <p>Année d'étude</p>
        <p>Entreprise</p>
        <p>Tuteur de stage</p>
        <p>Plus d'info</p>
      </div>

      <USeparator class="mb-3 mt-3" />
      <div
        v-for="item in stages"
        :key="item.idStage"
        class="pt-5 p-3"
      >
        <EtuList
          :num-etu="item.Inscription.Etudiant.numEtu"
          :annee="item.Inscription.annee"
          :tuteur="{
            nom: item?.Enseignant?.nom ?? '',
            prenom: item?.Enseignant?.prenom?.[0] ?? ''
          }"
          :etu="{
            nom: item?.Inscription?.Etudiant?.nom ?? '',
            prenom: item?.Inscription?.Etudiant?.prenom?.[0] ?? ''
          }"
          :entreprise="item?.TuteurEntreprise.Entreprise.nom ?? ''"
          :item="item"
        />
      </div>

      <USeparator class="mb-3 mt-3" />
      <UPagination
        v-model:page="page"
        :items-per-page="itemsPerPage"
        :total="total"
        show-edges
        :sibling-count="1"
        @click="update"
      />
    </div>
  </UDashboardPanel>
</template>
