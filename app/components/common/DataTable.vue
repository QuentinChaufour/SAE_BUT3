<script setup lang="ts" generic="T extends Record<string, unknown>">
import type { TableColumn, TableRow } from '@nuxt/ui'
import { getPaginationRowModel, type Column, type SortingState, type RowPinningState, type Row, type TableMeta  } from '@tanstack/vue-table'
import { getSortableAscDescHeader } from '~/utils/table'

const props = withDefaults(defineProps<{
  data?: T[] | null
  columns: TableColumn<T>[]
  sortable?: boolean
  searchFields?: (row: T) => (string | null | undefined)[]
  searchPlaceholder?: string
  pageSize?: number
  emptyText?: string
  selectable?: boolean
  pinned?: number[]
}>(), {
  data: undefined,
  sortable: false,
  searchFields: undefined,
  searchPlaceholder: 'Rechercher...',
  pageSize: 10,
  emptyText: 'Aucune donnée disponible.',
  selectable: false,
  pinned: undefined
})

const emits = defineEmits<{
  selected: [row: T]
  pinned: [row: T]
  unpinned: [row: T]
}>()

const table = useTemplateRef('table')
const pagination = ref({ pageIndex: 0, pageSize: props.pageSize })
const sorting = ref<SortingState>([])
const rowPinned = ref<RowPinningState>({
  top: props.pinned?.map(row => `${row}`) ?? [],
  bottom: []
})

watch(rowPinned, (newState, oldState) => {
  
  if(!newState || !oldState) return

  const oldIds = new Set([
    ...(oldState.top ?? []),
    ...(oldState.bottom ?? [])
  ])
  const newIds = new Set([
    ...(newState.top ?? []),
    ...(newState.bottom ?? [])
  ])

  const added = [...newIds].filter(id => !oldIds.has(id))
  const deleted = [...oldIds].filter(id => !newIds.has(id))

  const pinnedRowsAdded = added.map((rowId) => {
    const row = table.value?.tableApi?.getRow(rowId)
    return row?.original
  })?.filter((row): row is T => row !== undefined)

  const pinnedRowsDeleted = deleted.map((rowId) => {
    const row = table.value?.tableApi?.getRow(rowId)
    return row?.original
  })?.filter((row): row is T => row !== undefined)

  if(!pinnedRowsAdded && !pinnedRowsDeleted) return

  for(const row of pinnedRowsAdded || []) {
    emits('pinned', row)
  }

  for(const row of pinnedRowsDeleted || []) {
    emits('unpinned', row)
  }

}, { deep: true })

const search = ref('')
const filteredData = computed(() => {
  const rows = props.data ?? []
  const getFields = props.searchFields
  const searchTerms = search.value.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean)
  if (!getFields || !searchTerms.length) return rows

  return rows.filter((row) => {
    const searchString = getFields(row)
      .filter(Boolean)
      .map(value => value!.toLocaleLowerCase())
      .join(' ')

    return searchTerms.every(term => searchString.includes(term))
  })
})

const tableColumns = computed<TableColumn<T>[]>(() => {
  return props.columns.map((col) => {
    let updatedColumn: TableColumn<T> = { ...col }

    if (col.id === 'action') {
      updatedColumn = {
        ...updatedColumn,
        meta: {
          ...updatedColumn.meta,
          class: { td: 'text-right' }
        }
      }
    }

    if (props.sortable && typeof updatedColumn.header === 'string' && updatedColumn.enableSorting !== false) {
      const label = updatedColumn.header
      updatedColumn.header = ({ column }: { column: Column<T> }) => getSortableAscDescHeader(column, label)
    }

    return updatedColumn
  })
})

const tableMeta: TableMeta<T> = {
  class: {
    tr: (row: Row<T>) =>
      row.getIsPinned()
        ? 'bg-primary/5 border-l-2 border-primary'
        : ''
  }
}

/**
 * Gestion de la sélection d'une ligne dans le tableau.
 * @param _e L'événement de sélection (non utilisé).
 * @param row La ligne sélectionnée du tableau.
 */
function rowSelected(_e: Event, row: TableRow<T>) {
  emits('selected', row.original)
}
</script>

<template>
  <div class="flex flex-col flex-1 w-full">
    <div
      v-if="searchFields"
      class="flex px-0 py-3.5 border-b border-accented"
    >
      <UInput
        v-model="search"
        class="w-full"
        :placeholder="searchPlaceholder"
      />
    </div>
    <!-- eslint-disable vue/no-parsing-error -->
    <UTable
      ref="table"
      v-model:row-pinning="rowPinned"
      v-model:sorting="sorting"
      v-model:pagination="pagination"
      :data="filteredData"
      :columns="tableColumns"
      :pagination-options="{
        getPaginationRowModel: getPaginationRowModel()
      }"
      :row-pinning-options="{
        keepPinnedRows: false
      }"
      :empty="emptyText"
      class="flex-1"
      :meta="tableMeta"
      @[props.selectable&&'select']="rowSelected"
    >
      <template
        v-for="(_, name) in $slots"
        #[name]="slotProps"
      >
        <slot
          :name="name"
          v-bind="slotProps"
        />
      </template>
    </UTable>

    <div class="flex items-center justify-between border-t border-default pt-4 px-4">
      <span class="text-sm text-muted">
        {{ filteredData.length }} élément{{ filteredData.length > 1 ? 's' : '' }}
      </span>
      <UPagination
        :page="(table?.tableApi?.getState().pagination.pageIndex || 0) + 1"
        :items-per-page="table?.tableApi?.getState().pagination.pageSize"
        :total="table?.tableApi?.getFilteredRowModel().rows.length"
        @update:page="(p: number) => table?.tableApi?.setPageIndex(p - 1)"
      />
    </div>
  </div>
</template>
