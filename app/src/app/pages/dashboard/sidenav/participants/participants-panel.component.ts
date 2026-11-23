/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, inject, model } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatSelectModule } from '@angular/material/select';
import { Participant } from '@core/models/participant';
import { DatasetStore } from '@core/stores/dataset.store';
import { StorageStore } from '@core/stores/storage.store';
import { ExpansionPanelComponent } from '@shared/components/expansion-panel.component';
import {
  FilterableCollectionComponent,
  FilterableFiltersDirective,
  FilterableItemDirective,
} from '@shared/components/filterable-collection/filterable-collection.component';
import { PanelCountBadgeComponent } from '@shared/components/panel-count-badge.component';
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
    PanelCountBadgeComponent,
    MatSelectModule,
    MatButtonModule,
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
      <app-panel-count-badge
        headerExtra
        [filteredCount]="participantsStore.filteredIdsSet().size"
        [selectedCount]="participantsStore.intersectedIdsSet().size"
        [isIntersected]="participantsStore.isIntersected()"
      />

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
                  (selectionChange)="onRolesChange($event.value)"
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
                  (selectionChange)="onGroupsChange($event.value)"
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
              (click)="onCleanFilters()"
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
                [colorConfig]="storageStore.activeStore().lastActivityColorConfig()"
                (openProfile)="onOpenProfile($event)"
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
  protected readonly storageStore = inject(StorageStore);

  /** Indicates whether the side panel is expanded or collapsed. */
  readonly expanded = model.required<boolean>();

  /**
   * Updates the active role filter values.
   *
   * @param roles Selected role identifiers.
   */
  protected onRolesChange(roles: string[]): void {
    this.participantsStore.setRoles(roles);
  }

  /**
   * Updates the active group filter values.
   *
   * @param groups Selected group identifiers.
   */
  protected onGroupsChange(groups: string[]): void {
    this.participantsStore.setGroups(groups);
  }

  /**
   * Resets all participant domain filters and search term.
   */
  protected onCleanFilters(): void {
    this.participantsStore.cleanFilters();
  }

  /**
   * Opens the detailed profile dialog for the selected participant.
   *
   * @param participant Target participant record.
   */
  protected onOpenProfile(participant: Participant): void {
    this.dialog.open(ParticipantProfileComponent, {
      data: participant,
      width: '700px',
      maxWidth: '95vw',
    });
  }
}
