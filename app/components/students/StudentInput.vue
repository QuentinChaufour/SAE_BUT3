<script lang="ts" setup>
import { refDebounced } from '@vueuse/core'

export interface StudentOption {
  numEtu: string
  nom: string
  prenom: string
  email: string | null
  existing: boolean
}

type StudentApi = Omit<StudentOption, 'existing'>

const numEtu = defineModel<string>({ default: '' })

const open = ref(false)

const emit = defineEmits<{
  select: [student: StudentOption | null]
}>()

const searchTerm = ref('')
const searchTermDebounced = refDebounced(searchTerm, 300)
const selected = ref<StudentOption>()

const { data: students, status, execute } = await useLazyFetch('/api/students', {
  key: 'students-search',
  query: { search: searchTermDebounced },
  transform: (data: StudentApi[]) => data.map(toItem),
  immediate: false,
  watch: false
})

watch(searchTermDebounced, (search) => {
  if (!search.trim()) {
    students.value = []
    return
  }

  execute()
})

const items = computed<StudentOption[]>(() => {
  if (!searchTerm.value) return selected.value ? [selected.value] : []
  return students.value ?? []
})

watch(selected, (item) => {
  numEtu.value = item?.numEtu ?? ''
  emit('select', item ? toOption(item) : null)
})

function toItem(student: StudentApi): StudentOption {
  return {
    numEtu: student.numEtu,
    nom: student.nom,
    prenom: student.prenom,
    email: student.email,
    existing: true
  }
}

function toOption({ numEtu, nom, prenom, email, existing }: StudentOption): StudentOption {
  return { numEtu, nom, prenom, email, existing }
}

function onCreate(search: string) {
  const value = search.trim()
  if (!value) return

  selected.value = {
    numEtu: value,
    nom: '',
    prenom: '',
    email: null,
    existing: false
  }

  searchTerm.value = ''
  open.value = false
}
</script>

<template>
  <UInputMenu
    v-model="selected"
    v-model:search-term="searchTerm"
    v-model:open="open"
    :items="items"
    label-key="numEtu"
    :loading="status === 'pending'"
    ignore-filter
    clear
    placeholder="Saisir le numéro étudiant"
    class="w-full"
    create-item="always"
    @create="onCreate"
  >
    <template #item-label="{ item }">
      {{ item.numEtu }}

      <span class="text-muted">
        {{ [item.prenom, item.nom].join(' ') }}
      </span>
    </template>

    <template #create-item-label="{ item }">
      Utiliser le numéro "{{ item }}" (nouveau étudiant)
    </template>

    <template #empty>
      {{ searchTerm.length ? `Aucun étudiant trouvé avec "${searchTerm}".` : 'Saisissez un numéro étudiant pour commencer.' }}
    </template>
  </UInputMenu>
</template>
