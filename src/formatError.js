import { ERROR_MESSAGES } from "./setup.js"; // add a comment for a conflict

export function formatError(err) {
  const code = err?.code || err?.cause?.code;
  if (code && ERROR_MESSAGES[code]) {
    return `[${code}] ${ERROR_MESSAGES[code]}`;
  }
  return err?.message || String(err);
}
