/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, computed, inject, model } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { Participant } from '@core/models/participant';
import { DatasetStore } from '@core/stores/dataset.store';
import { PreferencesStore } from '@core/stores/preferences.store';
import { ExpansionPanelComponent } from '@shared/components/expansion-panel.component';
import {
  FilterableCollectionComponent,
  FilterableFiltersDirective,
  FilterableItemDirective,
} from '@shared/components/filterable-collection.component';
import { ParticipantItemComponent } from './participant-item.component';
import { ParticipantProfileComponent } from './participant-profile.component';
import { ParticipantsStore } from './participants.store';

/**
 * Side panel displaying searchable, filterable, and selectable course participants.
 */
@Component({
  selector: 'app-participants-panel',
  imports: [
    ExpansionPanelComponent,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    ParticipantItemComponent,
    FilterableCollectionComponent,
    FilterableItemDirective,
    FilterableFiltersDirective,
  ],
  styles: `
    :host {
      display: contents;
    }

    main {
      display: flex;
      flex-direction: column;
      flex: 1;
      min-height: 0;
      overflow: hidden;
    }

    .panel-count-badge {
      box-sizing: border-box;
      display: grid;
      grid-template-columns: 44px 1px 44px;
      align-items: center;
      height: 22px;
      border-radius: var(--app-radius-sm);
      border: 1px solid color-mix(in srgb, var(--mat-sys-outline-variant) 55%, transparent);
      background-color: color-mix(
        in srgb,
        var(--mat-sys-surface-container-lowest) 65%,
        transparent
      );
      font-size: 11px;
      font-weight: 500;
      font-variant-numeric: tabular-nums;
      line-height: 1;
      user-select: none;
      flex-shrink: 0;
    }

    .badge-divider {
      width: 1px;
      height: 12px;
      background-color: color-mix(in srgb, var(--mat-sys-on-surface-variant) 18%, transparent);
    }

    .badge-segment {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: 4px;
      height: 100%;
      padding: 0 6px;
      color: var(--mat-sys-on-surface-variant);

      mat-icon {
        width: 13px;
        height: 13px;
        font-size: 13px;
        line-height: 13px;
        flex-shrink: 0;
      }
    }

    .filter-field {
      display: flex;
      flex-direction: column;
      gap: 3px;

      label {
        font-size: 10px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        line-height: 1.2;
        color: var(--mat-sys-on-surface-variant);
      }

      mat-select {
        box-sizing: border-box;
        display: flex;
        align-items: center;
        width: 100%;
        height: 26px;
        padding: 0 8px;
        border-radius: var(--app-radius-sm, 4px);
        border: 1px solid var(--mat-sys-outline-variant);
        background-color: var(--mat-sys-surface);
        font-size: 12px;
        line-height: 1.2;
        transition: border-color 140ms ease;

        &:hover {
          border-color: var(--mat-sys-outline);
        }
      }
    }

    .clear-filters-btn {
      align-self: flex-end;
      height: 24px;
      min-height: 24px;
      padding: 0 10px;
      margin-top: 2px;
      border-radius: var(--app-radius-sm, 4px);
      border-color: var(--mat-sys-outline-variant);
      background-color: color-mix(in srgb, var(--mat-sys-on-surface) 7%, transparent);
      font-size: 11px;
      font-weight: 500;
      line-height: 1;

      &:hover:not(:disabled) {
        background-color: color-mix(in srgb, var(--mat-sys-on-surface) 12%, transparent);
      }

      &:disabled {
        background-color: transparent;
      }
    }
  `,
  template: `
    <app-expansion-panel
      i18n-heading
      heading="Participants"
      [(expanded)]="expanded"
      [loading]="dataset.isLoading()"
    >
      <div headerExtra class="panel-count-badge" [attr.aria-label]="countsLabel()">
        <span class="badge-segment">
          <span>{{ visibleCount() }}</span>
          <mat-icon aria-hidden="true">visibility</mat-icon>
        </span>
        <span class="badge-divider" aria-hidden="true"></span>
        <span class="badge-segment">
          <span>{{ selectedCount() }}</span>
          <mat-icon aria-hidden="true">check_box</mat-icon>
        </span>
      </div>

      <main>
        <app-filterable-collection [store]="participantsStore" [itemSize]="52">
          <ng-template filterableFilters>
            @if (dataset.roles().length > 0) {
              <div class="filter-field">
                <label i18n>Roles</label>
                <mat-select
                  multiple
                  i18n-placeholder
                  placeholder="All roles"
                  [value]="participantsStore.roles()"
                  (selectionChange)="participantsStore.setRoles($event.value)"
                >
                  @for (role of dataset.roles(); track role) {
                    <mat-option [value]="role">{{ role }}</mat-option>
                  }
                </mat-select>
              </div>
            }

            @if (dataset.groups().length > 0) {
              <div class="filter-field">
                <label i18n>Groups</label>
                <mat-select
                  multiple
                  i18n-placeholder
                  placeholder="All groups"
                  [value]="participantsStore.groups()"
                  (selectionChange)="participantsStore.setGroups($event.value)"
                >
                  @for (group of dataset.groups(); track group) {
                    <mat-option [value]="group">{{ group }}</mat-option>
                  }
                </mat-select>
              </div>
            }

            <button
              mat-stroked-button
              type="button"
              class="clear-filters-btn"
              [disabled]="participantsStore.activeFiltersCount() === 0 && !participantsStore.term()"
              (click)="participantsStore.cleanFilters()"
              i18n
            >
              Clear filters
            </button>
          </ng-template>

          <ng-template filterableItem let-id let-selected="selected">
            @if (dataset.participantsById().get(id); as participant) {
              <app-participant-item
                [participant]="participant"
                [selected]="selected"
                [colorConfig]="preferencesStore.activeStore().lastActivityColorConfig()"
                (openProfile)="openProfile($event)"
              />
            }
          </ng-template>
        </app-filterable-collection>
      </main>
    </app-expansion-panel>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ParticipantsPanelComponent {
  private readonly dialog = inject(MatDialog);
  protected readonly dataset = inject(DatasetStore);
  protected readonly participantsStore = inject(ParticipantsStore);
  protected readonly preferencesStore = inject(PreferencesStore);

  /** Indicates whether the side panel is expanded or collapsed. */
  readonly expanded = model.required<boolean>();

  protected readonly visibleCount = computed(() => this.participantsStore.filteredIds().length);
  protected readonly selectedCount = computed(() => this.participantsStore.selectedIds().length);
  protected readonly countsLabel = computed(
    () => $localize`Visible: ${this.visibleCount()} · Selected: ${this.selectedCount()}`,
  );

  /**
   * Opens the detailed profile dialog for the selected participant.
   *
   * @param participant Target participant record.
   */
  protected openProfile(participant: Participant): void {
    this.dialog.open(ParticipantProfileComponent, {
      data: participant,
      width: '700px',
      maxWidth: '95vw',
    });
  }
}
