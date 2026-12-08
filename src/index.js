import dns from "dns/promises";
import { DEFAULT_TIMEOUT_MS } from "./setup.js";
import { formatError } from "./formatError.js";
import { fetchPage } from "./fetchPage.js";

function parseArgs(argv) {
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

async function inspectRedirects(
  startUrl,
  maxRedirects = 10,
  timeoutMs = DEFAULT_TIMEOUT_MS,
) {
  let currentUrl = new URL(startUrl).toString();
  const visited = new Set([currentUrl]);
  const steps = [];

  for (let i = 0; i <= maxRedirects; i++) {
    const res = await fetchPage(currentUrl, timeoutMs);
    const location = res.headers?.location || null;

    steps.push({
      step: i + 1,
      url: currentUrl,
      status: res.statusCode,
      location,
    });

    const isRedirect =
      [301, 302, 303, 307, 308].includes(res.statusCode) && Boolean(location);

    if (!isRedirect) {
      break;
    }

    if (i === maxRedirects) {
      throw new Error(`Перевищено ліміт редиректів (${maxRedirects})`);
    }

    const nextUrl = new URL(location, currentUrl).toString();
    if (visited.has(nextUrl)) {
      throw new Error(`Виявлено цикл редиректів на URL: ${nextUrl}`);
    }

    visited.add(nextUrl);
    currentUrl = nextUrl;
  }

  return steps;
}

async function main() {
  const { site, timeoutMs } = parseArgs(process.argv);

  try {
    const { hostname } = new URL(site);
    const records = await dns.lookup(hostname, { all: true });
    console.log(`DNS: ${hostname}`);
    for (const { address, family } of records) {
      console.log(`IPv${family} ${address}`);
    }
    const history = await inspectRedirects(site, 10, timeoutMs);
    console.log(history);
  } catch (err) {
    console.error("Помилка:", formatError(err));
    process.exitCode = 1;
  }
}

main();
