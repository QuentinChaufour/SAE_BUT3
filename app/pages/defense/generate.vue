<script setup lang="ts">
import { CalendarDate, parseDate } from '@internationalized/date'
import type { TableColumn, TabsItem } from '@nuxt/ui'
import DataTable from '~/components/common/DataTable.vue'
import UserRole from '~~/shared/types/role'

definePageMeta({
  middleware: ['auth', 'role'],
  role: UserRole.Secretary
})

type StudentRow = {
  numEtu: string
  nom: string
  prenom: string
  dateFinStage: string | null
  tuteurStage: string | null
}

const tabs: TabsItem[] = [
  {
    label: 'Sur une période',
    value: 'period',
    slot: 'period' as const
  },
  {
    label: 'Sur un jour',
    value: 'day',
    slot: 'day' as const
  }
]

const selectedTab = ref('period')
const startDate = ref('')
const selectedDay = ref('')
const today = () => {
  const date = new Date()
  return new CalendarDate(date.getFullYear(), date.getMonth() + 1, date.getDate())
}
const periodCalendarDate = shallowRef(today())
const dayCalendarDate = shallowRef(today())
const slotDuration = ref(60)
const presentationDuration = ref(20)
const selectedRooms = ref<string[]>([])
const { data: suggestedRooms, status: roomsStatus, error: roomsError } = await useLazyFetch<string[]>('/api/rooms')
const students = ref<StudentRow[]>([])
const canValidate = computed(() =>
  Number.isFinite(slotDuration.value) && slotDuration.value > 0
  && Number.isFinite(presentationDuration.value) && presentationDuration.value > 0
  && selectedRooms.value.length > 0
  && students.value.length > 0
)
const personnelStore = useConnectedPersonnelStore()
const isStudentPickerOpen = ref(false)
const classes = ref<string[]>([])
const selectedClasses = ref<string[]>([])
const candidateStudents = ref<StudentRow[]>([])
const selectedStudentNumbers = ref<string[]>([])
const studentSelectionFilter = ref<'all' | 'stageFinished' | null>(null)
const classesStatus = ref<'idle' | 'pending' | 'error'>('idle')
const candidateStudentsStatus = ref<'idle' | 'pending' | 'error'>('idle')
let candidateStudentsRequestId = 0
const studentColumns: TableColumn<StudentRow>[] = [
  { accessorKey: 'numEtu', header: 'N° étudiant' },
  { accessorKey: 'nom', header: 'Nom' },
  { accessorKey: 'prenom', header: 'Prénom' },
  {
    accessorKey: 'tuteurStage',
    header: 'Tuteur de stage',
    cell: ({ row }) => row.original.tuteurStage ?? 'Aucun tuteur attribué'
  },
  { id: 'action' }
]

function getCalendarDate(value: string): CalendarDate | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null
  }

  try {
    return parseDate(value)
  } catch (error) {
    if (error instanceof RangeError) {
      return null
    }

    throw error
  }
}

const availableCandidateStudents = computed(() => candidateStudents.value.filter(student =>
  !students.value.some(selectedStudent => selectedStudent.numEtu === student.numEtu)
))

const scheduledStartDate = computed(() => getCalendarDate(startDate.value)?.toString() ?? null)

const stageFinishedStudents = computed(() => {
  const cutoffDate = scheduledStartDate.value
  if (!cutoffDate) {
    return []
  }

  return availableCandidateStudents.value.filter(student =>
    student.dateFinStage !== null && student.dateFinStage < cutoffDate
  )
})

const studentsMatchingFilter = computed(() => {
  if (studentSelectionFilter.value === 'all') {
    return availableCandidateStudents.value
  }

  if (studentSelectionFilter.value === 'stageFinished') {
    return stageFinishedStudents.value
  }

  return []
})

watch([studentSelectionFilter, studentsMatchingFilter], ([filter, matchingStudents]) => {
  selectedStudentNumbers.value = filter
    ? matchingStudents.map(student => student.numEtu)
    : []
})

function toggleStudentSelectionFilter(filter: 'all' | 'stageFinished') {
  studentSelectionFilter.value = studentSelectionFilter.value === filter ? null : filter
}

