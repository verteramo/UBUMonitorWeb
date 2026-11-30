/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, inject, model } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { CourseSelectionStore } from './course-selection.store';

/*********************************************************************
 * Course Footer Component
 ********************************************************************/

/**
 * Bottom summary bar for the course selection view.
 */
@Component({
  selector: 'app-course-footer',
  imports: [MatButtonModule, MatFormFieldModule, MatProgressSpinnerModule, MatSelectModule],
  styles: `
    :host {
      display: block;
      flex-shrink: 0;
    }

    footer {
      box-sizing: border-box;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 20px;
      height: 68px;
      padding: 10px 24px;
      background-color: var(--app-subbar-surface);
      border-top: 1px solid var(--app-card-border);
    }

    .selected-summary {
      display: flex;
      align-items: center;
      flex: 1 1 auto;
      min-width: 0;
      height: 100%;

      .selected-content {
        display: flex;
        flex-direction: column;
        justify-content: center;
        gap: 2px;
        flex: 1 1 auto;
        min-width: 0;
      }

      .summary-line {
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        font-size: 0.84rem;
        line-height: 1.25;
        color: var(--mat-sys-on-surface-variant);

        &.strong {
          font-weight: 500;
          color: var(--mat-sys-on-surface);
        }
      }

      .footer-divider {
        width: 1px;
        align-self: stretch;
        margin-left: 16px;
        background-color: var(--app-card-border);
        flex-shrink: 0;
      }
    }

    .footer-actions {
      display: flex;
      align-items: center;
      gap: 12px;
      flex-shrink: 0;
    }

    .snapshot-field {
      width: 175px;

      ::ng-deep .mat-mdc-text-field-wrapper {
        background-color: var(--app-workspace-surface);
      }
    }

    button[type='submit'] {
      min-width: 108px;
      height: 36px;

      .btn-inner {
        position: relative;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }

      .btn-label.is-loading {
        visibility: hidden;
      }

      .btn-spinner {
        position: absolute;
      }
    }
  `,
  template: `
    <footer>
      @let selected = store.selectedCourse();
      <div class="selected-summary">
        @if (selected) {
          <div class="selected-content">
            <span class="app-eyebrow-label" i18n>Selection</span>
            @if (selected.category) {
              <div class="summary-line">
                {{ selected.category }}
              </div>
            }
            <div class="summary-line strong">
              {{ selected.name }}
            </div>
          </div>
          <span class="footer-divider" aria-hidden="true"></span>
        }
      </div>

      <div class="footer-actions">
        @if (selected) {
          <mat-form-field
            appearance="outline"
            subscriptSizing="dynamic"
            class="app-compact-field snapshot-field"
          >
            <mat-label i18n>Saved state</mat-label>
            <mat-select [(value)]="snapshotId" disabled>
              <mat-option [value]="null" i18n>Live (Moodle)</mat-option>
            </mat-select>
          </mat-form-field>
        }

        <button
          mat-flat-button
          color="primary"
          type="submit"
          [disabled]="!store.canProceed() || store.courses.isLoading()"
        >
          <span class="btn-inner">
            <span class="btn-label" [class.is-loading]="store.courses.isLoading()" i18n>
              Select
            </span>
            @if (store.courses.isLoading()) {
              <mat-progress-spinner class="btn-spinner" diameter="18" mode="indeterminate" />
            }
          </span>
        </button>
      </div>
    </footer>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CourseFooterComponent {
  protected readonly store = inject(CourseSelectionStore);

  /** Active snapshot identifier, or `null` for live Moodle data. */
  readonly snapshotId = model<string | null>(null);
}
