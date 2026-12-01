/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import metadata from './environments/metadata.json' with { type: 'json' };

export default {
  [`${metadata.serviceBaseUrl}/**`]: {
    target: 'http://localhost:8080',
    secure: false,
  },
};
