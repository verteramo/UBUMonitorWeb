/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { PlatformFileFilter } from '@core/platform/platform.service';
import Papa from 'papaparse';

/*********************************************************************
 * Types & Constants
 ********************************************************************/

/**
 * Tabular dataset descriptor for structured CSV and JSON exports.
 */
export type TabularExportData = {
  /** Human-readable localized column headers used in CSV output. */
  readonly headers: readonly string[];
  /** Optional machine-readable property keys used as JSON object keys (defaults to {@link headers}). */
  readonly keys?: readonly string[];
  /** Matrix of row values ordered identically to {@link headers}. */
  readonly rows: readonly (readonly unknown[])[];
};

/** Non-empty tuple of file format filters required by {@link PlatformSaveFileOptions}. */
export type NonEmptyPlatformFileFilters = readonly [PlatformFileFilter, ...PlatformFileFilter[]];

/**
 * Structured data file filters (`CSV`, `JSON`) used by `Save detailed as...`.
 */
export const STRUCTURED_EXPORT_FILTERS: NonEmptyPlatformFileFilters = [
  { label: 'CSV', extension: 'csv', mimeType: 'text/csv' },
  { label: 'JSON', extension: 'json', mimeType: 'application/json' },
];

/**
 * Raster image file filters (`PNG`, `JPEG`, `WebP`) used by image-only exports.
 */
export const IMAGE_EXPORT_FILTERS: NonEmptyPlatformFileFilters = [
  { label: 'PNG', extension: 'png', mimeType: 'image/png' },
  { label: 'JPEG', extension: 'jpg', mimeType: 'image/jpeg' },
  { label: 'WebP', extension: 'webp', mimeType: 'image/webp' },
];

/**
 * Combined file filters (`CSV`, `JSON`, `PNG`, `JPEG`, `WebP`) presented in `Save as...`.
 */
export const UNIFIED_EXPORT_FILTERS: NonEmptyPlatformFileFilters = [
  ...STRUCTURED_EXPORT_FILTERS,
  ...IMAGE_EXPORT_FILTERS,
];

const IMAGE_EXTENSIONS: ReadonlySet<string> = new Set(['png', 'jpg', 'jpeg', 'webp']);

const UTF8_BOM = '\uFEFF';

/*********************************************************************
 * Filename & Format Helpers
 ********************************************************************/

/**
 * Returns `true` when {@link extension} corresponds to a supported raster image format.
 *
 * @param extension File extension without leading dot.
 */
export function isImageExtension(extension: string): boolean {
  return IMAGE_EXTENSIONS.has(extension.trim().toLowerCase());
}

/**
 * Builds a deterministic, filesystem-safe base filename following the convention
 * `{courseId}_{YYYYMMDDHHmmss}_{visualization}` with a lowercase visualization identifier.
 *
 * @param courseId Active Moodle course identifier.
 * @param visualization Lowercase visualization identifier (e.g. `'table'`, `'total'`, `'heatmap'`).
 * @param now Reference timestamp (defaults to current time).
 * @returns Formatted base filename without extension.
 */
export function buildExportFilename(
  courseId: number | string | null | undefined,
  visualization: string,
  now: Date = new Date(),
): string {
  const pad2 = (n: number): string => String(n).padStart(2, '0');
  const stamp = [
    now.getFullYear(),
    pad2(now.getMonth() + 1),
    pad2(now.getDate()),
    pad2(now.getHours()),
    pad2(now.getMinutes()),
    pad2(now.getSeconds()),
  ].join('');

  const normalizedVisualization = visualization.trim().toLowerCase() || 'export';
  const prefix = courseId != null && courseId !== '' ? `${courseId}_` : '';
  return `${prefix}${stamp}_${normalizedVisualization}`;
}

/*********************************************************************
 * Structured Serialization (CSV & JSON)
 ********************************************************************/

/**
 * Serializes {@link TabularExportData} into UTF-8 CSV (with Excel-compatible BOM) or formatted JSON.
 *
 * @param data Tabular headers, optional JSON keys, and row matrix.
 * @param extension Target file extension (`'csv'` or `'json'`).
 * @returns Serialized file content string.
 */
export function serializeTabularData(data: TabularExportData, extension: string): string {
  const normalized = extension.trim().toLowerCase();

  if (normalized === 'json') {
    const keys = data.keys ?? data.headers;
    const records = data.rows.map((row) => {
      const record: Record<string, unknown> = {};
      for (let i = 0; i < keys.length; i++) {
        record[keys[i]] = row[i] ?? null;
      }
      return record;
    });
    return JSON.stringify(records, null, 2);
  }

  const csv = Papa.unparse(
    {
      fields: [...data.headers],
      data: data.rows.map((row) =>
        row.map((cell) => (cell === null || cell === undefined ? '' : cell)),
      ),
    },
    { newline: '\r\n' },
  );

  return `${UTF8_BOM}${csv}`;
}

/**
 * Expands a numeric millisecond timestamp column inside {@link TabularExportData} into
 * separate atomic calendar and clock fields (`Year`, `Month`, `Day`, `Hour`, `Minute`, `Second`)
 * alongside the formatted timestamp string, suitable for `Save detailed as...`.
 *
 * @param data Source tabular export dataset.
 * @param timestampColumnIndex Zero-based index of the numeric Unix ms timestamp column.
 * @param formatTimestamp Formatter producing the localized human-readable date-time string.
 * @returns Expanded {@link TabularExportData} with atomic date/time columns inserted.
 */
