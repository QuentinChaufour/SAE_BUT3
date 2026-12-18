<script setup lang="ts">
import TagSelection from '~/components/common/TagSelection.vue'

const tags = defineModel<{ idTag: number, nomTag: string }[]>('tags', { required: true })
const toast = useToast()

const props = withDefaults(defineProps<{
  idDepartement: number | null
  idDossier?: number
  readOnly?: boolean
}>(), {
  readOnly: false
})

const dossierTags = computed(() => tags.value.map(tag => tag.nomTag))
const optionTags = ref<{ idTag: number, nomTag: string }[]>([])
const disabled = ref<boolean>(false)
const dossierStore = useDossierStore()
const session = useUserSession()

watch(
  () => props.idDepartement,
  async (newId) => {
    if (newId !== null && !props.readOnly) {
      try {
        await getDepartementTags(newId)
      } catch (error) {
        console.error(error)
        toast.add({
          color: 'error',
          title: 'Erreur',
          description: 'Impossible de récupérer les tags du département'
        })
      }
    }
  },
  { immediate: true }
)

async function getDepartementTags(idDepartement: number | null) {
  if (!idDepartement) {
    throw new Error('idDepartement is null or undefined')
  }

  const response = await $fetch<APIResponse<{ idTag: number, nomTag: string }[]>>(
    `/api/departments/${idDepartement}/tags`,
    { method: 'GET' }
  )

  if (response.statusCode !== 200 || !response.data) {
    throw new Error('Failed to fetch departement tags')
  }

  optionTags.value = response.data
}

async function updateDossierTags(newTags: string[]) {
  if (!props.idDossier) {
    // If idDossier is not provided, we are in creation mode, just update the tags.
    tags.value = optionTags.value.filter(tag => newTags.includes(tag.nomTag))
    return
  }

  const desiredById = new Map<number, { idTag: number, nomTag: string }>()

  for (const name of new Set(newTags)) {
    const tag = optionTags.value.find(option => option.nomTag === name)
    if (tag) desiredById.set(tag.idTag, tag)
  }

  const currentById = new Map(tags.value.map(tag => [tag.idTag, tag]))
  const toAdd = [...desiredById.values()].filter(tag => !currentById.has(tag.idTag))
  const toRemove = [...currentById.values()].filter(tag => !desiredById.has(tag.idTag))

  try {
    if (props.idDossier) {
      if (!session.user.value?.numId) {
        throw createError({
          statusCode: 401,
          statusMessage: 'User not authenticated to update dossier tags'
        })
      }

      const numId = session.user.value?.numId

      await Promise.all([
        ...toAdd.map(tag => dossierStore.addTag(numId, tag)),
        ...toRemove.map(tag => dossierStore.deleteTag(numId, tag))
      ])
    }

    // Also handles tag selection while creating a dossier.
    tags.value = [...desiredById.values()]
    toast.add({
      color: 'success',
      title: 'Tags mis à jour',
      description: 'Les tags du dossier ont été mis à jour avec succès.'
    })
  } catch (error) {
    toast.add({
      color: 'error',
      title: 'Erreur',
      description: 'Impossible de mettre à jour les tags du dossier'
    })
    console.error(error)
  }
}

onMounted(async () => {
  try {
    if (props.readOnly) {
      disabled.value = true
      return
    }

    await getDepartementTags(props.idDepartement)
  } catch (error) {
    console.warn(error)
    disabled.value = true
    toast.add({
      color: 'error',
      title: 'Erreur',
      description: 'Impossible de récupérer les tags du département'
    })
  }
})
</script>

<template>
  <TagSelection
    v-model:tags="dossierTags"
    :option-tags="optionTags.map(tag => tag.nomTag)"
    :disabled="disabled || readOnly"
    placeholder="Sélectionner des domaines"
    @updated-tags="updateDossierTags"
  />
</template>
