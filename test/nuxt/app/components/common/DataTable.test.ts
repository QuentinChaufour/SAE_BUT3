import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import DataTable from '~/components/common/DataTable.vue'

describe('DataTable.vue', () => {
  it('keeps the pagination control and table on the same page', async () => {
    const wrapper = mount(DataTable, {
      props: {
        data: Array.from({ length: 20 }, (_, index) => ({ name: `Student ${index + 1}` })),
        columns: [{ accessorKey: 'name', header: 'Nom' }]
      },
      global: {
        stubs: {
          UTable: {
            name: 'UTable',
            props: ['data', 'columns', 'pagination', 'paginationOptions', 'empty'],
            emits: ['update:pagination', 'update:sorting'],
            template: '<div />'
          },
          UPagination: {
            name: 'UPagination',
            props: ['page', 'itemsPerPage', 'total'],
            emits: ['update:page'],
            template: '<button @click="$emit(\'update:page\', page + 1)">Next</button>'
          }
        }
      }
    })

    await wrapper.find('button').trigger('click')

    expect(wrapper.findComponent({ name: 'UPagination' }).props('page')).toBe(2)
    expect(wrapper.findComponent({ name: 'UTable' }).props('pagination')).toEqual({
      pageIndex: 1,
      pageSize: 10
    })
  })
})
