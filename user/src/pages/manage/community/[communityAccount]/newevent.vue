<script setup lang="ts">
import EventEdit from '@shokujii/base/components/EventEdit.vue'
import { getEventPath, getManageCommunityFormsPath } from '@/router/utils'

const route = useRoute()
const router = useRouter()

const communityAccount = route.params.communityAccount as string
/** 店舗ページから来たときに選んでおく店舗（#963） */
const initialShopId = typeof route.query.shop_id === 'string' ? route.query.shop_id : undefined

const updated = (eventId: string) => {
  router.push(getEventPath(communityAccount, eventId))
}
</script>

<template>
  <v-container class="manage-container">
    <v-row class="justify-center">
      <v-col md="12" sm="12" cols="12">
        <EventEdit
          :community-account="communityAccount"
          :initial-shop-id="initialShopId"
          :resolve-forms-path="getManageCommunityFormsPath"
          @updated="updated"
        />
      </v-col>
    </v-row>
  </v-container>
</template>

<route lang="yaml">
meta:
  layout: manage
</route>
