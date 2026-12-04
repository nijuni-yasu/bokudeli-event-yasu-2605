<script setup lang="ts">
import { useAppEventStore } from '@shokujii/base/composable/useAppEventStore.js'
import EventEdit from '@shokujii/base/components/EventEdit.vue'
import type { ResolveManageCommunityFormsPathFn } from '@shokujii/base/types/profilePathResolvers.js'
import { getEventPath } from '@/router/utils'

const props = defineProps<{
  resolveFormsPath: ResolveManageCommunityFormsPathFn
}>()

const router = useRouter()
const route = useRoute()

const eventId = route.params.eventId as string
/** 概要タブの設定一覧から別のステップへのリンクで来たときも追従する（#2529） */
const step = computed(() => {
  const q = route.query.step
  return typeof q === 'string' ? q : '4'
})

const eventStore = useAppEventStore(eventId)
</script>

<template>
  <v-container class="manage-container">
    <EventEdit
      v-if="eventStore.event != null"
      :community-account="eventStore.event.community_account"
      :event-id="eventStore.event.event_id"
      :step="step"
      :resolve-forms-path="props.resolveFormsPath"
      @updated="router.push(getEventPath(eventStore.event.community_account, eventId))"
    />
  </v-container>
</template>
