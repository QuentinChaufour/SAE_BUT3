<script setup lang="ts">
import type { AuthFormField, FormSubmitEvent } from '@nuxt/ui'
import type { z } from 'zod/v4'
import { changePasswordSchema, forceResetPasswordSchema } from '~~/shared/schemas/login'
import ConfirmModal from '~/components/common/ConfirmModal.vue'

/**
 * Component allowing a authentificated user
 * to update his password
 *
 * @emits passwordUpdated when the password has been successfully updated
 */

const props = defineProps<{
  forceReset?: boolean
}>()

const emits = defineEmits<{
  passwordUpdated: []
}>()

type LoginResponse = { success: true } | { error: false, message: string }

type PasswordFormData = z.output<typeof changePasswordSchema> | z.output<typeof forceResetPasswordSchema>

const fields = computed<AuthFormField[]>(() => props.forceReset
  ? [
      {
        name: 'password',
        type: 'password',
        label: 'Nouveau mot de passe',
        placeholder: 'Votre nouveau mot de passe',
        required: true
      },
      {
        name: 'password2',
        type: 'password',
        label: 'Confirmez votre nouveau mot de passe',
        placeholder: 'Votre nouveau mot de passe',
        required: true
      }
    ]
  : [
      {
        name: 'oldPassword',
        type: 'password',
        label: 'Ancien mot de passe',
        placeholder: 'Votre ancien mot de passe',
        required: true
      },
      {
        name: 'newPassword',
        type: 'password',
        label: 'Nouveau mot de passe',
        placeholder: 'Votre nouveau mot de passe',
        required: true
      }
    ])

const schema = computed(() => props.forceReset ? forceResetPasswordSchema : changePasswordSchema)
const description = computed(() => props.forceReset
  ? 'Vous êtes invité à changer votre mot de passe pour continuer à utiliser l\'application.'
  : 'Veuillez indiquer votre ancien et le nouveau mot de passe souhaité.')

const toaster = useToast()
const loading = ref<boolean>(false)
const isConfirmModalOpen = ref<boolean>(false)
const payload = ref<FormSubmitEvent<PasswordFormData> | null>(null)

/**
 * Submit the form content to the API
 */
async function onSubmit() {
  try {
    const data = payload.value?.data
    if (!data) throw new Error('Password form submitted without data')

    if ('password' in data) {
      await $fetch(`/api/auth/reset-password`, {
        method: 'POST',
        body: { password: data.password }
      })

      toaster.add({
        color: 'success',
        title: 'Mot de passe modifié avec succès !'
      })
    } else {
      const response = await $fetch<LoginResponse>(`/api/auth/password`, {
        method: 'POST',
        body: {
          oldPassword: data.oldPassword,
          newPassword: data.newPassword
        }
      })

      if (!('success' in response) || !response.success) {
        throw new Error('Password change failed')
      }

      toaster.add({
        color: 'success',
        title: 'Mot de passe modifié avec succès, veuillez vous reconnecter.'
      })
    }

    // the password has successfully been updated
    emits('passwordUpdated')

    navigateTo('/')
  } catch {
    toaster.add({
      color: 'error',
      title: props.forceReset
        ? 'Échec du changement de mot de passe.'
        : 'Connexion échoué !'
    })
  }
}

function handleSubmit(event: FormSubmitEvent<PasswordFormData>) {
  payload.value = event
  if (props.forceReset) {
    onSubmit()
  } else {
    isConfirmModalOpen.value = true
  }
}
</script>

<template>
  <div class="flex justify-center items-center">
    <UAuthForm
      title="Changement de mot de passe"
      :description="description"
      icon="i-lucide-user"
      :fields="fields"
      :schema="schema"
      :submit="{
        label: 'Modifier',
        variant: 'subtle'
      }"
      :loading="loading"
      class="w-full max-w-md p-5"
      @submit="handleSubmit"
    />
  </div>

  <ConfirmModal
    v-if="!props.forceReset"
    v-model:open="isConfirmModalOpen"
    title="Confirmer le changement de mot de passe"
    description="Êtes-vous sûr de vouloir changer votre mot de passe ? Vous serez déconnecté et devrez vous reconnecter avec votre nouveau mot de passe."
    @confirm="onSubmit()"
    @cancel="isConfirmModalOpen = false"
  />
</template>
