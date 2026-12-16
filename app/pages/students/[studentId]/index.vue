<script setup lang="ts">
import type { EtudiantStage } from '~~/shared/types/index'

// ---------- Tabs change ----------//

import type { TabsItem } from '@nuxt/ui'
import UserRole from '~~/shared/types/role'
import StudentSearchTable from '~/components/student/search/StudentSearchTable.vue'
import type { Etudiant } from '~~/generated/prisma/client'

definePageMeta({
  middleware: ['auth', 'role'],
  role: [UserRole.Secretary, UserRole.Teacher]
})

type StudentWithInscription = Etudiant & {
  idInscription: number
}

const route = useRoute()

// ---------- Const ----------//

const numEtu = Array.isArray(route.params.studentId)
  ? route.params.studentId[0] ?? ''
  : route.params.studentId ?? ''
const title = ref<string>('')
const desc = ref<string>('')
const duree = ref<string>('')
const mStage = ref<string>('')

// ---------- Data & fetch ----------//  stage en fonction d'un etu et d'une année

const leStage = ref<{ leStage: EtudiantStage[] }>({ leStage: [] })
const stage = ref<EtudiantStage[]>([])

const store = useConnectedPersonnelStore()

async function load() {
  try {
    const data = await $fetch<{ leStage: EtudiantStage[] }>(`/api/students/${numEtu}/stage`, {
      query: {
        idDepartement: store.getSelectedDepartment!.departement.id,
        currentYear: store.getCurrentYear!
      }
    })

    leStage.value = data
    stage.value = leStage.value.leStage
    title.value = stage.value[0]?.titre ?? title.value
    desc.value = stage.value[0]?.description ?? desc.value
    // duree.value = duree.value;
    mStage.value = `${stage.value[0]?.TuteurEntreprise?.nom?.[0] ?? mStage.value}. ${stage.value[0]?.TuteurEntreprise.prenom ?? mStage.value}`
  } catch (err) {
    console.error(err)
  }
}

const items = ref<TabsItem[]>([
  {
    label: 'Recherche de stage',
    content: 'Empty',
    slot: 'stage' as const
  },
  {
    label: 'Soutenance',
    content: 'Empty',
    slot: 'soutenance' as const
  }
])

await load()

const studentResponse = await useFetch<StudentWithInscription>(`/api/students/${numEtu}`, {
  query: {
    year: store.getCurrentYear!,
    departementId: store.getSelectedDepartment!.departement.id
  }
})

const student = studentResponse.data.value

if(!student) {
  throw createError({
    statusCode: 404,
    statusMessage: 'Student not found'
  })
}

</script>

<template>
  <UDashboardPanel
    class="h-svh"
    :ui="{ body: 'min-h-0 overflow-hidden' }"
  >
    <UDashboardNavbar :title="'Etudiants'">
      <template #leading>
        <UDashboardSidebarCollapse />
      </template>
    </UDashboardNavbar>

    <div class="rounded-md border border-mist-500/25 m-5 p-3 flex flex-wrap">
      <div>
        <UAvatar
          src="https://github.com/k3rr13n.png"
          size="3xl"
        />
      </div>
      <p class="ml-5 pt-3 font-semibold">
        {{ stage[0]?.Etudiant.prenom ?? '' }} {{ (stage[0]?.Etudiant.nom ?? '').toUpperCase() }}
      </p>

      <div class="basis-full mt-5">
        <UButton color="neutral">
          BUT3 Informatique
        </UButton>
      </div>
    </div>

    <UTabs
      :items="items"
      class="min-h-0 flex-1 p-5"
      :ui="{ content: 'min-h-0 flex-1 overflow-y-auto' }"
    >
      <template #stage>
        <div class="min-h-0">
          <StudentSearchTable
            :num-etu="student.numEtu"
            :id-inscription="student.idInscription"
            read-only
            @selected="(row: RechercheStageWithEntreprise) => navigateTo(`/students/${numEtu}/search/${row.idRecherche}`)"
          />
        </div>
      </template>

      <template #soutenance>
        <UFormField
          class="mb-3"
          label="Titre"
          name="current"
          required
        >
          <UInput
            v-model="title"
            placeholder="Titre du stage"
            type="text"
            class="w-full"
            required
          />
        </UFormField>

        <UFormField
          class="mb-3"
          label="Description"
          name="new"
          required
        >
          <UInput
            v-model="desc"
            placeholder="Description du stage"
            type="text"
            class="w-full"
            required
          />
        </UFormField>

        <div class="flex w-full gap-3">
          <UFormField
            class="mb-3 w-full"
            label="Durée"
            name="new"
          >
            <UInput
              v-model="duree"
              placeholder="X semaines"
              type="text"
              class="w-full"
            />
          </UFormField>
          <UFormField
            class="mb-3 w-full"
            label="Maitre de stage"
            name="new"
          >
            <UInput
              v-model="mStage"
              placeholder="M. NOM"
              type="text"
              class="w-full"
            />
          </UFormField>
        </div>

        <USeparator class="mb-6 mt-3" />

        <!-- Ici mettre la bordure orange en fonction de celui concerné. Si il y a un tuteur, mettre le 1er en orange et le 2eme en gris, sinon, rien sur le 1er et le 2eme en orange -->
        <div
          v-if="stage[0]?.numEnseignant"
          class="flex p-5 m-3 border border-solid rounded-lg border-green-500 bg-green-200/45 items-center justify-between"
        >
          <div>
            <p><b>Tuteur universitaire</b></p>
            <p class="text-mist-500/75">
              Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor
            </p>
          </div>
          <div>
            <p>{{ stage[0]?.Enseignant?.prenom?.[0] }}. {{ stage[0]?.Enseignant?.nom }}</p>
          </div>
        </div>

        <div
          v-else
          class="flex p-5 m-3 border border-solid rounded-lg border-orange-500 bg-orange-200/45 items-center justify-between"
        >
          <div>
            <p><b>Tuteur universitaire non défini</b></p>
            <p class="text-mist-500/75">
              Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor
            </p>
          </div>
          <div>
            <UButton color="info">
              Me proposer
            </UButton> <!-- Ajouter le systeme de notif pour le secreteria apres -->
          </div>
        </div>
      </template>
    </UTabs>
  </UDashboardPanel>
</template>
