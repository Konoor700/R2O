const dns = require("node:dns/promises");
const https = require("node:https");
const http = require("node:http");
const { performance } = require("node:perf_hooks");

const DEFAULT_TIMEOUT_MS = 10000;

const ERROR_MESSAGES = {
  ENOTFOUND: "Домен не знайдено (помилка DNS)",
  ECONNREFUSED: "З'єднання відхилено сервером",
  ETIMEDOUT: "Перевищено час очікування з'єднання",
  ECONNRESET: "З'єднання розірвано з боку сервера",
  EHOSTUNREACH: "Хост недосяжний",
  DEPTH_ZERO_SELF_SIGNED_CERT: "Самопідписаний TLS-сертифікат",
  UNABLE_TO_VERIFY_LEAF_SIGNATURE: "Не вдалося перевірити TLS-сертифікат",
};

function formatError(err) {
  const code = err?.code || err?.cause?.code;
  if (code && ERROR_MESSAGES[code]) {
    return `[${code}] ${ERROR_MESSAGES[code]}`;
  }
  return err?.message || String(err);
}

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
    console.error(
      "Використання: node index.js <url> [--timeout <ms>]",
    );
    process.exit(1);
  }

  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    console.error("Некоректне значення --timeout: вкажи число більше 0 (у мс)");
    process.exit(1);
  }

  return { site: site.trim(), timeoutMs };
}

function fetchPage(link, timeoutMs = DEFAULT_TIMEOUT_MS) {
  return new Promise((resolve, reject) => {
    const parsedLink = new URL(link);
    const client = parsedLink.protocol === "http:" ? http : https;
    let start = performance.now();
    let totalTime = null;
    let ttfbTime = null;

    const options = {
      protocol: parsedLink.protocol,
      hostname: parsedLink.hostname,
      port: parsedLink.port || (parsedLink.protocol === "http:" ? 80 : 443),
      path: `${parsedLink.pathname}${parsedLink.search}`,
      method: "GET",
      agent: false,
    };

    const req = client.request(options, (res) => {
      res.once("data", () => {
        ttfbTime = performance.now() - start;
      });

      res.on("data", () => {});

      res.on("end", () => {
        totalTime = performance.now() - start;
        const roundMs = (val) =>
          typeof val === "number" ? Math.round(val) : null;
        const cookiesList = Array.isArray(res.headers["set-cookie"])
          ? res.headers["set-cookie"]
          : res.headers["set-cookie"]
            ? [res.headers["set-cookie"]]
            : [];

        console.log(
          `Response ${link}\n`,
          `HTTP/${res.httpVersion} ${res.statusCode} ${res.statusMessage}\n`,
          `content-type ${res.headers["content-type"]}\n`,
          `cache-control ${res.headers["cache-control"]}\n`,
          `server ${res.headers["server"]}\n`,
          `set-cookie ${cookiesList.length}\n`,
          `content-length ${res.headers["content-length"]}\n`,
          `---------------\n`,
          "Timings\n",
          `  DNS lookup      ${roundMs(dnsTime)} ms\n` +
            `  TCP connect     ${roundMs(tcpTime)} ms\n` +
            `  TLS handshake   ${roundMs(tlsTime)} ms\n` +
            `  TTFB            ${roundMs(ttfbTime)} ms\n` +
            `  Total           ${roundMs(totalTime)} ms`,
        );
        resolve({
          statusCode: res.statusCode,
          cookiesCount: cookiesList.length,
          headers: res.headers,
          timings: {
            dns: roundMs(dnsTime),
            tcp: roundMs(tcpTime),
            tls: roundMs(tlsTime),
            ttfb: roundMs(ttfbTime),
            total: roundMs(totalTime),
          },
        });
      });

      res.on("error", reject);
    });

    req.setTimeout(timeoutMs, () => {
      const err = new Error(`Запит перевищив ліміт часу (${timeoutMs} ms)`);
      err.code = "ETIMEDOUT";
      req.destroy(err);
    });

    let dnsTime = null;
    let connectTime = null;
    let secureConnectTime = null;
    let tlsTime = null;
    let tcpTime = null;

    req.on("socket", (socket) => {
      socket.on("lookup", () => {
        dnsTime = performance.now() - start;
      });

      socket.on("connect", () => {
        connectTime = performance.now() - start;
        tcpTime = dnsTime !== null ? connectTime - dnsTime : connectTime;
      });

      socket.on("secureConnect", () => {
        secureConnectTime = performance.now() - start;
        tlsTime =
          connectTime !== null
            ? secureConnectTime - connectTime
            : secureConnectTime;
      });
    });

    req.on("error", reject);
    req.end();
  });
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