export function expandDetailedTimestampColumns(
  data: TabularExportData,
  timestampColumnIndex: number,
  formatTimestamp: (timestampMs: number) => string,
): TabularExportData {
  if (timestampColumnIndex < 0 || timestampColumnIndex >= data.headers.length) {
    return data;
  }

  const pad2 = (n: number): string => String(n).padStart(2, '0');
  const detailHeaders = [
    data.headers[timestampColumnIndex],
    $localize`:@@shared.year:Year`,
    $localize`:@@common.month:Month`,
    $localize`:@@common.day:Day`,
    $localize`:@@common.hour:Hour`,
    $localize`:@@shared.minute:Minute`,
    $localize`:@@shared.second:Second`,
  ];
  const detailKeys = [
    data.keys?.[timestampColumnIndex] ?? 'timestamp',
    'year',
    'month',
    'day',
    'hour',
    'minute',
    'second',
  ];

  const headers = [
    ...data.headers.slice(0, timestampColumnIndex),
    ...detailHeaders,
    ...data.headers.slice(timestampColumnIndex + 1),
  ];

  const sourceKeys = data.keys ?? data.headers;
  const keys = [
    ...sourceKeys.slice(0, timestampColumnIndex),
    ...detailKeys,
    ...sourceKeys.slice(timestampColumnIndex + 1),
  ];

  const rows = data.rows.map((row) => {
    const rawTs = row[timestampColumnIndex];
    const tsMs = typeof rawTs === 'number' && Number.isFinite(rawTs) ? rawTs : null;

    let expandedCells: unknown[];
    if (tsMs !== null) {
      const date = new Date(tsMs);
      expandedCells = [
        formatTimestamp(tsMs),
        date.getFullYear(),
        pad2(date.getMonth() + 1),
        pad2(date.getDate()),
        pad2(date.getHours()),
        pad2(date.getMinutes()),
        pad2(date.getSeconds()),
      ];
    } else {
      expandedCells = [rawTs ?? '', '', '', '', '', '', ''];
    }

    return [
      ...row.slice(0, timestampColumnIndex),
      ...expandedCells,
      ...row.slice(timestampColumnIndex + 1),
    ];
  });

  return { headers, keys, rows };
}

/*********************************************************************
 * Raster Image Conversion Helpers
 ********************************************************************/

/**
 * Encodes an {@link HTMLCanvasElement} into a raster {@link Blob} (`PNG`, `JPEG`, or `WebP`),
 * compositing an opaque {@link backgroundColor} underneath when targeting opaque formats like JPEG.
 *
 * @param canvas Source HTML canvas element.
 * @param extension Target image extension (`'png'`, `'jpg'`, `'jpeg'`, or `'webp'`).
 * @param backgroundColor Fallback opaque background CSS color (defaults to `'#ffffff'`).
 * @returns Encoded image {@link Blob}.
 */
export async function canvasToImageBlob(
  canvas: HTMLCanvasElement,
  extension: string,
  backgroundColor = '#ffffff',
): Promise<Blob> {
  const normalized = extension.trim().toLowerCase();
  const mimeType =
    normalized === 'jpg' || normalized === 'jpeg'
      ? 'image/jpeg'
      : normalized === 'webp'
        ? 'image/webp'
        : 'image/png';

  let targetCanvas = canvas;
  if (mimeType === 'image/jpeg') {
    const opaqueCanvas = document.createElement('canvas');
    opaqueCanvas.width = canvas.width;
    opaqueCanvas.height = canvas.height;
    const ctx = opaqueCanvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = backgroundColor;
      ctx.fillRect(0, 0, opaqueCanvas.width, opaqueCanvas.height);
      ctx.drawImage(canvas, 0, 0);
      targetCanvas = opaqueCanvas;
    }
  }

  return new Promise<Blob>((resolve, reject) => {
    targetCanvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error(`Failed to encode canvas as ${mimeType}.`));
        }
      },
      mimeType,
      0.95,
    );
  });
}

/**
 * Converts a raster data URL (such as ECharts `getDataURL()`) into a {@link Blob} in the
 * requested target image format (`PNG`, `JPEG`, or `WebP`).
 *
 * @param dataUrl Source image data URL.
 * @param extension Target image extension (`'png'`, `'jpg'`, `'jpeg'`, or `'webp'`).
 * @param backgroundColor Opaque background color used when transcoding to JPEG.
 * @returns Encoded image {@link Blob}.
 */
export async function dataUrlToImageBlob(
  dataUrl: string,
  extension: string,
  backgroundColor = '#ffffff',
): Promise<Blob> {
  const image = await loadImageElement(dataUrl);
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth || image.width;
  canvas.height = image.naturalHeight || image.height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to acquire 2D canvas context for image conversion.');
  }
  ctx.drawImage(image, 0, 0);

  return canvasToImageBlob(canvas, extension, backgroundColor);
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to decode exported chart image data URL.'));
    img.src = src;
  });
}
