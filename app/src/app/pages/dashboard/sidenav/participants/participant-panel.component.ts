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
import { MatSelectModule } from '@angular/material/select';
import { Participant } from '@core/models/participant';
import { DatasetStore } from '@core/stores/dataset.store';
import { ExpansionPanelComponent } from '@shared/components/expansion-panel.component';
import { FilterControlComponent } from '@shared/components/filter-control.component';
import { ParticipantItemComponent } from './participant-item.component';
import { ParticipantProfileComponent } from './participant-profile.component';
import { ParticipantStore } from './participant.store';

@Component({
  selector: 'app-participant-panel',
  standalone: true,
  imports: [
    FormsModule,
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

    main {
      display: flex;
      flex-direction: column;
      flex: 1;
      min-width: 0;
      min-height: 0;
      overflow: hidden;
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
