/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

/**
 * File System Access API accept type descriptor for `.umw` dataset files.
 */
export const UmwDatasetType: FilePickerAcceptType = {
  description: 'UBUMonitorWeb Dataset',
  accept: { 'application/octet-stream': ['.umw'] },
};

/**
 * Opens native save file dialog and writes provided payload to selected file handle.
 *
 * @param options Save file picker dialog configuration options.
 * @param data Binary or string content chunk to write to file.
 * @returns Promise resolving once writable stream has been flushed and closed.
 */
export async function saveFilePicker(
  options: SaveFilePickerOptions,
  data: FileSystemWriteChunkType,
): Promise<void> {
  const handle = await window.showSaveFilePicker(options);
  const writable = await handle.createWritable();
  await writable.write(data);
  await writable.close();
}

/**
 * Opens single-file native open dialog and reads selected file contents as UTF-8 text.
 *
 * @param options Open file picker dialog configuration options (`multiple` is forced to `false`).
 * @returns Promise resolving to text contents of selected file.
 */
export async function openFilePicker(options: OpenFilePickerOptions): Promise<string> {
  const [handle] = await window.showOpenFilePicker({ ...options, multiple: false });
  const file = await handle.getFile();
  return await file.text();
}
