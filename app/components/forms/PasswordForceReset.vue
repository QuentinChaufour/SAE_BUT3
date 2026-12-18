<script setup lang="ts">
import { getRoleRedirectPath } from '~~/shared/const/redirect'
import PasswordUpdate from '~/components/forms/PasswordUpdate.vue'

const emits = defineEmits<{
  passwordUpdated: []
}>()

function redirect() {
  const session = useUserSession()
  navigateTo(getRoleRedirectPath(session.user.value!.role!))
}
</script>

<template>
  <div class="flex flex-col justify-center items-center">
    <PasswordUpdate
      force-reset
      @password-updated="emits('passwordUpdated')"
    />

    <UButton
      variant="ghost"
      @click="redirect"
    >
      Me le rappeler plus tard
    </UButton>
  </div>
</template>
