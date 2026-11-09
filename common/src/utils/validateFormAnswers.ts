import { DateTime } from 'luxon'
import { isValidEmail, isValidPhone, normalizeEmailInput, normalizePhoneInput } from './contactFormat.js'
import { FORM_DATE_ANSWER_PATTERN, FORM_FIELD_LIMITS, type FormField, type FormOption } from '../schemas/formFields.js'
import type { FormAnswerSnapshot } from '../schemas/FormResponse.js'

export type FormAnswerInput = {
  field_id: string
  text_value?: string
  option_id?: string
  option_ids?: string[]
}

export type FormValidationIssue = {
  field_id?: string
  code:
    | 'required'
    | 'type'
    | 'unknown_field'
    | 'unknown_option'
    | 'too_long'
    | 'invalid_email'
    | 'invalid_phone'
    | 'invalid_date'
    | 'version_mismatch'
}

export type FormValidationResult =
  | { ok: true; answers: FormAnswerSnapshot[] }
  | { ok: false; issues: FormValidationIssue[] }

function isBlank(value: string | undefined): boolean {
  return value == null || value.trim() === ''
}

function visibleFields(fields: FormField[]): FormField[] {
  return fields.filter((field) => !field.hidden_for_new)
}

function visibleOptions(options: FormOption[]): FormOption[] {
  return options.filter((option) => !option.hidden_for_new)
}

function isValidDateString(value: string): boolean {
  if (!FORM_DATE_ANSWER_PATTERN.test(value)) {
    return false
  }
  const parsed = DateTime.fromISO(value, { zone: 'utc' })
  return parsed.isValid && parsed.toISODate() === value
}

function findAnswer(answers: FormAnswerInput[], fieldId: string): FormAnswerInput | undefined {
  return answers.find((answer) => answer.field_id === fieldId)
}

function hasMismatchedAnswerShape(field: FormField, answer: FormAnswerInput | undefined): boolean {
  if (answer == null) {
    return false
  }
  if (field.type === 'checkbox') {
    return answer.text_value != null || answer.option_id != null
  }
  if (field.type === 'radio' || field.type === 'select') {
    return answer.text_value != null || answer.option_ids != null
  }
  return answer.option_id != null || answer.option_ids != null
}

