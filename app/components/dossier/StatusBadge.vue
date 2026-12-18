<script setup lang="ts">
import type { Recherche_Stage_Status } from '~~/generated/prisma/enums'
import { DetailStatus } from '~/utils/RechercheStatusDetails'
import type { BadgeProps } from '@nuxt/ui'

const props = defineProps<{
  status: Recherche_Stage_Status | undefined
  size?: BadgeProps['size']
}>()

const statusDetail = computed(() => props.status ? DetailStatus[props.status] : undefined)
</script>

<template>
  <UBadge
    variant="subtle"
    :color="statusDetail?.color ?? 'neutral'"
    class="inline-flex items-center justify-center px-3 py-1"
    :size="props.size ?? 'md'"
  >
    {{ statusDetail?.label || 'Non défini' }}
  </UBadge>
</template>