async function openStudentPicker() {
  isStudentPickerOpen.value = true
  selectedStudentNumbers.value = studentSelectionFilter.value
    ? studentsMatchingFilter.value.map(student => student.numEtu)
    : []

  if (classes.value.length || classesStatus.value === 'pending') {
    return
  }

  classesStatus.value = 'pending'
  await personnelStore.fetchPromotions()

  const departmentId = personnelStore.getSelectedDepartment?.departement.id
  if (!departmentId) {
    classesStatus.value = 'error'
    return
  }

  try {
    classes.value = await $fetch<string[]>('/api/classes', {
      query: { departmentId }
    })
  } catch (error) {
    console.error(error)
    classesStatus.value = 'error'
  } finally {
    if (classesStatus.value === 'pending') {
      classesStatus.value = 'idle'
    }
  }
}

async function toggleClass(className: string) {
  const nextSelectedClasses = selectedClasses.value.includes(className)
    ? selectedClasses.value.filter(selectedClass => selectedClass !== className)
    : [...selectedClasses.value, className]
  selectedClasses.value = nextSelectedClasses
  selectedStudentNumbers.value = []
  const requestId = ++candidateStudentsRequestId

  if (nextSelectedClasses.length === 0) {
    candidateStudents.value = []
    candidateStudentsStatus.value = 'idle'
    return
  }

  const departmentId = personnelStore.getSelectedDepartment?.departement.id
  const year = personnelStore.getCurrentYear
  if (!departmentId || !year) {
    candidateStudentsStatus.value = 'error'
    return
  }

  candidateStudentsStatus.value = 'pending'
  try {
    const classStudents = await Promise.all(nextSelectedClasses.map(formation =>
      $fetch<StudentRow[]>('/api/classes/students', {
        query: { departmentId, formation, year }
      })
    ))
    if (requestId !== candidateStudentsRequestId) {
      return
    }

    candidateStudents.value = [...new Map(
      classStudents.flat().map(student => [student.numEtu, student])
    ).values()]
    candidateStudentsStatus.value = 'idle'
  } catch (error) {
    if (requestId !== candidateStudentsRequestId) {
      return
    }

    console.error(error)
    candidateStudentsStatus.value = 'error'
  }
}

function addSelectedStudents() {
  const selectedStudents = candidateStudents.value.filter(student =>
    selectedStudentNumbers.value.includes(student.numEtu)
  )

  for (const student of selectedStudents) {
    if (!students.value.some(existing => existing.numEtu === student.numEtu)) {
      students.value.push(student)
    }
  }

  selectedStudentNumbers.value = []
  isStudentPickerOpen.value = false
}

function removeStudent(numEtu: string) {
  students.value = students.value.filter(student => student.numEtu !== numEtu)
}

function clearSelectedStudents() {
  students.value = []
}

function updateCalendarDate(value: string, update: (date: CalendarDate) => void) {
  const date = getCalendarDate(value)
  if (date) {
    update(date)
  }
}

watch(startDate, value => updateCalendarDate(value, date => periodCalendarDate.value = date))
watch(selectedDay, value => updateCalendarDate(value, date => dayCalendarDate.value = date))

function addRoom(room: string) {
  if (!selectedRooms.value.includes(room)) {
    selectedRooms.value.push(room)
  }
}
</script>

