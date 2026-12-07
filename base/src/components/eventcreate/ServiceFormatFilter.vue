<script setup lang="ts">
import { SERVICE_FORMAT_VALUES, type ServiceFormatType } from '@shokujii/common/schemas/PartnerServiceFormat.js'

/** 業態のフィルタ（15 §4.2）。ステップ 1 と 2 の両方で変えられる */
const filter = defineModel<ServiceFormatType[]>({ required: true })
</script>

<template>
  <div>
    <div class="text-subtitle-1">{{ $t('service_format.filter_label') }}</div>
    <div class="d-flex flex-wrap ga-4">
      <v-checkbox
        v-for="type in SERVICE_FORMAT_VALUES"
        :key="type"
        v-model="filter"
        :value="type"
        :label="$t(`service_format.types.${type}`)"
        color="primary"
        density="compact"
        hide-details
      />
    </div>
  </div>
</template>
