/*
 * Este fichero forma parte de UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

export type LogRecord = {
  timestamp: number;
  component: string;
  event: string;
  origin: string;
  ipAddress: string;
  attributes: Record<string, unknown>;
};