<template>
  <UDashboardPanel class="overflow-auto">
    <UDashboardNavbar title="Création automatique des soutenances">
      <template #leading>
        <UDashboardSidebarCollapse />
      </template>
    </UDashboardNavbar>

    <div
      id="date-selection"
      class="grid grid-cols-1 gap-6 p-5 lg:grid-cols-[minmax(0,1fr)_20rem]"
    >
      <div class="min-w-0">
        <UTabs
          v-model="selectedTab"
          :items="tabs"
          :content="false"
        />

        <div class="flex gap-4">
          <div class="mx-40 mt-8 min-w-0 flex-1 rounded-lg border border-mist-500/25 p-3">
            <UFormField
              label="Début des soutenances"
              name="date-soutenance"
            >
              <UInput
                v-model="startDate"
                type="text"
                class="w-full"
              />
            </UFormField>
          </div>

          <div
            class="mx-40 mt-8 min-w-0 flex-1 rounded-lg border border-mist-500/25 p-3"
            :class="{ 'bg-gray-100 opacity-50': selectedTab === 'day' }"
          >
            <UFormField
              label="Fin des soutenances"
              name="fin-periode-soutenance"
            >
              <UInput
                v-model="selectedDay"
                type="text"
                class="w-full"
                :ui="{ base: selectedTab === 'day' ? 'bg-gray-100' : undefined }"
                :disabled="selectedTab === 'day'"
              />
            </UFormField>
          </div>
        </div>

        <div class="flex gap-4">
          <div class="mx-30 min-w-0 flex-1">
            <UCalendar
              v-model="periodCalendarDate"
              class="mt-4 rounded-lg border border-mist-500/25 p-3"
              locale="fr-FR"
              @update:model-value="startDate = $event?.toString() ?? ''"
            />
          </div>

          <div class="mx-30 min-w-0 flex-1">
            <UCalendar
              v-model="dayCalendarDate"
              :class="[
                'mt-4 rounded-lg border border-mist-500/25 p-3',
                { 'bg-gray-100': selectedTab === 'day' }
              ]"
              locale="fr-FR"
              :disabled="selectedTab === 'day'"
              @update:model-value="selectedDay = $event?.toString() ?? ''"
            />
          </div>
        </div>
      </div>

      <div class="flex flex-col">
        <UButton
          color="primary"
          size="lg"
          icon="i-lucide-check"
          class="w-full"
          :disabled="!canValidate"
        >
          Valider
        </UButton>
        <div class="flex flex-1 flex-col justify-center space-y-4">
          <UFormField
          label="Durée du créneau"
          name="duree-creneau"
          >
          <UInput
          v-model="slotDuration"
          type="number"
          class="w-full"
          />
        </UFormField>
        
        <UFormField
        label="Durée d'une soutenance"
        name="duree-soutenance"
        >
        <UInput
        v-model="presentationDuration"
        type="number"
        class="w-full"
        />
      </UFormField>
    </div>
  </div>
    </div>
    <div
      id="room-selection"
      class="space-y-3 px-5 pb-5"
    >
      <h3 class="text-lg font-semibold">
        Salles de soutenance
      </h3>
      <UInputTags
        v-model="selectedRooms"
        class="w-full"
        placeholder="Ajouter une salle"
      />
      <p
        v-if="roomsStatus === 'pending'"
        class="text-sm text-muted"
      >
        Chargement des salles…
      </p>
      <p
        v-else-if="roomsError"
        role="alert"
        class="text-sm text-error"
      >
        Impossible de charger les salles.
      </p>
      <div
        v-else
        class="flex flex-wrap gap-2"
        aria-label="Salles suggérées"
      >
        <UButton
          v-for="room in suggestedRooms ?? []"
          :key="room"
          color="neutral"
          variant="outline"
          size="sm"
          :disabled="selectedRooms.includes(room)"
          @click="addRoom(room)"
        >
          {{ room }}
        </UButton>
      </div>
    </div>

    <div
      id="students-selection"
      class="space-y-4 px-5 pb-5"
    >
      <div class="flex items-center justify-between">
        <h3 class="text-lg font-semibold">
          Etudiants
        </h3>
        <div class="flex gap-2">
          <UModal
            v-model:open="isStudentPickerOpen"
            title="Ajouter des étudiants"
            :ui="{ content: 'sm:max-w-5xl' }"
          >
            <UButton
              icon="i-lucide-plus"
              color="success"
              @click="openStudentPicker"
            >
              Ajouter
            </UButton>

            <template #body>
              <div class="grid min-h-96 grid-cols-1 gap-4 sm:grid-cols-[12rem_minmax(0,1fr)]">
                <aside class="space-y-3 rounded-lg border border-mist-500/25 p-4">
                  <h4 class="font-semibold">
                    Filtres
                  </h4>
                  <label class="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      class="size-4 accent-primary"
                      :checked="studentSelectionFilter === 'all'"
                      @change="toggleStudentSelectionFilter('all')"
                    >
                    Tous
                  </label>
                  <label class="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      class="size-4 accent-primary"
                      :checked="studentSelectionFilter === 'stageFinished'"
                      @change="toggleStudentSelectionFilter('stageFinished')"
                    >
                    Stage fini
                  </label>
                </aside>

                <section class="min-w-0 space-y-4">
                  <div>
                    <h4 class="mb-2 font-semibold">
                      Classes
                    </h4>
                    <div
                      v-if="classesStatus === 'pending'"
                      class="text-sm text-muted"
                    >
                      Chargement des classes…
                    </div>
                    <p
                      v-else-if="classesStatus === 'error'"
                      role="alert"
                      class="text-sm text-error"
                    >
                      Impossible de charger les classes.
                    </p>
                    <p
                      v-else-if="classes.length === 0"
                      class="text-sm text-muted"
                    >
                      Aucune classe disponible.
                    </p>
                    <div
                      v-else
                      class="flex gap-2 overflow-x-auto pb-2"
                      aria-label="Classes"
                    >
                      <UButton
                        v-for="className in classes"
                        :key="className"
                        :color="selectedClasses.includes(className) ? 'primary' : 'neutral'"
                        :variant="selectedClasses.includes(className) ? 'solid' : 'outline'"
                        size="sm"
                        @click="toggleClass(className)"
                      >
                        {{ className }}
                      </UButton>
                    </div>
                  </div>

                  <div class="max-h-80 overflow-y-auto rounded-lg border border-mist-500/25">
                    <p
                      v-if="candidateStudentsStatus === 'pending'"
                      class="p-4 text-sm text-muted"
                    >
                      Chargement des étudiants…
                    </p>
                    <p
                      v-else-if="candidateStudentsStatus === 'error'"
                      role="alert"
                      class="p-4 text-sm text-error"
                    >
                      Impossible de charger les étudiants de ces classes.
                    </p>
                    <p
                      v-else-if="selectedClasses.length === 0"
                      class="p-4 text-sm text-muted"
                    >
                      Sélectionnez au moins une classe.
                    </p>
                    <p
                      v-else-if="!availableCandidateStudents.length"
                      class="p-4 text-sm text-muted"
                    >
                      Aucun étudiant ne correspond aux filtres.
                    </p>
                    <label
                      v-for="student in availableCandidateStudents"
                      :key="student.numEtu"
                      class="flex cursor-pointer items-center gap-3 border-b border-mist-500/15 p-3 last:border-b-0 hover:bg-mist-500/5"
                    >
                      <input
                        v-model="selectedStudentNumbers"
                        type="checkbox"
                        :value="student.numEtu"
                        class="size-4 accent-primary"
                      >
                      <span class="min-w-0 flex-1">
                        {{ student.prenom }} {{ student.nom }}
                      </span>
                      <span class="text-sm text-muted">
                        {{ student.numEtu }}
                      </span>
                    </label>
                  </div>
                </section>
              </div>
            </template>

            <template #footer>
              <div class="flex w-full justify-end gap-2">
                <UButton
                  color="neutral"
                  variant="outline"
                  @click="isStudentPickerOpen = false"
                >
                  Annuler
                </UButton>
                <UButton
                  color="primary"
                  :disabled="selectedStudentNumbers.length === 0"
                  @click="addSelectedStudents"
                >
                  Ajouter la sélection
                </UButton>
              </div>
            </template>
          </UModal>
          <UButton
            icon="i-lucide-trash-2"
            color="error"
            variant="outline"
            :disabled="students.length === 0"
            @click="clearSelectedStudents"
          >
            Supprimer
          </UButton>
        </div>
      </div>
      <DataTable
        :data="students"
        :columns="studentColumns"
        empty-text="Aucun étudiant ajouté."
      >
        <template #action-cell="{ row }">
          <UButton
            icon="i-lucide-trash-2"
            color="error"
            variant="ghost"
            :aria-label="`Supprimer ${row.original.prenom} ${row.original.nom}`"
            @click="removeStudent(row.original.numEtu)"
          />
        </template>
      </DataTable>
    </div>
  </UDashboardPanel>
</template>
