<script setup lang="ts">
import type { z } from 'zod/v4'
import type { FormSubmitEvent } from '@nuxt/ui'
import type { Etudiant } from '~~/generated/prisma/client.ts'
import type { StudentOption } from './StudentInput.vue'
import { FetchError } from 'ofetch'
import StudentInput from './StudentInput.vue'
import { studentWithFormationSchema } from '~~/shared/schemas/student.ts'
import FormationInput from '../departments/formations/FormationInput.vue'

const schema = studentWithFormationSchema

type Schema = z.output<typeof schema>
type FormState = Omit<Schema, 'email' | 'idFormation'> & {
  email: string | undefined
  idFormation: number | undefined
}

const emit = defineEmits<{
  created: [student: Pick<Etudiant, 'numEtu' | 'nom' | 'prenom' | 'email'>]
}>()

const isOpen = defineModel<boolean>('open', { default: false })
const toast = useToast()

const isLoading = ref(false)
const formRef = useTemplateRef('form')
const isExistingStudent = ref(false)
const state = reactive<FormState>(createDefaultState())

const store = useConnectedPersonnelStore()

function createDefaultState(): FormState {
  return {
    numEtu: '',
    nom: '',
    prenom: '',
    email: undefined,
    idFormation: undefined
  }
}

watch(isOpen, (open) => {
  if (open) {
    Object.assign(state, createDefaultState())
    isExistingStudent.value = false
  }
})

const validation = computed(() => schema.safeParse(state))
const isAddButtonDisabled = computed(() => !validation.value.success)
const validationMessage = computed(() => {
  if (validation.value.success) return ''
  return validation.value.error.issues[0]?.message
})

function onStudentSelected(student: StudentOption | null) {
  isExistingStudent.value = student?.existing ?? false

  state.nom = student?.nom ?? ''
  state.prenom = student?.prenom ?? ''
  state.email = student?.email ?? undefined

  formRef.value?.validate({ name: 'numEtu' }).catch(() => null)
}

async function onSubmit(event: FormSubmitEvent<Schema>) {
  isLoading.value = true

  try {
    await $fetch('/api/students', {
      method: 'POST',
      body: {
        numEtu: event.data.numEtu,
        nom: event.data.nom,
        prenom: event.data.prenom,
        email: event.data.email || null,
        idFormation: event.data.idFormation
      }
    })

    toast.add({
      title: 'Étudiant ajouté',
      description: [
        `${state.prenom} ${state.nom} a été ajouté au département.`,
        'Le mot de passe par défaut est son numéro étudiant.'
      ].join('\n'),
      color: 'success',
      duration: 10_000
    })

    emit('created', { numEtu: state.numEtu, nom: state.nom, prenom: state.prenom, email: state.email || '' })

    isOpen.value = false
  } catch (error) {
    let description = 'Une erreur est survenue lors de l\'ajout de l\'étudiant.'
    if (error instanceof FetchError && error.response?.status === 409) {
      description = 'Cet étudiant existe déjà dans la formation sélectionnée pour cette année.'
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
    title="Ajout d'un étudiant"
  >
    <template #body>
      <UForm
        id="add-student-form"
        ref="form"
        class="flex flex-col gap-3"
        :schema="schema"
        :state="state"
        @submit="onSubmit"
      >
        <UFormField
          label="Formation"
          name="formation"
          required
        >
          <FormationInput
            v-model="state.idFormation"
            :department-id="store.getSelectedDepartment!.departement.id"
          />
        </UFormField>

        <UFormField
          label="Numéro étudiant"
          name="numEtu"
          required
          :help="'Sélectionnez un étudiant existant ou saisissez un nouveau numéro.'"
        >
          <StudentInput
            v-model="state.numEtu"
            @select="onStudentSelected"
          />
        </UFormField>

        <UAlert
          v-if="isExistingStudent"
          description="Cet étudiant existe déjà, ses informations ne peuvent pas être modifiées depuis ce formulaire."
          color="neutral"
          variant="subtle"
          icon="i-lucide-info"
        />

        <UFormField
          label="Nom"
          name="nom"
          required
        >
          <UInput
            v-model="state.nom"
            placeholder="Nom"
            class="w-full"
            :disabled="isExistingStudent"
            :maxlength="100"
            required
          />
        </UFormField>

        <UFormField
          label="Prénom"
          name="prenom"
          required
        >
          <UInput
            v-model="state.prenom"
            placeholder="Prénom"
            class="w-full"
            :disabled="isExistingStudent"
            :maxlength="100"
            required
          />
        </UFormField>

        <UFormField
          label="Email"
          name="email"
        >
          <UInput
            v-model="state.email"
            placeholder="Email"
            class="w-full"
            :disabled="isExistingStudent"
            :maxlength="100"
            type="email"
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
            color="primary"
            type="submit"
            form="add-student-form"
            :disabled="isAddButtonDisabled"
            :loading="isLoading"
          >
            Ajouter
          </UButton>
        </UTooltip>
      </div>
    </template>
  </UModal>
</template>
