type LogLevel = 'info' | 'warn' | 'error';

export interface LogContext {
  route?: string;
  orgId?: string;
  userId?: string;
  durationMs?: number;
  [key: string]: unknown;
}

export function logEvent(
  level: LogLevel,
  message: string,
  context: LogContext = {}
) {
  const payload = {
    level,
    message,
    timestamp: new Date().toISOString(),
    ...context,
  };
  if (level === 'error') {
    console.error(JSON.stringify(payload));
  } else if (level === 'warn') {
    console.warn(JSON.stringify(payload));
  } else {
    console.info(JSON.stringify(payload));
  }
}
