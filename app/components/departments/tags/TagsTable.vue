<script setup lang="ts">
import type { DropdownMenuItem, TableColumn } from '@nuxt/ui'
import ConfirmModal from '~/components/common/ConfirmModal.vue'
import type { DepartementTag } from '~~/generated/prisma/client'
import TagModal from './TagModal.vue'
import DataTable from '~/components/common/DataTable.vue'

type TagType = Pick<DepartementTag, 'idTag' | 'nomTag'>

const emit = defineEmits<{
  'edit-name': [tag: TagType]
}>()

const props = defineProps<{
  departmentId: number
}>()

const { data: tags, refresh } = useFetch<APIResponse<TagType[]>>(`/api/departments/${props.departmentId}/tags`)

defineExpose({ refresh })

const isDeleteModalOpen = ref(false)

const tagToDelete = ref<TagType | null>(null)
const tagToEdit = ref<TagType | null>(null)

const toast = useToast()

const columns: TableColumn<TagType>[] = [
  { id: 'nom', header: 'Nom', accessorKey: 'nomTag' },
  { id: 'action' }
]

const searchFields = (tag: TagType) => [tag.nomTag]

function openDeleteModal(tag: TagType) {
  tagToDelete.value = tag
  isDeleteModalOpen.value = true
}

function openEditModal(tag: TagType) {
  tagToEdit.value = tag
  emit('edit-name', tag)
}

async function handleConfirmDelete() {
  if (!tagToDelete.value) return

  try {
    await $fetch(`/api/departments/${props.departmentId}/tags/${tagToDelete.value.idTag}`, { method: 'DELETE' })
    await refresh()

    toast.add({
      title: 'Domaine supprimé',
      description: `Le domaine ${tagToDelete.value.nomTag} a été supprimé avec succès.`,
      color: 'success'
    })

    isDeleteModalOpen.value = false
    tagToDelete.value = null
  } catch (error) {
    console.error(error)
    toast.add({
      title: 'Erreur',
      description: `Une erreur est survenue lors de la suppression du domaine ${tagToDelete.value!.nomTag}.`,
      color: 'error'
    })
  }
}

function getDropdownActions(tag: TagType): DropdownMenuItem[][] {
  return [
    [
      {
        label: 'Modifier le nom',
        icon: 'i-lucide-edit-2',
        onSelect: () => openEditModal(tag)
      },
      {
        label: 'Supprimer',
        icon: 'i-lucide-trash',
        color: 'error',
        onSelect: () => openDeleteModal(tag)
      }
    ]
  ]
}

function getDescription(): string {
  if (!tagToDelete.value) return ''
  return [
    `Êtes-vous sûr de vouloir supprimer le domaine ${tagToDelete.value?.nomTag} ?`,
    'Cette action est irréversible.'
  ].join('\n')
}
</script>

<template>
  <div class="flex flex-col flex-1 w-full">
    <DataTable
      :data="tags?.data"
      :columns="columns"
      :search-fields="searchFields"
    >
      <template #action-cell="{ row }">
        <UDropdownMenu :items="getDropdownActions(row.original)">
          <UButton
            icon="i-lucide-ellipsis-vertical"
            color="neutral"
            variant="ghost"
            aria-label="Actions"
          />
        </UDropdownMenu>
      </template>
    </DataTable>

    <TagModal
      v-if="tagToEdit"
      :open="true"
      :edit-tag="tagToEdit"
      :id-department="props.departmentId"
      @update:open="(open) => { if (!open) tagToEdit = null }"
      @saved="() => refresh()"
    />

    <ConfirmModal
      :open="isDeleteModalOpen"
      title="Supprimer le domaine"
      :description="getDescription()"
      @confirm="handleConfirmDelete"
      @cancel="isDeleteModalOpen = false"
    />
  </div>
</template>
