const isDev =
  typeof import.meta !== 'undefined' && Boolean((import.meta as {env?: {DEV?: boolean}}).env?.DEV);

export const slovoLogger = {
  info(scope: string, message: string, detail?: unknown): void {
    if (!isDev) return;
    if (detail !== undefined) console.info(`[SLOVO:${scope}] ${message}`, detail);
    else console.info(`[SLOVO:${scope}] ${message}`);
  },
  warn(scope: string, message: string, detail?: unknown): void {
    if (!isDev) return;
    if (detail !== undefined) console.warn(`[SLOVO:${scope}] ${message}`, detail);
    else console.warn(`[SLOVO:${scope}] ${message}`);
  },
  error(scope: string, message: string, detail?: unknown): void {
    if (detail !== undefined) console.error(`[SLOVO:${scope}] ${message}`, detail);
    else console.error(`[SLOVO:${scope}] ${message}`);
  },
};
