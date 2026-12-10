/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { isTauri } from '@tauri-apps/api/core';
import { PlatformService } from './platform.service';
import { TauriPlatformService } from './tauri-platform.service';
import { WebPlatformService } from './web-platform.service';

export { PlatformService } from './platform.service';

/**
 * Singleton active platform adapter resolved once at startup.
 */
export const platform: PlatformService = isTauri()
  ? new TauriPlatformService()
  : new WebPlatformService();
