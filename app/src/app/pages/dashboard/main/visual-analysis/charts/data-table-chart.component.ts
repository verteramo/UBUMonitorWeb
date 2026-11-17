/*
 * Este fichero forma parte de UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

export interface LogTableRow {
  id: number | string;
  timestamp: number;
  dateFormatted: string;
  userName: string;
  component: string;
  event: string;
  section: string;
  courseModule: string;
  origin: string;
  ip: string;
}

type LogColumnKey =
  | 'dateFormatted'
  | 'userName'
  | 'component'
  | 'event'
  | 'section'
  | 'courseModule'
  | 'origin'
  | 'ip';

interface ColumnDef {
  key: LogColumnKey;
  label: string;
}

const COLUMNS: ColumnDef[] = [
  { key: 'dateFormatted', label: 'Fecha y hora' },
  { key: 'userName', label: 'Nombre' },
  { key: 'component', label: 'Componente' },
  { key: 'event', label: 'Evento' },
  { key: 'section', label: 'Sección' },
  { key: 'courseModule', label: 'Módulo del curso' },
  { key: 'origin', label: 'Origen' },
  { key: 'ip', label: 'Dirección IP' },
];

type ColumnFilters = Record<LogColumnKey, string>;

const EMPTY_FILTERS: ColumnFilters = {
  dateFormatted: '',
  userName: '',
  component: '',
  event: '',
  section: '',
  courseModule: '',
  origin: '',
  ip: '',
};

@Component({
  selector: 'app-data-table-chart',
  standalone: true,
  imports: [MatIconModule],
  template: `
    @if (rows().length > 0) {
      <div class="table-wrapper">
        <table class="logs-table">
          <thead>
            <tr class="header-row">
              @for (col of columns; track col.key) {
                <th class="sortable" (click)="toggleSort(col.key)">
                  <span class="th-content">
                    <span>{{ col.label }}</span>
                    @if (sortKey() === col.key) {
                      <mat-icon>{{
                        sortDir() === 'asc' ? 'arrow_upward' : 'arrow_downward'
                      }}</mat-icon>
                    } @else {
                      <mat-icon class="inactive-sort">unfold_more</mat-icon>
                    }
                  </span>
                </th>
              }
            </tr>

            <tr class="filter-row">
              @for (col of columns; track col.key) {
                <th>
                  <input
                    type="text"
                    class="filter-input"
                    placeholder="Filtra..."
                    [value]="filters()[col.key]"
                    (input)="updateFilter(col.key, $any($event.target).value)"
                  />
                </th>
              }
            </tr>

            <tr class="count-row">
              <td class="count-cell">{{ filteredAndSortedRows().length }}</td>
              <td [attr.colspan]="columns.length - 1" class="count-meta">
                @if (hasActiveFilters()) {
                  <span>de {{ rows().length }} registros</span>
                  <button type="button" class="clear-btn" (click)="clearFilters()">
                    Limpiar filtros
                  </button>
                }
              </td>
            </tr>
          </thead>

          <tbody>
            @for (row of filteredAndSortedRows(); track row.id) {
              <tr>
                <td>{{ row.dateFormatted }}</td>
                <td>{{ row.userName }}</td>
                <td>{{ row.component }}</td>
                <td>{{ row.event }}</td>
                <td>{{ row.section }}</td>
                <td>{{ row.courseModule }}</td>
                <td>{{ row.origin }}</td>
                <td class="mono-cell">{{ row.ip }}</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    } @else {
      <div class="empty-state">{{ emptyMessage() }}</div>
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      flex: 1;
      min-width: 0;
      min-height: 0;
      overflow: hidden;
    }

    .table-wrapper {
      flex: 1;
      overflow: auto;
      border: 1px solid var(--mat-sys-outline-variant);
      border-radius: 6px;
      background-color: var(--mat-sys-surface);
    }

    .logs-table {
      width: 100%;
      border-collapse: separate;
      border-spacing: 0;
      font-size: 12.5px;
    }

    th,
    td {
      padding: 5px 10px;
      border-bottom: 1px solid var(--mat-sys-outline-variant);
      border-right: 1px solid var(--mat-sys-outline-variant);
      white-space: nowrap;
    }

    th:last-child,
    td:last-child {
      border-right: none;
    }

    thead {
      position: sticky;
      top: 0;
      z-index: 2;
      background-color: var(--mat-sys-surface-container);
    }

    .header-row th {
      background-color: var(--mat-sys-surface-container);
      color: var(--mat-sys-on-surface);
      font-weight: 600;
      text-align: center;
      user-select: none;
    }

    .filter-row th {
      padding: 4px 6px;
      background-color: var(--mat-sys-surface-container-low);
      font-weight: 400;
    }

    .filter-input {
      width: 100%;
      min-width: 72px;
      box-sizing: border-box;
      height: 24px;
      padding: 2px 6px;
      border: 1px solid var(--mat-sys-outline-variant);
      border-radius: 4px;
      background-color: var(--mat-sys-surface);
      color: var(--mat-sys-on-surface);
      font-size: 12px;
      outline: none;

      &::placeholder {
        font-style: italic;
        color: var(--mat-sys-on-surface-variant);
        opacity: 0.7;
      }

      &:focus {
        border-color: var(--mat-sys-primary);
      }
    }

    .count-row td {
      padding: 3px 10px;
      background-color: var(--mat-sys-surface-container-lowest);
      font-size: 12px;
      color: var(--mat-sys-on-surface-variant);
    }

    .count-cell {
      text-align: right;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
      color: var(--mat-sys-on-surface);
    }

    .count-meta {
      text-align: left;
    }

    .clear-btn {
      margin-left: 8px;
      padding: 1px 6px;
      border: 1px solid var(--mat-sys-outline-variant);
      border-radius: 4px;
      background: transparent;
      color: var(--mat-sys-primary);
      font-size: 11px;
      cursor: pointer;

      &:hover {
        background-color: var(--mat-sys-surface-container-high);
      }
    }

    .sortable {
      cursor: pointer;

      &:hover {
        background-color: var(--mat-sys-surface-container-high);
      }
    }

    .th-content {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 4px;

      mat-icon {
        font-size: 14px;
        width: 14px;
        height: 14px;
      }

      .inactive-sort {
        opacity: 0.4;
      }
    }

    tbody tr:nth-child(even) td {
      background-color: var(--mat-sys-surface-container-lowest);
    }

    tbody tr:hover td {
      background-color: var(--mat-sys-surface-container-low);
    }

    .mono-cell {
      font-variant-numeric: tabular-nums;
    }

    .empty-state {
      flex: 1;
      display: flex;
      justify-content: center;
      align-items: center;
      min-height: 0;
      color: var(--mat-sys-on-surface-variant);
      font-style: italic;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DataTableChartComponent {
  readonly rows = input.required<LogTableRow[]>();
  readonly emptyMessage = input<string>('No hay datos para mostrar');

  protected readonly columns = COLUMNS;

  readonly sortKey = signal<LogColumnKey>('dateFormatted');
  readonly sortDir = signal<'asc' | 'desc'>('desc');
  readonly filters = signal<ColumnFilters>({ ...EMPTY_FILTERS });

  readonly hasActiveFilters = computed(() =>
    Object.values(this.filters()).some((val) => val.trim().length > 0),
  );

  readonly filteredAndSortedRows = computed(() => {
    const activeFilters = this.filters();
    const key = this.sortKey();
    const factor = this.sortDir() === 'asc' ? 1 : -1;

    const normalizedFilters = COLUMNS.map((c) => ({
      key: c.key,
      term: activeFilters[c.key].trim().toLowerCase(),
    })).filter((f) => f.term.length > 0);

    const filtered =
      normalizedFilters.length === 0
        ? [...this.rows()]
        : this.rows().filter((row) =>
            normalizedFilters.every((f) => row[f.key].toLowerCase().includes(f.term)),
          );

    return filtered.sort((a, b) => {
      if (key === 'dateFormatted') {
        return (a.timestamp - b.timestamp) * factor;
      }
      return a[key].localeCompare(b[key]) * factor;
    });
  });

  toggleSort(key: LogColumnKey): void {
    if (this.sortKey() === key) {
      this.sortDir.update((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      this.sortKey.set(key);
      this.sortDir.set(key === 'dateFormatted' ? 'desc' : 'asc');
    }
  }

  updateFilter(key: LogColumnKey, value: string): void {
    this.filters.update((prev) => ({ ...prev, [key]: value }));
  }

  clearFilters(): void {
    this.filters.set({ ...EMPTY_FILTERS });
  }
}
