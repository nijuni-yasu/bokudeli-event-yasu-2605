<script setup lang="ts">
import { computed } from 'vue'
import { type BokudeliEvent } from '@shokujii/base/stores/event.js'
import { useValidators } from '@shokujii/base/composable/validators'

/**
 * 開催場所の詳細（住所 2・会場名・会場 URL）。
 * イベント作成ではステップ 4 に置く（15 §4.1）。イートインは住所を店舗の住所で固定する（§4.5）
 */
const event = defineModel<BokudeliEvent>({ required: true })

const props = withDefaults(
  defineProps<{
    /** 住所 2 を店舗の住所で固定する（イートイン） */
    addressLocked?: boolean
  }>(),
  { addressLocked: false },
)

const { requiredValidator, urlValidator } = useValidators()

const isDraft = computed(() => event.value.event_status.value === 'in_draft')

const addressDetailReadonly = computed(() => !isDraft.value || props.addressLocked)
</script>

<template>
  <v-row>
    <v-col cols="12">
      <v-text-field
        v-model="event.event_address_detail"
        :variant="addressDetailReadonly ? 'solo-filled' : 'outlined'"
        dense
        :label="$t('detail_address')"
        :placeholder="$t('detail_address_hint')"
        :hint="addressLocked ? $t('event_basic_info.address_locked_hint') : $t('detail_address_hint')"
        :rules="[requiredValidator]"
        persistent-hint
        :readonly="addressDetailReadonly"
      />
    </v-col>
    <v-col cols="12" sm="12" md="6">
      <v-text-field
        v-model="event.event_place"
        variant="outlined"
        dense
        :label="$t('event_basic_info.place_name')"
        :hint="$t('event_basic_info.place_name_hint')"
        persistent-hint
      />
    </v-col>
    <v-col cols="12" sm="12" md="6">
      <v-text-field
        v-model="event.event_place_url"
        variant="outlined"
        dense
        :label="$t('event_basic_info.place_url')"
        :rules="[urlValidator]"
        :hint="$t('event_basic_info.place_url_hint')"
        persistent-hint
      />
    </v-col>
  </v-row>
  <div class="ma-4 text-subtitle-2">
    <span>{{ $t('event_basic_info.address_hint') }}</span>
  </div>
</template>
