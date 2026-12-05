<script setup lang="ts">
import { mdiPencil, mdiDelete, mdiContentCopy, mdiCancel } from '@mdi/js'

defineProps<{
  canDelete: boolean
  canCancel: boolean
}>()

const emit = defineEmits<{
  edit: []
  delete: []
  copy: []
  cancel: []
}>()
</script>

<template>
  <div class="event-overview-action-panel">
    <v-btn block variant="outlined" :prepend-icon="mdiPencil" @click="emit('edit')">
      {{ $t('manage.event.edit') }}
    </v-btn>
    <v-btn block variant="outlined" :prepend-icon="mdiContentCopy" @click="emit('copy')">
      {{ $t('manage.copy_event') }}
    </v-btn>
    <!-- 取り消せない操作は赤枠にして、設定・コピーと見分けられるようにする（#2549） -->
    <v-btn v-if="canDelete" block variant="outlined" color="error" :prepend-icon="mdiDelete" @click="emit('delete')">
      {{ $t('manage.event.delete') }}
    </v-btn>
    <v-btn v-if="canCancel" block variant="outlined" color="error" :prepend-icon="mdiCancel" @click="emit('cancel')">
      {{ $t('manage.event.cancel') }}
    </v-btn>
  </div>
</template>

<style scoped>
.event-overview-action-panel {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}
</style>
