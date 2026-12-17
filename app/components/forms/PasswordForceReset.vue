<script setup lang="ts">
import type { AuthFormField, FormSubmitEvent } from '@nuxt/ui'
import { z } from 'zod/v4'
import { getRoleRedirectPath } from '~~/shared/const/redirect'
import { passwordSchema } from '~~/shared/schemas/login'

const emits = defineEmits<{
  passwordUpdated: []
}>()

const schema = z.object({
  password: passwordSchema,
  password2: passwordSchema
}).refine(data => data.password === data.password2, {
  message: 'Les mots de passe ne correspondent pas',
  path: ['password2']
})

const fields = ref<AuthFormField[]>([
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
])

const toaster = useToast()
const loading = ref<boolean>(false)
const payload = ref<FormSubmitEvent<z.output<typeof schema>> | null>(null)

/**
 * Submit the form content to the API
 */
async function onSubmit() {
  try {
    await $fetch(`/api/auth/reset-password`, {
      method: 'POST',
      body: {
        password: payload.value?.data.password
      }
    })

    toaster.add({
      color: 'success',
      title: 'Mot de passe modifié avec succès !'
    })

    emits('passwordUpdated')

    navigateTo('/')
  } catch {
    toaster.add({
      color: 'error',
      title: 'Échec du changement de mot de passe.'
    })
  }
}

function redirect() {
  const session = useUserSession()
  navigateTo(getRoleRedirectPath(session.user.value!.role!))
}
</script>

<template>
  <div class="flex flex-col justify-center items-center">
    <UAuthForm
      title="Changement de mot de passe"
      description="Vous êtes invité à changer votre mot de passe pour continuer à utiliser l'application."
      icon="i-lucide-user"
      :fields="fields"
      :schema="schema"
      :submit="{
        label: 'Modifier',
        variant: 'subtle'
      }"
      :loading="loading"
      class="w-full max-w-md p-5"
      @submit="($event) => {
        payload = $event;
        onSubmit();
      }"
    />

    <UButton
      variant="ghost"
      @click="redirect"
    >
      Me le rappeler plus tard
    </UButton>
  </div>
</template>
