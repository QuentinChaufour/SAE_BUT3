<script setup lang="ts">
import type { TabsItem } from '@nuxt/ui'
import UserRole from '~~/shared/types/role'

const tabs: TabsItem[] = [
  {
    label: 'Sur une période',
    slot: 'period' as const
  },
  {
    label: 'Sur un jour',
    slot: 'day' as const
  }
]

const startDate = ref('')
const endDate = ref('')
const selectedDay = ref('')
const slotDuration = ref(30)
const presentationDuration = ref(20)


definePageMeta({
  middleware: ['auth', 'role'],
  role: UserRole.Secretary
})

</script>

<template>
  <UDashboardPanel>
    <UDashboardNavbar title="Création des soutenances">
      <template #leading>
        <UDashboardSidebarCollapse />
      </template>
    </UDashboardNavbar>

    <UCard class="m-4 shadow-md">
      <UTabs :items="tabs">
        <template #period>
          <div class="grid grid-cols-1 gap-4 pt-4 sm:grid-cols-2 xl:grid-cols-4">
            <UFormField
              label="Date de début"
              name="start"
            >
              <UInput
                v-model="startDate"
                type="date"
                class="w-full"
              />
            </UFormField>

            <UFormField
              label="Date de fin"
              name="end"
            >
              <UInput
                v-model="endDate"
                type="date"
                class="w-full"
              />
            </UFormField>

            <UFormField
              label="Durée de créneau (minutes)"
              name="duree_creneau"
            >
              <UInput
                v-model.number="slotDuration"
                type="number"
                min="1"
                step="1"
                class="w-full"
              />
            </UFormField>

            <UFormField
              label="Durée de soutenance (minutes)"
              name="duree_soutenance"
            >
              <UInput
                v-model.number="presentationDuration"
                type="number"
                min="1"
                step="1"
                class="w-full"
              />
            </UFormField>
          </div>
        </template>

        <template #day>
          <div class="grid grid-cols-1 gap-4 pt-4 sm:grid-cols-2 xl:grid-cols-3">
            <UFormField
              label="Jour des soutenances"
              name="day"
            >
              <UInput
                v-model="selectedDay"
                type="date"
                class="w-full"
              />
            </UFormField>

            <UFormField
              label="Durée de créneau (minutes)"
              name="duree_creneau"
            >
              <UInput
                v-model.number="slotDuration"
                type="number"
                min="1"
                step="1"
                class="w-full"
              />
            </UFormField>

            <UFormField
              label="Durée de soutenance (minutes)"
              name="duree_soutenance"
            >
              <UInput
                v-model.number="presentationDuration"
                type="number"
                min="1"
                step="1"
                class="w-full"
              />
            </UFormField>
          </div>
        </template>
      </UTabs>
    </UCard>
  </UDashboardPanel>
</template>
