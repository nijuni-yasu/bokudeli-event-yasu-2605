<script setup lang="ts">
import FormLinkedText from '@shokujii/base/components/forms/FormLinkedText.vue'
import type { FormField } from '@shokujii/common/schemas/formFields.js'
import type { FormAnswerInput, FormValidationIssue } from '@shokujii/common/utils/validateFormAnswers.js'

const props = withDefaults(
  defineProps<{
    fields: FormField[]
    modelValue: FormAnswerInput[]
    disabled?: boolean
    issues?: FormValidationIssue[]
  }>(),
  {
    disabled: false,
    issues: () => [],
  },
)

const emit = defineEmits<{
  'update:modelValue': [value: FormAnswerInput[]]
  'update:issues': [value: FormValidationIssue[]]
}>()

const { t: $t } = useI18n()

const issueMessage = (fieldId: string): string => {
  const issue = props.issues.find((item) => item.field_id === fieldId)
  if (issue == null) {
    return ''
  }
  return $t(`manage.forms.issues.${issue.code}`)
}

const answerFor = (fieldId: string): FormAnswerInput => {
  return props.modelValue.find((answer) => answer.field_id === fieldId) ?? { field_id: fieldId }
}

const upsert = (next: FormAnswerInput) => {
  const rest = props.modelValue.filter((answer) => answer.field_id !== next.field_id)
  emit('update:modelValue', [...rest, next])
  // 直した設問の古いエラーを残さない（再検証は送信時）
  if (props.issues.some((issue) => issue.field_id === next.field_id)) {
    emit(
      'update:issues',
      props.issues.filter((issue) => issue.field_id !== next.field_id),
    )
  }
}

const setText = (fieldId: string, textValue: string) => {
  upsert({ field_id: fieldId, text_value: textValue })
}

const setOption = (fieldId: string, optionId: string) => {
  if (optionId === '') {
    upsert({ field_id: fieldId })
    return
  }
  upsert({ field_id: fieldId, option_id: optionId })
}

const setOptions = (fieldId: string, optionIds: string[]) => {
  upsert({ field_id: fieldId, option_ids: optionIds })
}

const isOptionChecked = (fieldId: string, optionId: string): boolean => {
  return (answerFor(fieldId).option_ids ?? []).includes(optionId)
}

const toggleOption = (fieldId: string, optionId: string, checked: boolean) => {
  const current = answerFor(fieldId).option_ids ?? []
  const next = checked
    ? current.includes(optionId)
      ? current
      : [...current, optionId]
    : current.filter((id) => id !== optionId)
  setOptions(fieldId, next)
}

const textInputType = (type: FormField['type']): string => (type === 'phone' ? 'tel' : type)

/** 主催者が説明を書かなくても入力形式が伝わるよう、メール・電話番号には入力例を出す */
const textInputPlaceholder = (type: FormField['type']): string | undefined => {
  if (type === 'email') return $t('manage.forms.answer_placeholder.email')
  if (type === 'phone') return $t('manage.forms.answer_placeholder.phone')
  return undefined
}

const textInputAutocomplete = (type: FormField['type']): string | undefined => {
  if (type === 'email') return 'email'
  if (type === 'phone') return 'tel'
  return undefined
}

const visibleOptions = (field: FormField) => {
  if (field.type !== 'checkbox' && field.type !== 'radio' && field.type !== 'select') {
    return []
  }
  return field.options.filter((option) => !option.hidden_for_new)
}

const canClearSelection = (field: FormField): boolean => {
  if (field.required || (field.type !== 'radio' && field.type !== 'select')) {
    return false
  }
  const optionId = answerFor(field.field_id).option_id
  return optionId != null && optionId !== ''
}
</script>

