import { DEFAULT_TIMEOUT_MS } from "./setup.js";
export function parseArgs(argv) {
  const args = argv.slice(2);
  let site = null;
  let timeoutMs = DEFAULT_TIMEOUT_MS;

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];

    if (arg === "--timeout") {
      timeoutMs = Number(args[++i]);
    } else if (arg.startsWith("--timeout=")) {
      timeoutMs = Number(arg.split("=")[1]);
    } else if (!arg.startsWith("-") && !site) {
      site = arg;
    }
  }

  if (!site) {
    console.error("Використання: node index.js <url> [--timeout <ms>]");
    process.exit(1);
  }

  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    console.error("Некоректне значення --timeout: вкажи число більше 0 (у мс)");
    process.exit(1);
  }

  return { site: site.trim(), timeoutMs };
}
