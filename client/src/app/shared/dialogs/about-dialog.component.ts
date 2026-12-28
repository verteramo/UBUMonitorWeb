/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import projectMetadata from '@root/project.json';
import articlesData from '@shared/data/articles.json';
import { CounterBadgeComponent } from '../components/counter-badge.component';
import { PictureComponent } from '../components/picture.component';
import { SectionCardComponent } from '../components/section-card.component';
import { ModalWindowComponent } from './modal-window.component';

interface ArticleReference {
  readonly title: string;
  readonly authors: readonly string[];
  readonly url: string;
}

interface ArticleItem extends ArticleReference {
  readonly authorsLabel: string;
}

/**
 * Application information modal displaying project version, description,
 * license, repository metadata, and scientific articles.
 */
@Component({
  selector: 'app-about-dialog',
  imports: [
    ModalWindowComponent,
    SectionCardComponent,
    CounterBadgeComponent,
    PictureComponent,
    MatIconModule,
  ],
  styles: `
    .about-header {
      gap: 12px;
    }

    .about-title-group {
      .app-display-title {
        font-size: 16px;
        line-height: 1.2;
      }
    }

    .about-description {
      margin: 0;
      font-size: 12px;
      line-height: 1.3;
      opacity: 0.9;
    }

    .single-kv-grid {
      grid-template-columns: max-content minmax(0, 1fr);
    }

    .list-scroll {
      max-height: 185px;
      overflow-y: auto;
      overflow-x: hidden;
    }

    .article-row {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 8px;
      padding: 6px 8px;
      text-decoration: none;
      color: var(--mat-sys-on-surface);
      transition: background-color 120ms ease;

      &:not(:last-child) {
        border-bottom: 1px solid var(--mat-sys-outline-variant);
      }

      &:hover {
        background-color: var(--mat-sys-surface-container-low);

        .article-title {
          color: var(--mat-sys-primary);
          text-decoration: underline;
        }
      }
    }

    .article-main {
      display: flex;
      align-items: flex-start;
      gap: 6px;
      min-width: 0;
    }

    .article-icon {
      font-size: 15px;
      width: 15px;
      height: 15px;
      margin-top: 2px;
      flex-shrink: 0;
      color: var(--mat-sys-on-surface-variant);
    }

    .article-text {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
    }

    .article-title {
      font-size: 12px;
      font-weight: 500;
      line-height: 1.3;
    }

    .article-authors {
      font-size: 11px;
      line-height: 1.3;
      color: var(--mat-sys-on-surface-variant);
    }

    .article-external-icon {
      font-size: 14px;
      width: 14px;
      height: 14px;
      margin-top: 2px;
      flex-shrink: 0;
      color: var(--mat-sys-primary);
    }
  `,
  template: `
    <app-modal-window>
      <div modalHeader class="app-modal-profile-header about-header">
        <app-picture
          src="assets/icons/icon-192x192.png"
          [width]="48"
          [height]="48"
          [padding]="4"
          fit="contain"
          icon="analytics"
        />

        <div class="app-modal-profile-info">
          <div class="app-modal-title-group about-title-group">
            <span class="app-display-title">{{ metadata.displayName }}</span>
            <app-counter-badge [value]="'v' + metadata.version" accent [fontSize]="11" />
          </div>

          <p class="about-description">{{ metadata.description }}</p>
        </div>
      </div>

      <div class="app-modal-islands">
        <div class="app-modal-kv-grid single-kv-grid">
          <app-section-card i18n-heading="@@shared.project" heading="Project" [subgrid]="true">
            <div class="app-kv-list app-modal-subgrid">
              <div class="app-kv-row app-modal-subgrid">
                <span class="app-kv-key">
                  <mat-icon fontSet="material-symbols-outlined" aria-hidden="true"
                    >deployed_code</mat-icon
                  >
                  <span i18n="@@shared.identifier">Identifier</span>
                </span>
                <span class="app-kv-value">{{ metadata.group }}.{{ metadata.name }}</span>
              </div>

              <div class="app-kv-row app-modal-subgrid">
                <span class="app-kv-key">
                  <mat-icon aria-hidden="true">balance</mat-icon>
                  <span i18n="@@shared.license">License</span>
                </span>
                <span class="app-kv-value">{{ metadata.license }}</span>
              </div>

              <div class="app-kv-row app-modal-subgrid">
                <span class="app-kv-key">
                  <mat-icon aria-hidden="true">code</mat-icon>
                  <span i18n="@@shared.repository">Repository</span>
                </span>
                <a
                  class="app-kv-value app-external-link"
                  [href]="metadata.repository"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <span>{{ metadata.repository }}</span>
                  <mat-icon aria-hidden="true">open_in_new</mat-icon>
                </a>
              </div>

              <div class="app-kv-row app-modal-subgrid">
                <span class="app-kv-key">
                  <mat-icon aria-hidden="true">attribution</mat-icon>
                  <span i18n="@@shared.authors">Authors</span>
                </span>
                <span class="app-kv-value">{{ authorsLabel }}</span>
              </div>
            </div>
          </app-section-card>
        </div>

        <app-section-card
          i18n-heading="@@shared.articles"
          heading="Articles"
          [empty]="!articles.length"
          i18n-emptyMessage="@@shared.noArticlesAvailable"
          emptyMessage="No articles available"
        >
          <app-counter-badge
            cardActions
            [value]="articles.length"
            accent
            [width]="30"
            [fontSize]="11"
          />

          <div class="list-scroll">
            @for (article of articles; track article.url) {
              <a class="article-row" [href]="article.url" target="_blank" rel="noopener noreferrer">
                <div class="article-main">
                  <mat-icon
                    class="article-icon"
                    fontSet="material-symbols-outlined"
                    aria-hidden="true"
                  >
                    article
                  </mat-icon>
                  <div class="article-text">
                    <span class="article-title">{{ article.title }}</span>
                    <span class="article-authors">{{ article.authorsLabel }}</span>
                  </div>
                </div>
                <mat-icon class="article-external-icon" aria-hidden="true">open_in_new</mat-icon>
              </a>
            }
          </div>
        </app-section-card>
      </div>
    </app-modal-window>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AboutDialogComponent {
  /** Centralized application metadata synchronized from the root `project.json`. */
  protected readonly metadata = projectMetadata;

  /** Comma-separated list of project authors. */
  protected readonly authorsLabel = projectMetadata.authors.join(', ');

  /** Scientific publications associated with UBUMonitor with preformatted author strings. */
  protected readonly articles: readonly ArticleItem[] = (
    articlesData as readonly ArticleReference[]
  ).map((article) => ({
    ...article,
    authorsLabel: article.authors.join(', '),
  }));
}
