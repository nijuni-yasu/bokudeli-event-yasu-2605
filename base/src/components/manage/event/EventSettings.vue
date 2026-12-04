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
/**
 * 表示するステップ。最初は指定が無ければ 4。
 * 概要タブの設定一覧のリンクで来たときも追従する（#2529）。指定の無いページ（概要タブ等）では undefined にして、
 * 同じステップへのリンクでもう一度来たときも変化として伝わるようにする。
 */
const step = ref<string | undefined>(typeof route.query.step === 'string' ? route.query.step : '4')
watch(
  () => route.query.step,
  (q) => {
    step.value = typeof q === 'string' ? q : undefined
  },
)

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
