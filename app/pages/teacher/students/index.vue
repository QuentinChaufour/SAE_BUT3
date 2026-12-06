<script setup lang="ts">
import type { TableColumn } from '@nuxt/ui'
import type { Etudiant } from '~~/generated/prisma/client'
import UserRole from '~~/shared/types/role'
import type { RechercheStageWithEntreprise } from '~~/shared/types/recherchesStage'
import DataTable from '~/components/common/DataTable.vue'
import StudentSearchTable from '~/components/student/search/StudentSearchTable.vue'

definePageMeta({
  middleware: ['auth', 'role'],
  role: UserRole.Teacher
})

type StudentWithInscription = Etudiant & { Inscription: { idInscription: number }[] }
type SelectedStudentRow = Pick<Etudiant, 'numEtu' | 'nom' | 'prenom' | 'email'>

const { data: students } = await useFetch<APIResponse<StudentWithInscription[]>>('/api/students')

if (!students.value || students.value.statusCode !== 200) {
  throw createError({
    statusCode: 500,
    statusMessage: 'Impossible de récupérer les étudiants'
  })
}

const selectedStudent = ref<StudentWithInscription | null>(null)

const columns: TableColumn<Etudiant>[] = [
  {
    accessorKey: 'numEtu',
    header: 'Numéro Étudiant',
    cell: ({ row }) => h(
      'div',
      { class: 'whitespace-normal break-words max-w-xs' },
      row.getValue('numEtu')
    )
  },
  {
    accessorKey: 'nom',
    header: 'Nom',
    cell: ({ row }) => h(
      'div',
      { class: 'whitespace-normal break-words max-w-xs' },
      row.getValue('nom')
    )
  },
  {
    accessorKey: 'prenom',
    header: 'Prénom',
    cell: ({ row }) => h(
      'div',
      { class: 'whitespace-normal break-words max-w-xs' },
      row.getValue('prenom')
    )
  }
]

const searchFields = (student: Etudiant) => [
  student.numEtu,
  student.nom,
  student.prenom
]

function onSelectStudent(row: SelectedStudentRow) {
  if (!students.value) return
  const student = students.value?.data?.find(student => student.numEtu === row.numEtu)
  if (student) selectedStudent.value = student
  console.log('selectedStudent', selectedStudent.value)
}

function searchSelected(row: RechercheStageWithEntreprise) {
  navigateTo(`/teacher/students/${selectedStudent.value?.numEtu}/search/${row.idRecherche}`)
}
</script>

<template>
  <div>
    <div v-if="!selectedStudent">
      <DataTable
        :data="students?.data"
        :columns="columns"
        :search-fields="searchFields"
        search-placeholder="Rechercher parmi les recherches..."
        :page-size="10"
        selectable
        @selected="onSelectStudent"
      />
    </div>
    <div
      v-else
    >
      <UButton
        label="Retour"
        @click="selectedStudent = null"
      />
      <!-- TODO Fix Inscriptions -->
      <StudentSearchTable
        :num-etu="selectedStudent.numEtu"
        :id-inscription="selectedStudent.Inscription.at(0)?.idInscription!"
        read-only
        @selected="searchSelected"
      />
    </div>
  </div>
</template>
