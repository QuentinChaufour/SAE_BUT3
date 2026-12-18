<script setup lang="ts">
import { useConnectedPersonnelStore } from '~/stores/connectedPersonnel'
import UserRole from '~~/shared/types/role'
import StudentSummaryList from '~/components/student/StudentSummaryList.vue'
import ImportStudentsModal from '~/components/students/ImportStudentsModal.vue'
import AddStudentModal from '~/components/students/AddStudentModal.vue'

definePageMeta({
  middleware: ['auth', 'role'],
  role: UserRole.Teacher
})

const personnelStore = useConnectedPersonnelStore()
const session = useUserSession()

const year = computed(() => {
  if (!personnelStore.getCurrentYear) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Missing current year'
    })
  }
  return personnelStore.getCurrentYear
})

const departementId = computed(() => {
  const selectedDepartment = personnelStore.getSelectedDepartment
  if (!selectedDepartment || !selectedDepartment.departement.id) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Missing selected department'
    })
  }
  return selectedDepartment.departement.id
})

const isOpenImportStudentsModal = ref(false)
const isOpenAddStudentModal = ref(false)

const dropdownItems = [
  {
    label: 'Créer un étudiant',
    icon: 'i-lucide-user-plus',
    onClick: () => {
      isOpenAddStudentModal.value = true
    }
  }
]
</script>

<template>
  <UDashboardPanel>
    <template #header>
      <UDashboardNavbar :title="'Etudiants du département ' + personnelStore.getSelectedDepartment?.departement.nom">
        <template #leading>
          <UDashboardSidebarCollapse />
        </template>

        <template #right>
          <UFieldGroup>
            <UButton
              icon="i-heroicons-plus"
              label="Importer"
              color="primary"
              variant="solid"
              @click="isOpenImportStudentsModal = true"
            />

            <UDropdownMenu :items="dropdownItems">
              <UButton
                color="primary"
                variant="soft"
                icon="i-heroicons-chevron-down"
              />
            </UDropdownMenu>
          </UFieldGroup>

          <ImportStudentsModal
            v-model:open="isOpenImportStudentsModal"
          />

          <AddStudentModal
            v-model:open="isOpenAddStudentModal"
          />
        </template>
      </UDashboardNavbar>
    </template>

    <template #body>
      <div>
        <StudentSummaryList
          :year="year"
          :departement-id="departementId"
          has-favorites
          :teacher-id="session.user.value?.numId as string"
        />
      </div>
    </template>
  </UDashboardPanel>
</template>