export function validateFormAnswers(params: {
  fields: FormField[]
  answers: FormAnswerInput[]
  definitionVersion: number
  expectedDefinitionVersion?: number
}): FormValidationResult {
  const issues: FormValidationIssue[] = []
  if (params.expectedDefinitionVersion != null && params.expectedDefinitionVersion !== params.definitionVersion) {
    issues.push({ code: 'version_mismatch' })
    return { ok: false, issues }
  }

  const knownIds = new Set(params.fields.map((field) => field.field_id))
  const seenAnswerIds = new Set<string>()
  for (const answer of params.answers) {
    if (seenAnswerIds.has(answer.field_id)) {
      issues.push({ field_id: answer.field_id, code: 'type' })
    } else {
      seenAnswerIds.add(answer.field_id)
    }
    if (!knownIds.has(answer.field_id)) {
      issues.push({ field_id: answer.field_id, code: 'unknown_field' })
    }
  }

  const snapshots: FormAnswerSnapshot[] = []
  for (const field of visibleFields(params.fields)) {
    const answer = findAnswer(params.answers, field.field_id)
    if (hasMismatchedAnswerShape(field, answer)) {
      issues.push({ field_id: field.field_id, code: 'type' })
      continue
    }
    if (field.type === 'checkbox' || field.type === 'radio' || field.type === 'select') {
      const options = visibleOptions(field.options)
      if (field.type === 'checkbox') {
        const optionIds = answer?.option_ids ?? []
        if (field.required && optionIds.length === 0) {
          issues.push({ field_id: field.field_id, code: 'required' })
          continue
        }
        if (optionIds.length === 0) {
          continue
        }
        if (new Set(optionIds).size !== optionIds.length) {
          issues.push({ field_id: field.field_id, code: 'type' })
          continue
        }
        const selected: FormOption[] = []
        for (const optionId of optionIds) {
          const option = options.find((item) => item.option_id === optionId)
          if (option == null) {
            issues.push({ field_id: field.field_id, code: 'unknown_option' })
          } else {
            selected.push(option)
          }
        }
        if (selected.length === optionIds.length) {
          snapshots.push({
            field_id: field.field_id,
            field_type: field.type,
            field_label: field.label,
            field_description: field.description,
            option_ids: selected.map((option) => option.option_id),
            option_labels: selected.map((option) => ({ option_id: option.option_id, label: option.label })),
          })
        }
        continue
      }

      const optionId = answer?.option_id
      if (field.required && isBlank(optionId)) {
        issues.push({ field_id: field.field_id, code: 'required' })
        continue
      }
      if (isBlank(optionId) || optionId == null) {
        continue
      }
      const option = options.find((item) => item.option_id === optionId)
      if (option == null) {
        issues.push({ field_id: field.field_id, code: 'unknown_option' })
        continue
      }
      snapshots.push({
        field_id: field.field_id,
        field_type: field.type,
        field_label: field.label,
        field_description: field.description,
        option_id: option.option_id,
        option_labels: [{ option_id: option.option_id, label: option.label }],
      })
      continue
    }

    const textValue = answer?.text_value
    if (field.required && isBlank(textValue)) {
      issues.push({ field_id: field.field_id, code: 'required' })
      continue
    }
    if (isBlank(textValue) || textValue == null) {
      continue
    }
    const normalized =
      field.type === 'phone'
        ? normalizePhoneInput(textValue)
        : field.type === 'email'
          ? normalizeEmailInput(textValue)
          : textValue.trim()
    const maxLength = field.type === 'textarea' ? FORM_FIELD_LIMITS.maxLongText : FORM_FIELD_LIMITS.maxShortText
    if (normalized.length > maxLength) {
      issues.push({ field_id: field.field_id, code: 'too_long' })
      continue
    }
    if (field.type === 'email' && !isValidEmail(normalized)) {
      issues.push({ field_id: field.field_id, code: 'invalid_email' })
      continue
    }
    if (field.type === 'phone' && !isValidPhone(normalized)) {
      issues.push({ field_id: field.field_id, code: 'invalid_phone' })
      continue
    }
    if (field.type === 'date' && !isValidDateString(normalized)) {
      issues.push({ field_id: field.field_id, code: 'invalid_date' })
      continue
    }
    snapshots.push({
      field_id: field.field_id,
      field_type: field.type,
      field_label: field.label,
      field_description: field.description,
      text_value: normalized,
    })
  }

  if (issues.length > 0) {
    return { ok: false, issues }
  }
  return { ok: true, answers: snapshots }
}

export function hasUnansweredRequiredField(fields: FormField[], answers: FormAnswerInput[]): boolean {
  for (const field of visibleFields(fields)) {
    if (!field.required) {
      continue
    }
    const answer = findAnswer(answers, field.field_id)
    if (field.type === 'checkbox') {
      if ((answer?.option_ids ?? []).length === 0) {
        return true
      }
      continue
    }
    if (field.type === 'radio' || field.type === 'select') {
      if (isBlank(answer?.option_id)) {
        return true
      }
      continue
    }
    if (isBlank(answer?.text_value)) {
      return true
    }
  }
  return false
}

export function formatFormAnswerDisplay(answer: FormAnswerSnapshot): string {
  if (answer.field_type === 'checkbox') {
    return (answer.option_labels ?? []).map((option) => option.label).join('、')
  }
  if (answer.field_type === 'radio' || answer.field_type === 'select') {
    return answer.option_labels?.[0]?.label ?? ''
  }
  return answer.text_value ?? ''
}

export function compactFormAnswerInput(answer: FormAnswerInput): FormAnswerInput {
  const input: FormAnswerInput = { field_id: answer.field_id }
  if (typeof answer.text_value === 'string') {
    input.text_value = answer.text_value
  }
  if (typeof answer.option_id === 'string' && answer.option_id !== '') {
    input.option_id = answer.option_id
  }
  if (answer.option_ids != null) {
    const optionIds = answer.option_ids.filter((id) => id !== '')
    if (optionIds.length > 0) {
      input.option_ids = optionIds
    }
  }
  return input
}

export function answersToInputs(answers: FormAnswerSnapshot[]): FormAnswerInput[] {
  return answers.map((answer) =>
    compactFormAnswerInput({
      field_id: answer.field_id,
      text_value: answer.text_value,
      option_id: answer.option_id,
      option_ids: answer.option_ids,
    }),
  )
}
