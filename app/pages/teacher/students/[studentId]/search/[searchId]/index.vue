<script setup lang="ts">
import EventsManagement from '~/components/dossier/EventsManagement.vue'
import ContactForm from '~/components/forms/ContactForm.vue'
import DossierTagSelection from '~/components/dossier/DossierTagSelection.vue'
import StatusBadge from '~/components/dossier/StatusBadge.vue'
import ContactCard from '~/components/common/ContactCard.vue'
import FileDetails from '~/components/dossier/FileDetails.vue'
import UserRole from '~~/shared/types/role'

definePageMeta({
  middleware: ['auth', 'role'],
  role: UserRole.Teacher
})

const dossierStore = useDossierStore()
const teacherStore = useConnectedPersonnelStore()

const getEventFiles = computed(() => {
  const files: EventFile[] = []

  dossierStore.events.forEach((event) => {
    if (event.files) {
      files.push(...event.files)
    }
  })
  return files
})

const session = useUserSession()
const departementId = teacherStore.getSelectedDepartment?.departement.id || null
const idDossier = Number(useRoute().params.searchId)
const toast = useToast()
const isreadOnly = true

const contactItems = computed(() =>
  dossierStore.contacts.map(contact => ({
    ...contact,
    label: `${contact.prenom} ${contact.nom}`.trim() || 'Contact sans nom',
    value: String(contact.idContact),
    content: ''
  }))
)

async function downloadFile(file: EventFile) {
  try {
    const eventId = dossierStore.events.find(event => event.files?.some(f => f.id === file.id))?.idDemarche

    if (!eventId) {
      throw createError({
        statusCode: 404,
        statusMessage: 'Event not found for the given file to allow download'
      })
    }

    if (!session.user.value?.numId) {
      throw createError({
        statusCode: 401,
        statusMessage: 'User not authenticated to download file'
      })
    }

    const blob = await dossierStore.downloadFile(file, session.user.value?.numId, eventId, dossierStore.getDossierId!)

    const url = URL.createObjectURL(blob)

    const link = document.createElement('a')
    link.href = url
    link.download = file.name
    link.click()
    URL.revokeObjectURL(url)
  } catch (error) {
    console.error('Error downloading file:', error)
    toast.add({ title: 'Erreur', description: 'Erreur lors du téléchargement du fichier', color: 'error' })
    return
  }
}

onMounted(async () => {
  try {
    const studentId = useRoute().params.studentId as string | undefined

    if (!studentId) {
      throw createError({
        statusCode: 400,
        statusMessage: 'Missing studentId in route parameters'
      })
    }

    await dossierStore.initState(studentId, idDossier)
  } catch (error) {
    showError({
      statusCode: 500,
      message: 'Failed to load dossier data with id ' + idDossier,
      data: error
    })
  }
})
</script>

