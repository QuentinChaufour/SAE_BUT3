<script setup lang="ts">
import type { AccordionItem } from '#ui/types'
import { UFileUpload } from '#components'
import { readSheet } from 'read-excel-file/browser'

const emit = defineEmits<{
  created: []
}>()

const filteredColumns = [
  'CDETU',
  'Individu - Nom',
  'Individu - Prénom',
  'Individu - Email personnel',
  'IAE - Etape (lib.)'
] as const

type ColumnName = typeof filteredColumns[number]

interface StudentData {
  numEtu: string
  nom: string
  prenom: string
  email: string
}

interface StudentAccordionItem extends AccordionItem {
  formation: string
  students: StudentData[]
}

const renamedColumns: Record<ColumnName, keyof StudentData | 'formation'> = {
  'CDETU': 'numEtu',
  'Individu - Nom': 'nom',
  'Individu - Prénom': 'prenom',
  'Individu - Email personnel': 'email',
  'IAE - Etape (lib.)': 'formation'
}

const isOpen = defineModel<boolean>('open', { default: false })
const toast = useToast()

const file = ref<File | null>(null)
const confirmImport = ref(false)
const importedStudents = ref<Record<string, StudentData[]>>({})
const selectedFormations = ref<string[]>([])

const store = useConnectedPersonnelStore()

watch(file, async (newFile) => {
  if (!newFile) return

  const blob = await newFile.arrayBuffer()
  const readFile = await readSheet(blob)

  if (!readFile || readFile.length === 0) {
    toast.add({
      title: 'Erreur',
      description: 'Le fichier est vide ou invalide.',
      color: 'error'
    })
    file.value = null
    return
  }

  const headerRow = readFile.shift()?.map(cell => String(cell).trim())
  if (!headerRow || !filteredColumns.every(col => headerRow.includes(col))) {
    toast.add({
      title: 'Erreur',
      description: 'Le fichier ne contient pas toutes les colonnes requises.',
      color: 'error'
    })
    file.value = null
    return
  }

  const columnIndexes = filteredColumns.map(col => headerRow.indexOf(col))

  const grouped = readFile.reduce<Record<string, StudentData[]>>((acc, row) => {
    const student = {} as StudentData & { formation?: string }

    columnIndexes.forEach((colIndex, i) => {
      const colName = filteredColumns[i]!
      const key = renamedColumns[colName]
      const rawValue = String(row[colIndex] ?? '').trim()

      student[key] = colName === 'CDETU' ? `o${rawValue}` : rawValue
    })

    const formation = student.formation as string
    delete student.formation

    if (!acc[formation]) acc[formation] = []
    acc[formation].push(student)

    return acc
  }, {})

  importedStudents.value = grouped
  selectedFormations.value = Object.keys(grouped)
  confirmImport.value = true
  file.value = null
})

const accordionItems = computed<StudentAccordionItem[]>(() =>
  Object.entries(importedStudents.value).map(([formation, students]) => ({
    label: formation,
    formation,
    students
  }))
)

const totalSelectedStudents = computed(() =>
  selectedFormations.value.reduce(
    (sum, formation) => sum + (importedStudents.value[formation]!.length),
    0
  )
)

/**
 * Activer ou désactiver la sélection d'une formation.
 * @param formation La formation à activer ou désactiver.
 * @param checked Si la formation est cochée (true), décochée (false) ou indéterminée ('indeterminate').
 */
function toggleFormation(formation: string, checked: boolean | 'indeterminate') {
  if (checked === true) {
    if (!selectedFormations.value.includes(formation)) {
      selectedFormations.value.push(formation)
    }
  } else {
    selectedFormations.value = selectedFormations.value.filter(f => f !== formation)
  }
}

const allSelected = computed(() => selectedFormations.value.length === accordionItems.value.length)

/**
 * Activer ou désactiver la sélection de toutes les formations.
 */
