<script setup lang="ts">
const props = defineProps<{
  className: string
  alternance: boolean
  stages: number
  soutenances: number
}>()

const progress = computed(() => props.stages === 0 ? 0 : props.soutenances / props.stages)
</script>

<template>
  <UCard
    class="mx-2 my-1 flex-1 text-mist-950 dark:text-red-50"
    variant="subtle"
    :ui="{ body: 'sm:p-2' }"
  >
    <p class="text-lg text-gray-400 dark:text-gray-300 mb-1">
      {{ className }}
    </p>
    <p v-if="!alternance">
      {{ stages }} stagiaires
    </p>
    <p v-else>
      {{ stages }} alternants
    </p>

    <p v-if="soutenances === 1">
      1 soutenance planifiée
    </p>
    <p v-else>
      {{ soutenances }} soutenances planifiées
    </p>

    <UProgress
      :model-value="progress"
      :max="1"
      class="h-0.5 my-1"
    />
  </UCard>
</template>
