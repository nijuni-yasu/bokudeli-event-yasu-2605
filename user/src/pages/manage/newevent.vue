<script setup lang="ts">
import { getAuth } from 'firebase/auth'
import { orderBy, where } from 'firebase/firestore'
import { mdiChevronRight } from '@mdi/js'
import { useCommunityListStore, type CommunityListStore } from '@shokujii/base/stores/communityList.js'
import { getUserRef } from '@shokujii/base/stores/user.js'
import { useShopListStore } from '@shokujii/base/stores/shopList.js'
import { getEventCreateWithShopPath, getManageEventListPath, getManageNewCommunityPath } from '@/router/utils'

/**
 * 店舗ページの「このお店でイベントを作成する」の行き先（#963）。
 * 管理している承認済みコミュニティが 1 つならそのまま作成画面へ、複数なら選んでもらう。
 * 無いときはコミュニティ作成へ案内する（承認が必要なため、店舗は引き継がない）。
 */
const route = useRoute()
const router = useRouter()

const shopId = typeof route.query.shop_id === 'string' ? route.query.shop_id : ''

/**
 * 読み込むコミュニティ数の上限。1 人が管理するコミュニティはこれより十分少ないため、続きのページは読まない
 * （件数で全件読了を判定すると、スキーマ不一致で除かれたコミュニティがあるとき読み込みが終わらなくなる）
 */
const COMMUNITY_PAGE_SIZE = 100

const userId = getAuth().currentUser!.uid
const communityListStore = useCommunityListStore(
  [
    where('enterprise_id', '==', null),
    where('managers', 'array-contains', getUserRef(userId)),
    orderBy('community_num_members', 'desc'),
  ],
  COMMUNITY_PAGE_SIZE,
  { lightweight: true },
) as CommunityListStore

/** 管理しているコミュニティ（読み込み中は null） */
const communities = computed(() => communityListStore.communities)
const approvedCommunities = computed(() => communities.value?.filter((c) => c.is_approved) ?? [])
const hasPendingCommunity = computed(() => (communities.value ?? []).some((c) => !c.is_approved))

const shopListStore = useShopListStore([])
const shopName = computed(() => shopListStore.shops?.find((s) => s.shop_id === shopId)?.shop_name ?? '')

const startEventCreate = (communityAccount: string) => {
  void router.replace(getEventCreateWithShopPath(communityAccount, shopId))
}

watch(
  approvedCommunities,
  (list) => {
    if (shopId === '') {
      void router.replace(getManageEventListPath())
      return
    }
    if (communities.value != null && list.length === 1) {
      startEventCreate(list[0].community_account)
    }
  },
  { immediate: true },
)
</script>

<template>
  <v-row class="justify-center">
    <v-col cols="12" md="8">
      <v-card class="pa-4">
        <v-card-title class="text-h5 text-wrap">{{ $t('manage.newevent_from_shop.title') }}</v-card-title>
        <v-card-subtitle v-if="shopName !== ''" class="text-wrap">
          {{ $t('manage.newevent_from_shop.shop', { name: shopName }) }}
        </v-card-subtitle>
        <v-card-text v-if="communities == null || approvedCommunities.length === 1" class="text-center py-8">
          <v-progress-circular indeterminate color="primary" />
        </v-card-text>
        <template v-else-if="approvedCommunities.length > 1">
          <v-card-text class="pb-0">{{ $t('manage.newevent_from_shop.select_community') }}</v-card-text>
          <v-list>
            <v-list-item
              v-for="community in approvedCommunities"
              :key="community.community_id"
              :title="community.community_name"
              :append-icon="mdiChevronRight"
              @click="startEventCreate(community.community_account)"
            />
          </v-list>
        </template>
        <template v-else>
          <v-card-text>
            {{
              hasPendingCommunity
                ? $t('manage.newevent_from_shop.pending_community')
                : $t('manage.newevent_from_shop.no_community')
            }}
          </v-card-text>
          <v-card-actions v-if="!hasPendingCommunity">
            <v-btn color="primary" variant="flat" :to="getManageNewCommunityPath()">
              {{ $t('manage.new_community') }}
            </v-btn>
          </v-card-actions>
        </template>
      </v-card>
    </v-col>
  </v-row>
</template>

<route lang="yaml">
meta:
  layout: manage
</route>
