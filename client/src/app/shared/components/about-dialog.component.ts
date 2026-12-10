/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { environment as env } from '@env/environment';
import { BadgeComponent } from '@shared/components/badge.component';
import { ModalWindowComponent } from '@shared/components/modal-window.component';
import { PictureComponent } from '@shared/components/picture.component';

/**
 * Application information modal displaying project metadata and repository link.
 */
@Component({
  selector: 'app-about-dialog',
  imports: [
    ModalWindowComponent,
    MatIconModule,
    MatTooltipModule,
    BadgeComponent,
    PictureComponent,
  ],
  template: `
    <app-modal-window>
      <div modalHeader class="app-modal-profile-header">
        <app-picture
          src="logo.png"
          icon="school"
          [width]="46"
          [height]="46"
          [padding]="4"
          fit="contain"
        />
        <div class="app-modal-profile-info">
          <div class="app-modal-title-group">
            <h2 class="title">{{ project.displayName }}</h2>
            <app-badge [value]="'v' + project.version" accent [fontSize]="11" />
          </div>
          <p class="app-modal-subtitle">{{ project.description }}</p>
        </div>
      </div>

      <section class="app-card app-modal-card">
        <div class="app-card-header">
          <span i18n>Project</span>
        </div>

        <div class="app-kv-list">
          <div class="app-kv-row">
            <span class="app-kv-key">
              <mat-icon aria-hidden="true">fingerprint</mat-icon>
              <span i18n>Identifier</span>
            </span>
            <span class="app-kv-value">{{ project.group }}.{{ project.name }}</span>
          </div>

          <div class="app-kv-row">
            <span class="app-kv-key">
              <mat-icon aria-hidden="true">gavel</mat-icon>
              <span i18n>License</span>
            </span>
            <span class="app-kv-value">{{ project.license }}</span>
          </div>

          <div class="app-kv-row">
            <span class="app-kv-key">
              <mat-icon aria-hidden="true">code</mat-icon>
              <span>Repository</span>
            </span>
            <a
              class="app-kv-value app-external-link"
              [href]="project.repository"
              target="_blank"
              rel="noopener noreferrer"
              [matTooltip]="project.repository"
            >
              <span>{{ project.repository }}</span>
              <mat-icon aria-hidden="true">open_in_new</mat-icon>
            </a>
          </div>

          <div class="app-kv-row align-top">
            <span class="app-kv-key">
              <mat-icon aria-hidden="true">group</mat-icon>
              <span i18n>Authors</span>
            </span>
            <div class="app-kv-value stack">
              @for (author of project.authors; track author) {
                <span>{{ author }}</span>
              }
            </div>
          </div>
        </div>
      </section>
    </app-modal-window>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AboutDialogComponent {
  /** Centralized project metadata exposed from the environment configuration. */
  protected readonly project = env.project;
}
