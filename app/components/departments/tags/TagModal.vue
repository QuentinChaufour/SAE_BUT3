<script setup lang="ts">
import type { FormSubmitEvent } from '@nuxt/ui'
import { z } from 'zod/v4'
import type { DepartementTag } from '~~/generated/prisma/client.ts'
import type { DepartementTagUncheckedCreateInput } from '~~/generated/prisma/models'
import { nomTagSchema } from '~~/shared/schemas/tag'
import { FetchError } from 'ofetch'

type TagType = Pick<DepartementTag, 'idTag' | 'nomTag'>

const props = defineProps<{
  idDepartment: number
  editTag?: TagType
}>()

const isOpen = defineModel<boolean>('open', { default: false })

const isEditing = computed(() => !!props.editTag)

const schemaFields = z.object({
  nom: nomTagSchema
})

type Schema = z.output<typeof schemaFields>

const emit = defineEmits<{
  saved: [tag: DepartementTag]
}>()

type StateType = { nom: string }
function createDefaultState(): StateType {
  return { nom: props.editTag?.nomTag ?? '' }
}

let state = reactive<StateType>(createDefaultState())
function resetState() {
  state = createDefaultState()
}

const validation = computed(() => schemaFields.safeParse(state))
const isSaveButtonDisabled = computed(() => !validation.value.success)

const validationMessage = computed(() => {
  if (validation.value.success) return ''
  return validation.value.error.issues[0]?.message
})

const toast = useToast()
const isLoading = ref(false)

async function onSubmit(_event: FormSubmitEvent<Schema>) {
  isLoading.value = true

  try {
    const url = isEditing.value
      ? `/api/departments/${props.idDepartment}/tags/${props.editTag!.idTag}`
      : `/api/departments/${props.idDepartment}/tags`

    const response = await $fetch<DepartementTag>(url, {
      method: isEditing.value ? 'PATCH' : 'POST',
      body: { nomTag: state.nom } satisfies Pick<DepartementTagUncheckedCreateInput, 'nomTag'>
    })

    toast.add({
      title: isEditing.value ? 'Domaine mis à jour' : 'Domaine créé',
      description: `Le domaine ${response.nomTag} a été ${isEditing.value ? 'mis à jour' : 'créé'} avec succès.`,
      color: 'success'
    })

    emit('saved', response)

    resetState()

    isOpen.value = false
  } catch (error) {
    let description = isEditing.value ? 'Impossible de mettre à jour le domaine.' : 'Impossible de créer le domaine.'
    if (error instanceof FetchError && error.response?.status === 409) {
      description = 'Un domaine avec ce nom existe déjà pour ce département.'
    } else {
      console.error(error)
    }

    toast.add({ title: 'Erreur', description, color: 'error' })
  } finally {
    isLoading.value = false
  }
}
</script>

<template>
  <UModal
    v-model:open="isOpen"
    :title="isEditing ? `Modification du domaine ${props.editTag?.nomTag}` : 'Création d\'un domaine'"
  >
    <UButton
      v-if="!isEditing"
      icon="i-lucide-plus"
    >
      Ajouter
    </UButton>

    <template #body>
      <UForm
        id="create-search-form"
        class="flex flex-col gap-3"
        :schema="schemaFields"
        :state="state"
        @submit="onSubmit"
      >
        <UFormField
          label="Nom"
          name="nom"
        >
          <UInput
            v-model="state.nom"
            class="w-full"
            :minlength="1"
            :maxlength="100"
            required
          />
        </UFormField>
      </UForm>
    </template>

    <template #footer>
      <div class="flex w-full justify-end">
        <UTooltip
          :text="validationMessage"
          :disabled="!validationMessage"
        >
          <UButton
            form="create-search-form"
            type="submit"
            color="primary"
            :disabled="isSaveButtonDisabled"
            :loading="isLoading"
          >
            {{ isEditing ? 'Modifier' : 'Créer' }}
          </UButton>
        </UTooltip>
      </div>
    </template>
  </UModal>
</template>
