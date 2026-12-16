<script setup lang="ts">
import type { TableColumn } from '@nuxt/ui'
import DataTable from '~/components/common/DataTable.vue'
import StatusBadge from '~/components/dossier/StatusBadge.vue'
import type { Recherche_Stage_Status } from '~~/generated/prisma/client'
import textToColor from '~/utils/colors'

type baseProp = {
  year: string | undefined,
  departementId: number | undefined,
  hasFavorites?: false
}

type favoriteProp = {
  hasFavorites?: true,
  teacherId: number
}


type Props = baseProp | favoriteProp & baseProp

const props = withDefaults(defineProps<Props>(), {
  hasFavorites: false
})

const colorMode = useColorMode()

const { data: students } = await useFetch<StudentInfo[]>('/api/students/searches/summary', {
  method: 'GET',
  query: {
    year: props.year,
    departementId: props.departementId
  }
})

const UBadge = resolveComponent('UBadge')
const columns: TableColumn<StudentInfo>[] = [
  {
    id: 'numEtu',
    header: 'Numéro étudiant',
    accessorFn: row => row.numEtu, 
    cell: ({ row }) =>
      h(
        'div',
        { class: 'whitespace-normal break-words max-w-xs' },
        row.getValue('numEtu')
      )
  },
  {
    id: 'nom',
    header: 'Nom',
    accessorFn: row => row.nom,
    cell: ({ row }) =>
      h(
        'div',
        { class: 'whitespace-normal break-words max-w-xs' },
        row.getValue('nom')
      )
  },
  {
    id: 'prenom',
    header: 'Prénom',
    accessorFn: row => row.prenom,
    cell: ({ row }) =>
      h(
        'div',
        { class: 'whitespace-normal break-words max-w-xs' },
        row.getValue('prenom')
      )
  },
  {
    id: 'promotion',
    header: 'Promotion',
    accessorFn: row => row.promotion,
    cell: ({ row }) =>
      h(
        UBadge,
        {
          color: 'neutral',
          variant: 'subtle',
          class: 'whitespace-normal',
          style: { backgroundColor: textToColor(row.getValue('promotion'), colorMode.value) }
        },
        () => row.getValue('promotion')
      )
  },
  {
    id: 'statusRecherche',
    header: ({ column }) => getSortableSelectHeader(
      column, 
      'Status', 
      students.value ?? [],
      'statusRecherche',
      Object.keys(DetailStatus),
      value => DetailStatus[value as keyof typeof DetailStatus]?.label
    ),
    cell: ({ row }) => h(
      StatusBadge, 
      { 
        status: row.original.statusRecherche as Recherche_Stage_Status | undefined,
      }),
    enableSorting: false
  },
  {
    id: 'nbCandidatures',
    header: 'Nombre de candidatures',
    accessorFn: row => row.nbCandidatures.toString(),
    cell: ({ row }) =>
      h(
        'div',
        { class: 'whitespace-normal break-words max-w-xs' },
        row.getValue('nbCandidatures')
      )
  }
]

const searchFields = (student: StudentInfo) => [
  student.numEtu,
  student.nom,
  student.prenom,
  student.promotion,
  student.statusRecherche,
  student.nbCandidatures.toString()
]

</script>

<template>
  <div v-if="students">
    <DataTable
      :data="students"
      :columns="columns"
      :search-fields="searchFields"
      search-placeholder="Rechercher parmi les recherches..."
      :page-size="10"
      selectable
      @selected="(student: StudentInfo) => navigateTo(`/students/${student.numEtu}`) "
    />
  </div>
  <div v-else class="flex justify-center items-center h-64">
    <p> Aucun étudiant trouvé.</p>
  </div>
</template>