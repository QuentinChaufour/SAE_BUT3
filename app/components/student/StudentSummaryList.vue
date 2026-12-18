<script setup lang="ts">
import type { TableColumn } from '@nuxt/ui'
import DataTable from '~/components/common/DataTable.vue'
import StatusBadge from '~/components/dossier/StatusBadge.vue'
import type { Etudiant, Recherche_Stage_Status } from '~~/generated/prisma/client'
import textToColor from '~/utils/colors'
import { getSortableSelectHeader, getSortableMultiSelectHeader } from '~/utils/table'
import type { TableMeta, Row } from '@tanstack/vue-table'

type baseProp = {
  year: string
  departementId: number
  hasFavorites?: false
}

type favoriteProp = Omit<baseProp, 'hasFavorites'> & {
  hasFavorites?: true
  teacherId: string
}

type Props = baseProp | favoriteProp

const props = withDefaults(defineProps<Props>(), {
  hasFavorites: false
})

const colorMode = useColorMode()
defineExpose({
  refresh: () => refresh()
})

const { data: students, refresh } = await useFetch<StudentInfo[]>('/api/students/searches/summary', {
  method: 'GET',
  query: {
    year: props.year,
    departementId: props.departementId
  }
})

const { data: favorites } = props.hasFavorites
  ? await useFetch<Etudiant[]>(`/api/teachers/${props.teacherId}/followed`, {
      method: 'GET',
      query: {
        year: props.year
      }
    })
  : { data: undefined }

const pinnedStudents = ref<StudentInfo[]>(favorites?.value?.map(
  fav => students.value?.find(student => student.numEtu === fav.numEtu)
).filter((student): student is StudentInfo => student !== undefined) ?? [])

const pinnedStudentsIndexes = computed(() => {
  return pinnedStudents.value.map(student => students.value?.findIndex(s => s.numEtu === student.numEtu)).filter((index): index is number => index !== undefined && index >= 0)
})

const UBadge = resolveComponent('UBadge')
const UButton = resolveComponent('UButton')
const UTooltip = resolveComponent('UTooltip')
const favoriteColumn: TableColumn<StudentInfo>[] = props.hasFavorites
  ? [{
      id: 'pin',
      header: 'Favoris',
      cell: ({ row }) =>
        h(UTooltip, {
          text: row.getIsPinned() ? 'Retirer des favoris' : 'Ajouter aux favoris'
        },
        () => h(UButton, {
          'icon': row.getIsPinned() ? 'i-lucide-bookmark-check' : 'i-lucide-bookmark',
          'color': row.getIsPinned() ? 'primary' : 'neutral',
          'variant': row.getIsPinned() ? 'soft' : 'outline',
          'aria-label': row.getIsPinned() ? 'Unpin row' : 'Pin row to top',
          'onClick': () => {
            if (row.getIsPinned()) {
              row.pin(false)
            } else {
              row.pin('top')
            }
          }
        })
        ),
        enableSorting: false
    }]
  : []

const columns: TableColumn<StudentInfo>[] = [
  ...favoriteColumn,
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
    header: ({ column }) => getSortableSelectHeader(
      column, 
      'Promotion',
      students.value ?? [],
      'promotion',
      (new Set(students.value?.map(student => student.promotion).filter((v): v is string => v !== undefined))).values().toArray() ?? [],
      value => value
    ),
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
      ),
    enableSorting: false
  },
  {
    id: 'statusRecherche',
    accessorFn: row => row.statusRecherche,
    header: ({ column }) => getSortableSelectHeader(
      column, 
      'Status', 
      students.value ?? [], 
      'statusRecherche', 
      Object.keys(DetailStatus), 
      value => DetailStatus[value as keyof typeof DetailStatus]?.label),
    cell: ({ row }) => 
      h(
        StatusBadge,
        {
          status: row.original.statusRecherche as Recherche_Stage_Status | undefined
        }
      ),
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

const tableMeta: TableMeta<StudentInfo> = {
  class: {
    tr: (row: Row<StudentInfo>) =>
      row.getIsPinned()
        ? 'bg-primary/5 border-l-3 border-primary'
        : ''
  }
}

const searchFields = (student: StudentInfo) => [
  student.numEtu,
  student.nom,
  student.prenom,
  student.promotion,
  student.statusRecherche,
  student.nbCandidatures.toString()
]

async function addStudentToFavorite(student: StudentInfo) {
  if (!props.hasFavorites) return

  await $fetch(`/api/teachers/${props.teacherId}/followed/${student.numEtu}`, {
    method: 'POST',
    query: { year: props.year }
  })

  pinnedStudents.value.push(student)
}

async function deleteStudentFromFavorite(student: StudentInfo) {
  if (!props.hasFavorites) return

  await $fetch(`/api/teachers/${props.teacherId}/followed/${student.numEtu}`, {
    method: 'DELETE',
    query: { year: props.year }
  })

  pinnedStudents.value = pinnedStudents.value.filter(s => s.numEtu !== student.numEtu)
}
</script>

<template>
  <div v-if="students">
    <DataTable
      v-model:pinned="pinnedStudentsIndexes"
      :data="students"
      :columns="columns"
      :search-fields="searchFields"
      search-placeholder="Rechercher parmi les recherches..."
      :page-size="10"
      selectable
      sortable
      :meta="tableMeta"
      @selected="(student: StudentInfo) => navigateTo(`/students/${student.numEtu}`) "
      @pinned="addStudentToFavorite"
      @unpinned="deleteStudentFromFavorite"
    />
  </div>
  <div
    v-else
    class="flex justify-center items-center h-64"
  >
    <p> Aucun étudiant trouvé.</p>
  </div>
</template>
