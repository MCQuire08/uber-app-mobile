type LogLevel = 'INFO' | 'WARN' | 'ERROR' | 'DEBUG';

const LOG_PREFIX = '[UberApp]';

function formatMessage(level: LogLevel, tag: string, message: string): string {
  const timestamp = new Date().toISOString();
  return `${LOG_PREFIX} [${timestamp}] [${level}] [${tag}] ${message}`;
}

export const Logger = {
  info: (tag: string, message: string, data?: unknown) => {
    console.log(formatMessage('INFO', tag, message), data ?? '');
  },
  warn: (tag: string, message: string, data?: unknown) => {
    console.warn(formatMessage('WARN', tag, message), data ?? '');
  },
  error: (tag: string, message: string, data?: unknown) => {
    console.error(formatMessage('ERROR', tag, message), data ?? '');
  },
  debug: (tag: string, message: string, data?: unknown) => {
    if (__DEV__) {
      console.log(formatMessage('DEBUG', tag, message), data ?? '');
    }
  },
};