<template>
  <UDashboardPanel>
    <template #header>
      <UDashboardNavbar :title="'Recherche de stages'">
        <template #leading>
          <UDashboardSidebarCollapse />
        </template>
      </UDashboardNavbar>
    </template>

    <template #body>
      <!-- Dossier loading -->
      <div v-if="!dossierStore.dossier">
        <div class="flex flex-col items-center justify-center min-h-screen min-w-full">
          <UButton @click="navigateTo(`/teacher/${useRoute().params.studentId}/search`)">
            Retour
          </UButton>
          <p class="text-lg font-semibold mt-4">
            Chargement du dossier...
          </p>
        </div>
      </div>

      <div
        v-else
        class="flex flex-col w-full p-5 gap-4"
      >
        <div class="flex flex-col gap-1 justify-center items-center">
          <h1 class="text-2xl font-semibold text-highlighted">
            Mission : {{ dossierStore.dossier.titre }}
          </h1>
          <p class="text-sm text-muted">
            {{ dossierStore.dossier.description || '' }}
          </p>
        </div>
        <div class="flex justify-between">
          <UButton
            label="Retour"
            @click="navigateTo('/teacher/students/')"
          >
            Retour
          </UButton>

          <div class="flex items-center">
            <p class="text-sm">
              Status de la recherche :
            </p>
            <StatusBadge
              :status="dossierStore.getStatus"
              class="ml-4"
              :size="'lg'"
            />
          </div>
        </div>

        <UPage>
          <div class="flex min-w-0 w-full flex-col gap-8 md:flex-row">
            <div class="min-w-0 flex-1">
              <EventsManagement
                :events="dossierStore.events"
                :dossier-id="idDossier"
                :read-only="isreadOnly"
              />
            </div>

            <div class="min-w-0 flex-2 space-y-5 lg:ml-6">
              <h1 class="text-xl font-semibold text-highlighted">
                Entreprise
              </h1>
              <div class="grid gap-4 rounded-lg bg-default p-4 sm:grid-cols-2">
                <div class="flex gap-1">
                  <p class="min-w-0 font-medium">
                    {{ dossierStore.dossier.Entreprise.nom || 'Aucune entreprise associée' }}
                  </p>
                  <p
                    v-if="dossierStore.dossier.Entreprise.nomEtab"
                    class="min-w-0 font-medium"
                  >
                    {{ ' : ' + dossierStore.dossier.Entreprise.nomEtab || '' }}
                  </p>
                </div>

                <p class="min-w-0 text-sm text-muted">
                  {{
                    [
                      dossierStore.dossier.Entreprise.adresse || 'Aucune adresse associée',
                      dossierStore.dossier.Entreprise.codePostal || 'Aucun code postal associé',
                      dossierStore.dossier.Entreprise.ville || 'Aucune ville associée'
                    ].join(' ')
                  }}
                </p>

                <UFormField
                  label="Type de recherche"
                  name="typeRecherche"
                  class="sm:col-span-2"
                >
                  <UCheckbox
                    :model-value="dossierStore.dossier.alternance"
                    description="Alternance"
                    :disabled="isreadOnly"
                  />
                </UFormField>
              </div>

              <UForm
                class=" mt-6 mb-5 min-w-0 space-y-4"
              >
                <UFormField
                  label="Mission"
                  name="titre"
                  required
                >
                  <UInput
                    :model-value="dossierStore.dossier.titre"
                    type="text"
                    :disabled="isreadOnly"
                    placeholder="Dépôt de candidature"
                    class="w-full"
                  />
                </UFormField>

                <UFormField
                  label="Description"
                  name="description"
                >
                  <UTextarea
                    :model-value="dossierStore.dossier.description || ''"
                    :disabled="isreadOnly"
                    placeholder="Envoi de la candidature, relance, entretien, etc..."
                    class="w-full"
                  />
                </UFormField>
              </UForm>

              <UFormField
                label="Étiquettes de la recherche"
                name="tags"
                description="Étiquettes décrivant la recherche. Ajoutez ou supprimer en pour caratériser votre recherche."
                class="sm:col-span-2 w-full"
              >
                <template #label>
                  <div class="flex items-center gap-2">
                    <p>Domaines de la recherche</p>
                    <UTooltip
                      text="Pour créer un domaine, demandez au secrétariat de votre département."
                    >
                      <UIcon name="i-lucide-info" />
                    </UTooltip>
                  </div>
                </template>

                <DossierTagSelection
                  v-model:tags="dossierStore.dossierTags"
                  :id-departement="departementId"
                  :id-dossier="idDossier"
                  :read-only="isreadOnly"
                  class="w-full"
                />
              </UFormField>

              <USeparator
                label="Contacts de la recherche"
                size="sm"
              />

              <UAccordion
                v-if="dossierStore.contacts.length > 0"
                :items="contactItems"
                class="w-full space-y-2"
                :ui="{
                  item: 'overflow-hidden rounded-lg border border-default bg-default last:border-b',
                  trigger: 'cursor-pointer rounded-lg px-4 py-3 hover:bg-elevated/50 data-[state=open]:rounded-b-none data-[state=open]:bg-elevated',
                  content: 'border-t border-default px-4',
                  body: 'pb-4'
                }"
              >
                <template #default="{ item }">
                  <ContactCard :contact="item" />
                </template>

                <template #content="{ item }">
                  <ContactForm
                    update
                    :dossier-id="dossierStore.getDossierId!"
                    :contact="item"
                    :read-only="isreadOnly"
                  />
                </template>
              </UAccordion>
              <div
                v-else
                class="emptyDataPlaceholder"
              >
                <p class="text-sm text-gray-500">
                  Aucun contact au cours de la recherche.
                </p>
              </div>

              <USeparator
                label="Pieces jointes de la recherche"
                size="sm"
              />

              <FileDetails
                v-if="getEventFiles.length > 0"
                :files="getEventFiles"
                :read-only="true"
                :dossier-id="idDossier"
                @download="downloadFile"
              />

              <div
                v-else
                class="emptyDataPlaceholder"
              >
                <p class="text-sm text-gray-500">
                  Aucun fichier téléversé au cours de la recherche.
                </p>
              </div>
            </div>
          </div>
        </UPage>
      </div>
    </template>
  </UDashboardPanel>
</template>
