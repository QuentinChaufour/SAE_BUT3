<script lang="ts" setup>
import type { Formation } from '~~/generated/prisma/client'

type FormationOption = Pick<Formation, 'idFormation' | 'nomFormation'>

const props = defineProps<{
  departmentId: number
}>()

const open = ref(false)

const emit = defineEmits<{
  select: [formation: FormationOption | null]
}>()

const formation = defineModel<number | undefined>({ default: undefined })

const { data: formations } = await useFetch<FormationOption[]>(
  `/api/departments/${props.departmentId}/formations`,
  { method: 'GET' }
)

function onFormationSelected(idFormation: number | undefined) {
  const selectedFormation = idFormation === undefined
    ? null
    : formations.value?.find(
      formation => formation.idFormation === idFormation
    ) ?? null

  emit('select', selectedFormation)
}
</script>

<template>
  <UInputMenu
    v-model="formation"
    v-model:open="open"
    :items="formations"
    value-key="idFormation"
    label-key="nomFormation"
    placeholder="Sélectionnez une formation"
    class="w-full"
    @update:model-value="onFormationSelected"
  >
    <template #item-label="{ item }">
      {{ item.nomFormation }}
    </template>

    <template #empty>
      <p>Aucune formation trouvée.</p>
    </template>
  </UInputMenu>
</template>
