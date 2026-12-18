<script setup lang="ts">
import PasswordForceReset from '~/components/forms/PasswordForceReset.vue'

/**
 * ResetPassword.vue
 *
 * Page where the user can reset their password
 */

definePageMeta({
  layout: 'empty',
  middleware: ['auth']
})
</script>

<template>
  <div class="flex flex-col items-center justify-center min-h-screen">
    <PasswordForceReset />
  </div>
</template>
