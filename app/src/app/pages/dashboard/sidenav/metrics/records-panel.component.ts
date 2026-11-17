/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatTabsModule } from '@angular/material/tabs';
import { withCollection } from '@core/stores/features/collection.feature';
import { signalStore } from '@ngrx/signals';
import { FilterableListComponent } from '@shared/components/filterable-list.component';
import StringItemComponent from './components/string-item.component';

const ComponentsStore = signalStore(
  withCollection({
    selectionKey: 'components',
    selectorFn: (dataset) => [...new Set(dataset.logs.map((log) => log.component))],
  }),
);

/**
 * Records metrics subpanel component grouping metrics by components, events, sections, and modules.
 */
@Component({
  selector: 'app-records-panel',
  standalone: true,
  providers: [ComponentsStore],
  imports: [MatTabsModule, FilterableListComponent, StringItemComponent],
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      flex: 1;
      min-height: 0;
      overflow: hidden;
    }

    mat-tab-group {
      flex: 1;
      min-height: 0;
      --mat-tab-label-text-size: 10.5px;
      --mat-tab-label-text-weight: 500;
      --mat-tab-active-label-text-color: var(--mat-sys-primary);
      --mat-tab-active-focus-label-text-color: var(--mat-sys-primary);
      --mat-tab-active-hover-label-text-color: var(--mat-sys-primary);
      --mat-tab-inactive-label-text-color: var(--mat-sys-on-surface-variant);
      --mat-tab-inactive-focus-label-text-color: var(--mat-sys-on-surface);
      --mat-tab-inactive-hover-label-text-color: var(--mat-sys-on-surface);
      --mat-tab-active-indicator-height: 0;
      --mdc-tab-indicator-active-indicator-height: 0;

      ::ng-deep {
        .mat-mdc-tab-header {
          background-color: var(--app-subbar-surface);
          border-bottom: 1px solid var(--mat-sys-outline-variant);
        }

        .mat-mdc-tab-labels {
          gap: 3px;
          padding: 3px 6px;
        }

        .mdc-tab-indicator {
          display: none;
        }

        .mat-mdc-tab {
          box-sizing: border-box;
          height: 22px;
          min-width: 0;
          padding: 0 5px;
          flex: 1 1 auto;
          border-radius: var(--app-radius-sm, 5px);
          border: 1px solid transparent;
          overflow: hidden;
          transition:
            background-color 150ms ease,
            border-color 150ms ease,
            box-shadow 150ms ease;

          .mdc-tab__content {
            max-width: 100%;
          }

          .mdc-tab__text-label {
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
            color: var(--mat-sys-on-surface-variant);
            line-height: 1;
            transition: color 150ms ease;
          }

          &.mdc-tab--active {
            background-color: var(--mat-sys-surface);
            border-color: color-mix(in srgb, var(--mat-sys-primary) 42%, var(--mat-sys-outline-variant));
            box-shadow: 0 1px 2px color-mix(in srgb, var(--mat-sys-shadow, #000) 8%, transparent);

            .mdc-tab__text-label {
              color: var(--mat-sys-primary);
              font-weight: 600;
            }
          }

          &:not(.mdc-tab--active):hover {
            background-color: color-mix(in srgb, var(--mat-sys-on-surface) 5%, transparent);
            border-color: color-mix(in srgb, var(--mat-sys-outline-variant) 70%, transparent);

            .mdc-tab__text-label {
              color: var(--mat-sys-on-surface);
            }
          }
        }

        .mat-mdc-tab-body-wrapper {
          flex: 1;
          min-height: 0;
        }

        .mat-mdc-tab-body-content {
          box-sizing: border-box;
          display: flex;
          flex-direction: column;
          padding: 0;
          overflow: hidden;
        }
      }
    }
  `,
  template: `
    <mat-tab-group mat-stretch-tabs="false" disablePagination>
      <mat-tab i18n-label label="Components">
        <app-filterable-list [store]="componentsStore">
          <ng-template let-component let-selected="selected" let-toggle="toggle">
            <app-string-item [item]="component" [selected]="selected" (toggle)="toggle()" />
          </ng-template>
        </app-filterable-list>
      </mat-tab>

      <mat-tab i18n-label label="Events">
        <!-- Métricas por eventos -->
      </mat-tab>

      <mat-tab i18n-label label="Sections">
        <!-- Métricas por secciones -->
      </mat-tab>

      <mat-tab i18n-label label="Modules">
        <!-- Métricas por módulos -->
      </mat-tab>
    </mat-tab-group>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RecordsPanelComponent {
  protected readonly componentsStore = inject(ComponentsStore);

  /** Number of currently selected items in the active records collection. */
  readonly selectedCount = computed(() => this.componentsStore.selectionIdsSet().size);
}
