/*
 * Este fichero forma parte de UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import {
  CdkFixedSizeVirtualScroll,
  CdkVirtualForOf,
  CdkVirtualScrollViewport,
} from '@angular/cdk/scrolling';
import { ChangeDetectionStrategy, Component, inject, model } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { Participant } from '@core/models/participant';
import { DatasetStore } from '@core/stores/dataset.store';
import { ExpansionPanelComponent } from '@shared/components/expansion-panel.component';
import { FilterControlComponent } from '@shared/components/filter-control.component';
import { ParticipantItemComponent } from './participant-item.component';
import { ParticipantProfileComponent } from './participant-profile.component';
import { ParticipantStore } from './participant.store';

/**
 * Participant panel component with virtual scrolling and advanced filtering capabilities.
 */
@Component({
  selector: 'app-participant-panel',
  standalone: true,
  imports: [
    FormsModule,
    MatIconModule,
    MatFormFieldModule,
    MatSelectModule,
    CdkVirtualScrollViewport,
    CdkFixedSizeVirtualScroll,
    CdkVirtualForOf,
    ExpansionPanelComponent,
    ParticipantItemComponent,
    FilterControlComponent,
  ],
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      flex: 1;
      min-width: 0;
      min-height: 0;
      overflow: hidden;
    }

    .header-counter {
      box-sizing: border-box;
      display: inline-flex;
      align-items: center;
      justify-content: space-between;
      gap: 3px;
      flex-shrink: 0;
      width: 42px;
      height: 22px;
      padding: 0 5px;
      border-radius: var(--app-radius-sm, 5px);
      border: 1px solid color-mix(in srgb, currentColor 24%, transparent);
      background-color: color-mix(in srgb, currentColor 10%, transparent);
      color: inherit;
      font-size: 11px;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
      line-height: 1;
      user-select: none;

      mat-icon {
        flex-shrink: 0;
        width: 13px;
        height: 13px;
        font-size: 13px;
        line-height: 13px;
        opacity: 0.9;
      }

      .counter-value {
        flex: 1;
        min-width: 0;
        text-align: center;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
    }

    header {
      background-color: var(--app-subbar-surface);
    }

    main {
      display: flex;
      flex-direction: column;
      flex: 1;
      min-width: 0;
      min-height: 0;
      overflow: hidden;
      background-color: var(--mat-sys-surface);
    }

    .virtual-viewport {
      flex: 1;
      width: 100%;
      min-width: 0;
      min-height: 0;
      overflow-x: hidden;

      ::ng-deep .cdk-virtual-scroll-content-wrapper {
        width: 100%;
        max-width: 100%;
      }
    }
  `,
  template: `
    <app-expansion-panel
      i18n-title
      title="Participants"
      [(expanded)]="expanded"
      [loading]="dataset.data.isLoading()"
    >
      <span headerExtra class="header-counter" i18n-title title="Filtered">
        <mat-icon aria-hidden="true">filter_alt</mat-icon>
        <span class="counter-value">{{ store.filteredItems().length }}</span>
      </span>

      <span headerExtra class="header-counter" i18n-title title="Selected">
        <mat-icon aria-hidden="true">check_circle</mat-icon>
        <span class="counter-value">{{ store.selectionIdsSet().size }}</span>
      </span>

      <header>
        <app-filter-control
          i18n-placeholder
          placeholder="Filter..."
          [checked]="store.isCompleteSelection()"
          [indeterminate]="store.isPartialSelection()"
          [badge]="store.activeFiltersCount()"
          [term]="store.term()"
          (termChange)="store.setTerm($event)"
          (toggleAll)="store.toggleItems()"
        >
          @if (store.availableRoles()) {
            <mat-form-field appearance="outline" subscriptSizing="dynamic">
              <mat-select
                [value]="store.roles()"
                (valueChange)="store.setRoles($event)"
                multiple
                i18n-placeholder
                placeholder="Roles"
              >
                @for (role of store.availableRoles(); track role) {
                  <mat-option [value]="role">{{ role }}</mat-option>
                }
              </mat-select>
            </mat-form-field>
          }

          @if (store.availableGroups()) {
            <mat-form-field appearance="outline" subscriptSizing="dynamic">
              <mat-select
                [value]="store.groups()"
                (valueChange)="store.setGroups($event)"
                multiple
                i18n-placeholder
                placeholder="Groups"
              >
                @for (group of store.availableGroups(); track group) {
                  <mat-option [value]="group">{{ group }}</mat-option>
                }
              </mat-select>
            </mat-form-field>
          }
        </app-filter-control>
      </header>

      <main>
        <cdk-virtual-scroll-viewport
          itemSize="64"
          minBufferPx="256"
          maxBufferPx="512"
          class="virtual-viewport"
        >
          <app-participant-item
            *cdkVirtualFor="let participant of store.filteredItems(); trackBy: trackByParticipantId"
            [participant]="participant"
            [selected]="store.isSelected(participant)"
            (toggle)="store.toggleItem(participant)"
            (openProfile)="openProfile($event)"
          />
        </cdk-virtual-scroll-viewport>
      </main>
    </app-expansion-panel>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ParticipantPanelComponent {
  protected readonly store = inject(ParticipantStore);
  protected readonly dataset = inject(DatasetStore);

  readonly expanded = model.required<boolean>();
  private readonly dialog = inject(MatDialog);

  protected readonly trackByParticipantId = (_index: number, participant: Participant): number =>
    participant.id;

  openProfile(participant: Participant): void {
    this.dialog.open(ParticipantProfileComponent, {
      data: participant,
      width: '800px',
      maxWidth: '90vw',
      panelClass: 'window-dialog',
    });
  }
}
