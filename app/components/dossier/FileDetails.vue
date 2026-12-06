<script setup lang="ts">
const model = defineModel<EventFile[]>({ required: false, default: () => [] })

const props = withDefaults(defineProps<{
  files: EventFile[]
  readOnly?: boolean
}>(), {
  readOnly: false
})

const emits = defineEmits<{
  download: [EventFile]
}>()

function formatFileSize(size: number | undefined): string {
  if (!size) {
    return 'Unknown'
  }

  if (size >= 1024 * 1024) {
    return `${(size / (1024 * 1024)).toFixed(2)} Mo`
  }

  return `${(size / 1024).toFixed(2)} Ko`
}

function deleteFile(file: EventFile) {
  if (!model.value.includes(file)) {
    model.value = [...model.value, file]
  } else {
    model.value = model.value.filter(f => f !== file)
  }
}
</script>

<template>
  <div
    v-for="file in props.files"
    :key="file.id"
    class="flex justify-between gap-2 my-4 p-2 rounded-md border-2 border-gray-200"
    :class="{ 'border-red-300': model.some(f => f.id === file.id) }"
  >
    <div class="flex min-w-0 max-w-[80%] flex-1 items-center gap-2">
      <UIcon
        name="i-lucide-file"
        class="h-5 w-5 shrink-0 text-gray-500 "
      />
      <div class="flex items-center min-w-0 flex-1 gap-2">
        <span
          class="min-w-0 truncate text-sm text-gray-600"
          :title="file.name"
        >
          {{ file.name }}
        </span>
        <span class="shrink-0 text-xs text-gray-400">
          ({{ formatFileSize(file.size) }})
        </span>
      </div>
    </div>
    <UButton
      @click="emits('download', file)"
    >
      Télécharger
    </UButton>
    <UButton
      v-if="!props.readOnly"
      color="error"
      icon="i-lucide-trash-2"
      @click.prevent="deleteFile(file)"
    />
  </div>
</template>
