/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import project from '../../project.json' with { type: 'json' };

export default {
  [`${project.serviceBaseUrl}/**`]: {
    target: 'http://localhost:8080',
    secure: false,
  },
};
