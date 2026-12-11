import type { ReactNode } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { cn } from '../lib/cn';
import { Skeleton } from './Skeleton';

export interface TableColumn<T> {
  key: string;
  header: string;
  sortKey?: string;
  align?: 'left' | 'right';
  widthClass?: string;
  render: (row: T) => ReactNode;
}

export interface TableProps<T> {
  columns: TableColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  isLoading?: boolean;
  skeletonRows?: number;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
  onSort?: (sortKey: string) => void;
  selectable?: boolean;
  selectedIds?: Set<string>;
  onToggleRow?: (id: string) => void;
  onToggleAll?: () => void;
  onRowClick?: (row: T) => void;
  emptyState?: ReactNode;
}

export function Table<T>({
  columns,
  rows,
  rowKey,
  isLoading = false,
  skeletonRows = 6,
  sortBy,
  sortDir,
  onSort,
  selectable = false,
  selectedIds,
  onToggleRow,
  onToggleAll,
  onRowClick,
  emptyState,
}: TableProps<T>) {
  if (!isLoading && rows.length === 0 && emptyState) {
    return <>{emptyState}</>;
  }

  const allSelected =
    selectable &&
    rows.length > 0 &&
    selectedIds !== undefined &&
    rows.every((r) => selectedIds.has(rowKey(r)));

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322]">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-[#0A0F1D]">
            {selectable && (
              <th className="w-11 px-4 py-3">
                <input
                  type="checkbox"
                  aria-label="Select all rows on current page"
                  checked={Boolean(allSelected)}
                  onChange={() => onToggleAll?.()}
                  className="h-4 w-4 rounded border-slate-300 dark:border-slate-700 accent-blue-600 cursor-pointer"
                />
              </th>
            )}
            {columns.map((col) => {
              const isSorted = col.sortKey && sortBy === col.sortKey;
              return (
                <th
                  key={col.key}
                  className={cn(
                    'px-4 py-3 text-xs font-semibold text-slate-600 dark:text-slate-400 whitespace-nowrap',
                    col.align === 'right' && 'text-right',
                    col.widthClass
                  )}
                >
                  {col.sortKey && onSort ? (
                    <button
                      type="button"
                      onClick={() => onSort(col.sortKey!)}
                      className={cn(
                        'inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer',
                        col.align === 'right' && 'flex-row-reverse'
                      )}
                    >
                      <span>{col.header}</span>
                      {isSorted ? (
                        sortDir === 'asc' ? (
                          <ArrowUp className="h-3.5 w-3.5 text-blue-600 dark:text-cyan-400" />
                        ) : (
                          <ArrowDown className="h-3.5 w-3.5 text-blue-600 dark:text-cyan-400" />
                        )
                      ) : (
                        <ArrowUpDown className="h-3.5 w-3.5 opacity-40" />
                      )}
                    </button>
                  ) : (
                    col.header
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800/80">
          {isLoading
            ? Array.from({ length: skeletonRows }).map((_, idx) => (
                <tr key={`skeleton-${idx}`} className="h-12">
                  {selectable && (
                    <td className="px-4 py-3">
                      <Skeleton className="h-4 w-4" />
                    </td>
                  )}
                  {columns.map((col) => (
                    <td key={col.key} className="px-4 py-3">
                      <Skeleton className="h-4 w-24" />
                    </td>
                  ))}
                </tr>
              ))
            : rows.map((row) => {
                const id = rowKey(row);
                const checked = selectedIds?.has(id) ?? false;
                return (
                  <tr
                    key={id}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    className={cn(
                      'h-12 text-sm text-slate-800 dark:text-slate-200 transition-colors',
                      onRowClick &&
                        'cursor-pointer hover:bg-slate-50 dark:hover:bg-[#131C31]',
                      checked && 'bg-blue-50/70 dark:bg-blue-950/30'
                    )}
                  >
                    {selectable && (
                      <td
                        className="px-4 py-2.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          aria-label={`Select row ${id}`}
                          checked={checked}
                          onChange={() => onToggleRow?.(id)}
                          className="h-4 w-4 rounded border-slate-300 dark:border-slate-700 accent-blue-600 cursor-pointer"
                        />
                      </td>
                    )}
                    {columns.map((col) => (
                      <td
                        key={col.key}
                        className={cn(
                          'px-4 py-2.5 whitespace-nowrap',
                          col.align === 'right' && 'text-right'
                        )}
                      >
                        {col.render(row)}
                      </td>
                    ))}
                  </tr>
                );
              })}
        </tbody>
      </table>
    </div>
  );
}
