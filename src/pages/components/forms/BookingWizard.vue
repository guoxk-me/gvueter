<script setup lang="ts">
import { computed } from 'vue';
import { z } from 'zod';
import { FormWizard, type DateTimeRangeValue, type FormField } from '@/components/form';
import { Button } from '@/components/ui/button';
import { useAppI18n } from '@/locales';

interface Booking {
  subject: string;
  room: string[];
  period: DateTimeRangeValue;
}
const { t } = useAppI18n();
const initial: Booking = { subject: '', room: [], period: { start: null, end: null } };
const steps = computed(
  () =>
    [
      { label: t('pages.forms.booking.request'), fields: ['subject'] },
      { label: t('pages.forms.booking.schedule'), fields: ['room', 'period'] },
      { label: t('pages.forms.booking.review'), fields: [] },
    ] as const,
);
const locations = computed(() => [
  {
    value: 'east',
    label: t('pages.forms.booking.east'),
    children: [
      { value: 'meeting', label: t('pages.forms.booking.meeting') },
      { value: 'training', label: t('pages.forms.booking.training') },
    ],
  },
  {
    value: 'west',
    label: t('pages.forms.booking.west'),
    children: [{ value: 'meeting', label: t('pages.forms.booking.meeting') }],
  },
]);
const fields = computed(() => {
  const subject = {
    name: 'subject',
    label: t('pages.forms.booking.subject'),
    control: 'input',
    rule: z.string().trim().min(1, t('pages.forms.booking.required')),
  } as const;
  const schedule = [
    {
      name: 'room',
      label: t('pages.forms.booking.room'),
      control: 'cascader',
      props: { nodes: locations.value },
      rule: z.array(z.string()).min(2, t('pages.forms.booking.required')),
    },
    {
      name: 'period',
      label: t('pages.forms.booking.period'),
      control: 'datetime-range',
      rule: z
        .object({ start: z.string().nullable(), end: z.string().nullable() })
        .refine((period) => !!period.start && !!period.end, t('pages.forms.booking.required')),
    },
  ] as const;
  return [subject, ...schedule] as const satisfies readonly FormField<Booking>[];
});
function roomLabel(path: readonly string[]) {
  const [site, room] = path;
  const location = locations.value.find((entry) => entry.value === site);
  return [location?.label, location?.children.find((entry) => entry.value === room)?.label]
    .filter(Boolean)
    .join(' / ');
}
// AI modified: the example supplies the booking summary and completion UI to the shared wizard.
</script>
<template>
  <FormWizard
    data-slot="booking-wizard"
    :title="t('pages.forms.booking.title')"
    :initial-values="initial"
    :steps="steps"
    :fields="fields"
    :submit="(booking) => booking"
    :finish-label="t('pages.forms.booking.confirm')"
  >
    <template #summary="{ step, values }">
      <dl
        v-if="step === 2 && values"
        class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 wrap-anywhere text-sm"
      >
        <dt>{{ t('pages.forms.booking.subject') }}</dt>
        <dd>{{ values.subject }}</dd>
        <dt>{{ t('pages.forms.booking.room') }}</dt>
        <dd>{{ roomLabel(values.room) }}</dd>
        <dt>{{ t('pages.forms.booking.period') }}</dt>
        <dd>{{ values.period.start }} — {{ values.period.end }}</dd>
      </dl>
    </template>
    <template #complete="{ values, restart }">
      <p role="status">{{ t('pages.forms.booking.submitted', { subject: values.subject }) }}</p>
      <Button type="button" variant="outline" @click="restart">{{
        t('pages.forms.booking.restart')
      }}</Button>
    </template>
  </FormWizard>
</template>
