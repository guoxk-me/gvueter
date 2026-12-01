import { mount } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import ContactForm from './fixtures/ContactForm.vue'

it('associates an error with its contact and submits the corrected schema output', async () => {
  const wrapper = mount(ContactForm)
  try {
    const form = wrapper.get('form')
    const firstName = wrapper.get('input[name="contacts[0].name"]')
    const secondName = wrapper.get('input[name="contacts[1].name"]')
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    expect(wrapper.get('label[for="contacts[1].name"]').attributes('for')).toBe(secondName.attributes('id'))

    await form.trigger('submit')
    await vi.waitFor(() => expect(wrapper.get('[role="alert"]').text()).toBe('Enter a name'))
    expect(secondName.attributes('aria-invalid')).toBe('true')
    expect(secondName.attributes('aria-describedby')).toBe(wrapper.get('[role="alert"]').attributes('id'))
    expect(firstName.attributes('aria-invalid')).toBe('false')
    expect(wrapper.emitted('submit')).toBeUndefined()

    await secondName.setValue('  Alice  ')
    await vi.waitFor(() => expect(wrapper.find('[role="alert"]').exists()).toBe(false))
    expect(secondName.attributes('aria-describedby')).toBeUndefined()
    expect(secondName.attributes('aria-invalid')).toBe('false')

    await form.trigger('submit')
    await vi.waitFor(() => expect(wrapper.emitted('submit')).toEqual([
      [{ contacts: [{ name: 'Bob' }, { name: 'Alice' }] }],
    ]))
  }
  finally {
    wrapper.unmount()
  }
})