<template>
  <div class="d-flex flex-column ga-4">
    <v-sheet
      v-for="(field, index) in fields"
      :key="field.field_id"
      border
      rounded="lg"
      class="pa-4 pa-sm-5 form-answer"
    >
      <div class="d-flex align-center ga-2 mb-3">
        <span class="text-caption text-medium-emphasis">{{
          $t('manage.forms.question_number', { number: index + 1 })
        }}</span>
        <v-chip v-if="field.required" color="error" size="x-small" variant="tonal">{{
          $t('manage.forms.field_required')
        }}</v-chip>
        <span v-else class="text-caption text-medium-emphasis">{{ $t('manage.forms.field_optional') }}</span>
        <v-btn
          v-if="canClearSelection(field)"
          variant="text"
          size="small"
          class="ms-auto"
          :disabled="disabled"
          @click="setOption(field.field_id, '')"
        >
          {{ $t('manage.forms.clear_selection') }}
        </v-btn>
      </div>
      <div class="form-answer-label mb-2 form-answer-copy">{{ field.label }}</div>
      <div v-if="field.description !== ''" class="text-body-2 text-medium-emphasis mb-4 form-answer-copy">
        <FormLinkedText :text="field.description" />
      </div>
      <v-text-field
        v-if="field.type === 'text' || field.type === 'email' || field.type === 'phone' || field.type === 'date'"
        :model-value="answerFor(field.field_id).text_value ?? ''"
        :type="textInputType(field.type)"
        :placeholder="textInputPlaceholder(field.type)"
        :autocomplete="textInputAutocomplete(field.type)"
        :inputmode="field.type === 'phone' ? 'tel' : undefined"
        :disabled="disabled"
        :error-messages="issueMessage(field.field_id)"
        hide-details="auto"
        variant="outlined"
        @update:model-value="setText(field.field_id, String($event ?? ''))"
      />
      <v-textarea
        v-else-if="field.type === 'textarea'"
        :model-value="answerFor(field.field_id).text_value ?? ''"
        :disabled="disabled"
        :error-messages="issueMessage(field.field_id)"
        hide-details="auto"
        variant="outlined"
        rows="4"
        auto-grow
        @update:model-value="setText(field.field_id, String($event ?? ''))"
      />
      <v-radio-group
        v-else-if="field.type === 'radio'"
        :model-value="answerFor(field.field_id).option_id ?? ''"
        :disabled="disabled"
        :error-messages="issueMessage(field.field_id)"
        hide-details="auto"
        @update:model-value="setOption(field.field_id, String($event ?? ''))"
      >
        <v-radio
          v-for="option in visibleOptions(field)"
          :key="option.option_id"
          :label="option.label"
          :value="option.option_id"
        />
      </v-radio-group>
      <v-select
        v-else-if="field.type === 'select'"
        :model-value="answerFor(field.field_id).option_id ?? null"
        :items="visibleOptions(field)"
        item-title="label"
        item-value="option_id"
        :placeholder="$t('manage.forms.answer_placeholder.select')"
        :menu-props="{ contentClass: 'form-answer-options' }"
        :disabled="disabled"
        :error-messages="issueMessage(field.field_id)"
        hide-details="auto"
        variant="outlined"
        @update:model-value="setOption(field.field_id, String($event ?? ''))"
      />
      <div v-else-if="field.type === 'checkbox'">
        <v-checkbox
          v-for="option in visibleOptions(field)"
          :key="option.option_id"
          :model-value="isOptionChecked(field.field_id, option.option_id)"
          :label="option.label"
          :disabled="disabled"
          hide-details
          @update:model-value="toggleOption(field.field_id, option.option_id, $event === true)"
        />
        <div v-if="issueMessage(field.field_id) !== ''" class="text-error text-caption">
          {{ issueMessage(field.field_id) }}
        </div>
      </div>
    </v-sheet>
  </div>
</template>

<style scoped>
.form-answer {
  min-width: 0;
}
.form-answer-copy {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.form-answer-label {
  color: rgb(var(--v-theme-on-background));
  font-size: 1rem;
  font-weight: 500;
  line-height: 1.5;
}
.form-answer :deep(.v-label) {
  white-space: normal;
  overflow-wrap: anywhere;
}
.form-answer :deep(.v-select__selection) {
  min-width: 0;
}
.form-answer :deep(.v-checkbox) {
  margin-inline: 0;
}
.form-answer :deep(.v-checkbox .v-selection-control) {
  min-height: 40px;
}
.form-answer :deep(.v-checkbox .v-label) {
  opacity: 1;
}
:global(.form-answer-options .v-list-item-title) {
  white-space: normal;
  overflow-wrap: anywhere;
}
</style>
