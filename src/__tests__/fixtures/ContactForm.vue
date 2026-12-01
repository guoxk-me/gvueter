<script setup lang="ts">
import { useForm } from '@tanstack/vue-form'
import { z } from 'zod'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'

const emit = defineEmits<{ submit: [contacts: z.output<typeof contactSchema>] }>()
const contactSchema = z.object({
  contacts: z.array(z.object({ name: z.string().trim().min(1, 'Enter a name') })),
})
const form = useForm({
  defaultValues: { contacts: [{ name: 'Bob' }, { name: '' }] },
  validators: { onChange: contactSchema },
  // AI modified: submit the schema output so transformations reach the consumer.
  onSubmit: ({ value }) => emit('submit', contactSchema.parse(value)),
})
</script>

<template>
  <form @submit.prevent="form.handleSubmit()">
    <form.Field v-slot="{ state: contacts }" name="contacts" mode="array">
      <form.Field
        v-for="(_, index) in contacts.value"
        :key="index"
        v-slot="{ field, state }"
        :name="`contacts[${index}].name`"
      >
        <Field>
          <FieldLabel :for="field.name">
            Contact {{ index + 1 }} name
          </FieldLabel>
          <Input
            :id="field.name"
            :name="field.name"
            :model-value="state.value"
            :aria-invalid="!state.meta.isValid"
            :aria-describedby="state.meta.isValid ? undefined : `${field.name}-error`"
            @update:model-value="field.handleChange(String($event))"
            @blur="field.handleBlur()"
          />
          <FieldError :id="`${field.name}-error`" :errors="state.meta.errors" />
        </Field>
      </form.Field>
    </form.Field>
    <button type="submit">
      Save
    </button>
  </form>
</template>
