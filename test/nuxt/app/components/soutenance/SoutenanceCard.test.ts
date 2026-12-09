import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import SoutenanceCard from '~/components/soutenance/SoutenanceCard.vue'

describe('SoutenanceCard.vue', () => {
  function mountSoutenanceCard(props: {
    className: string
    alternance: boolean
    stages: number
    soutenances: number
  }) {
    return mount(SoutenanceCard, {
      props,
      global: {
        stubs: {
          UCard: {
            template: '<div><slot /></div>'
          },
          UProgress: {
            name: 'UProgress',
            props: ['modelValue', 'max'],
            template: '<progress :value="modelValue" :max="max" />'
          }
        }
      }
    })
  }

  it('displays the class details and singular or plural soutenance labels', async () => {
    const wrapper = mountSoutenanceCard({
      className: 'BUT Informatique',
      alternance: false,
      stages: 24,
      soutenances: 12
    })

    expect(wrapper.text()).toContain('BUT Informatique')
    expect(wrapper.text()).toContain('24 stagiaires')
    expect(wrapper.text()).toContain('12 soutenances planifiées')
    expect(wrapper.text()).not.toContain('alternance')

    await wrapper.setProps({ soutenances: 1 })
    expect(wrapper.text()).toContain('1 soutenance planifiée')
  })

  it('displays alternants and the alternance label', () => {
    const wrapper = mountSoutenanceCard({
      className: 'BUT Réseaux',
      alternance: true,
      stages: 20,
      soutenances: 5
    })

    expect(wrapper.text()).toContain('BUT Réseaux')
    expect(wrapper.text()).toContain('20 alternants')
    expect(wrapper.text()).not.toContain('20 stagiaires')
  })

  it('sets and updates the progress', async () => {
    const wrapper = mountSoutenanceCard({
      className: 'BUT Informatique',
      alternance: false,
      stages: 24,
      soutenances: 6
    })
    const progress = wrapper.findComponent({ name: 'UProgress' })

    expect(progress.props('modelValue')).toBe(0.25)
    expect(progress.props('max')).toBe(1)

    await wrapper.setProps({ soutenances: 12 })
    expect(progress.props('modelValue')).toBe(0.5)

    await wrapper.setProps({ stages: 0, soutenances: 0 })
    expect(progress.props('modelValue')).toBe(0)
  })
})