function toggleAll() {
  selectedFormations.value = allSelected.value
    ? []
    : Object.keys(importedStudents.value)
}

/**
 * Soumettre l'importation des étudiants sélectionnés à l'API.
 */
async function submitImport() {
  const studentsToImport = selectedFormations.value.reduce<Record<string, StudentData[]>>((acc, formation) => {
    acc[formation] = importedStudents.value[formation]!
    return acc
  }, {})

  try {
    await $fetch('/api/students/import', {
      method: 'POST',
      body: {
        idDepartment: store.getSelectedDepartment!.departement.id,
        students: studentsToImport
      }
    })

    toast.add({
      title: 'Succès',
      description: 'Les étudiants ont été importés avec succès.',
      color: 'success'
    })
  } catch (error) {
    console.error('Error during import:', error)
    toast.add({
      title: 'Erreur',
      description: 'Une erreur est survenue lors de l\'importation.',
      color: 'error'
    })
    return
  }

  emit('created')

  isOpen.value = false
  file.value = null
  confirmImport.value = false
}
</script>

<template>
  <UModal
    v-model:open="isOpen"
    title="Importation d'étudiants"
    :close="!file"
    :dismissible="!file"
  >
    <template #body>
      <div v-if="!confirmImport">
        <UFileUpload
          v-if="!file"
          v-model="file"
          label="Déposer un fichier Apogée au format .xlsx"
          class="w-full min-h-48"
          accept="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          layout="list"
        />

        <div
          v-else
          class="flex flex-col items-center justify-center gap-4"
        >
          <p>Importation en cours, veuillez patienter...</p>
          <UProgress />
        </div>
      </div>

      <div v-else>
        <div class="flex items-center justify-between text-sm">
          <span>Sélectionnez les promotions à importer :</span>
          <UButton
            variant="link"
            size="xs"
            :label="allSelected ? 'Tout désélectionner' : 'Tout sélectionner'"
            @click="toggleAll"
          />
        </div>

        <UAccordion :items="accordionItems">
          <template #leading="{ item }">
            <div @click.stop>
              <UCheckbox
                :model-value="selectedFormations.includes(item.formation)"
                @update:model-value="toggleFormation(item.formation, $event)"
              />
            </div>
          </template>

          <template #default="{ item }">
            <div
              class="flex items-center justify-between gap-2 transition-opacity"
              :class="{ 'opacity-50': !selectedFormations.includes(item.formation) }"
            >
              <span>{{ item.formation }}</span>
              <UBadge
                :label="`${item.students.length} étudiant${item.students.length > 1 ? 's' : ''}`"
                variant="subtle"
                color="neutral"
                size="sm"
              />
              <UBadge
                v-if="item.formation.endsWith('APP')"
                label="Apprenti"
                variant="subtle"
                color="primary"
                size="sm"
              />
            </div>
          </template>

          <template #content="{ item }">
            <ul class="list-disc pl-5 pb-3.5 text-sm">
              <li
                v-for="student in item.students"
                :key="student.numEtu"
              >
                {{ student.nom }} {{ student.prenom }}
              </li>
            </ul>
          </template>
        </UAccordion>
      </div>
    </template>

    <template
      v-if="confirmImport"
      #footer
    >
      <div class="flex items-center justify-between w-full">
        <span class="text-sm text-muted">
          {{ selectedFormations.length }} promotion{{ selectedFormations.length > 1 ? 's' : '' }} - {{ totalSelectedStudents }} étudiant{{ totalSelectedStudents > 1 ? 's' : '' }} sélectionné{{ totalSelectedStudents > 1 ? 's' : '' }}
        </span>
        <div class="flex gap-2">
          <UButton
            label="Annuler"
            color="neutral"
            variant="ghost"
            @click="() => { isOpen = false; file = null; confirmImport = false }"
          />
          <UButton
            label="Importer"
            :disabled="selectedFormations.length === 0"
            @click="submitImport"
          />
        </div>
      </div>
    </template>
  </UModal>
</template>
