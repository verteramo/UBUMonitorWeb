/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { isTauri } from '@tauri-apps/api/core';
import { PlatformService } from './platform.service';
import { PwaPlatformService } from './pwa-platform.service';
import { TauriPlatformService } from './tauri-platform.service';

/**
 * Singleton active platform adapter resolved once at startup.
 */
export const platform: PlatformService = isTauri()
  ? new TauriPlatformService()
  : new PwaPlatformService();
