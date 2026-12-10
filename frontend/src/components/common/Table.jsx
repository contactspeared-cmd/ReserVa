import React, { useMemo, useState } from 'react';
import { usePaged } from '../../hooks/usePaged';
import { Icon } from './Icon';
import { Skeleton } from './Skeleton';

function compare(a, b) {
  if (a === b) return 0;
  if (a === null || a === undefined || a === '') return 1;
  if (b === null || b === undefined || b === '') return -1;
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  if (a instanceof Date || b instanceof Date) return new Date(a) - new Date(b);
  return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' });
}

/**
 * Data table.
 * - columns: [{ key, header, render?, sortable?, sortValue?(row), className?, align? }]
 * - Sorting is client-side unless `onSortChange` is given (then `sort` is controlled).
 * - `selectable` adds checkboxes; selection is controlled via selectedKeys/onSelectionChange.
 * - `pageSize` pages rows that are all loaded already (after sorting).
 * - On phones rows become cards (labels from `header`), unless cardsOnMobile={false}.
 */
export function Table({
  columns,
  data,
  keyExtractor,
  emptyMessage = 'Nothing matches these filters.',
  empty,
  isLoading = false,
  onRowClick,
  className = '',
  sort: controlledSort,
  onSortChange,
  defaultSort = null,
  selectable = false,
  selectedKeys = [],
  onSelectionChange,
  isRowSelectable = () => true,
  cardsOnMobile = true,
  maxHeight,
  caption,
  pageSize,
  noun,
}) {
  const [localSort, setLocalSort] = useState(defaultSort);
  const sort = onSortChange ? controlledSort : localSort;

  const sortedRows = useMemo(() => {
    if (!sort || onSortChange) return data;
    const col = columns.find((c) => c.key === sort.key);
    if (!col) return data;
    const get = col.sortValue || ((row) => row[col.key]);
    const sorted = [...data].sort((a, b) => compare(get(a), get(b)));
    return sort.dir === 'desc' ? sorted.reverse() : sorted;
  }, [data, sort, columns, onSortChange]);
  const paged = usePaged(sortedRows, pageSize || Infinity, noun, `${sort?.key}:${sort?.dir}`);
  const rows = pageSize ? paged.visible : sortedRows;

  const toggleSort = (key) => {
    const next = !sort || sort.key !== key ? { key, dir: 'asc' } : sort.dir === 'asc' ? { key, dir: 'desc' } : null;
    if (onSortChange) onSortChange(next);
    else setLocalSort(next);
  };

  const selectableRows = selectable ? rows.filter(isRowSelectable) : [];
  const selectedSet = new Set(selectedKeys);
  const allSelected = selectableRows.length > 0 && selectableRows.every((r) => selectedSet.has(keyExtractor(r)));
  const someSelected = selectableRows.some((r) => selectedSet.has(keyExtractor(r)));

  const toggleAll = () => {
    if (allSelected) onSelectionChange?.([]);
    else onSelectionChange?.(selectableRows.map(keyExtractor));
  };
  const toggleOne = (key) => {
    onSelectionChange?.(selectedSet.has(key) ? selectedKeys.filter((k) => k !== key) : [...selectedKeys, key]);
  };

  const colCount = columns.length + (selectable ? 1 : 0);
  const labelOf = (col) => (typeof col.header === 'string' ? col.header : col.label || '');

  const table = (
    <div
      className={`res-table-wrap ${cardsOnMobile ? 'res-table-wrap--cards' : ''} ${className}`.trim()}
      style={maxHeight ? { '--table-max-height': maxHeight } : undefined}
    >
      <table className="res-table" aria-busy={isLoading || undefined}>
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead>
          <tr>
            {selectable && (
              <th className="res-table__select" scope="col">
                <input
                  type="checkbox"
                  className="res-checkbox-input"
                  aria-label="Select all rows on this page"
                  checked={allSelected}
                  ref={(el) => {
                    if (el) el.indeterminate = !allSelected && someSelected;
                  }}
                  onChange={toggleAll}
                  disabled={selectableRows.length === 0}
                />
              </th>
            )}
            {columns.map((col) => {
              const active = sort?.key === col.key;
              const ariaSort = active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : col.sortable ? 'none' : undefined;
              return (
                <th key={col.key} scope="col" className={col.className} aria-sort={ariaSort} style={col.align ? { textAlign: col.align } : undefined}>
                  {col.sortable ? (
                    <button type="button" className="res-table__sort" data-active={active} onClick={() => toggleSort(col.key)}>
                      {col.header}
                      <Icon name={active ? (sort.dir === 'asc' ? 'sortUp' : 'sortDown') : 'sort'} size={13} />
                    </button>
                  ) : (
                    col.header
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {isLoading ? (
            Array.from({ length: 5 }).map((_, i) => (
              <tr key={`sk-${i}`}>
                {Array.from({ length: colCount }).map((__, j) => (
                  <td key={j} data-label="">
                    <Skeleton height="14px" width={j === 0 ? '70%' : '50%'} />
                  </td>
                ))}
              </tr>
            ))
          ) : rows.length === 0 ? (
            <tr>
              <td colSpan={colCount} className="res-table__empty" data-label="">
                {empty || <p className="res-text-muted" style={{ textAlign: 'center' }}>{emptyMessage}</p>}
              </td>
            </tr>
          ) : (
            rows.map((row, idx) => {
              const key = keyExtractor(row);
              const canSelect = selectable && isRowSelectable(row);
              return (
                <tr
                  key={key}
                  data-clickable={onRowClick ? 'true' : undefined}
                  aria-selected={selectable ? selectedSet.has(key) : undefined}
                  onClick={onRowClick ? (e) => {
                    if (e.target.closest('button, a, input, select, label')) return;
                    onRowClick(row);
                  } : undefined}
                >
                  {selectable && (
                    <td className="res-table__select" data-label="">
                      <input
                        type="checkbox"
                        aria-label="Select row"
                        checked={selectedSet.has(key)}
                        disabled={!canSelect}
                        onChange={() => toggleOne(key)}
                      />
                    </td>
                  )}
                  {columns.map((col) => (
                    <td key={col.key} className={col.className} data-label={labelOf(col)} style={col.align ? { textAlign: col.align } : undefined}>
                      {col.render ? col.render(row, idx) : row[col.key]}
                    </td>
                  ))}
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
  if (!pageSize || !paged.pager) return table;
  return (
    <>
      {table}
      {paged.pager}
    </>
  );
}
