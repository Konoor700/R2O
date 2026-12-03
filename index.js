const readline = require("node:readline/promises");
const dns = require("node:dns/promises");
const { stdin: input, stdout: output } = require("node:process");
const https = require("node:https");
const { performance } = require("node:perf_hooks");

function fetchPage(link) {
  return new Promise((resolve, reject) => {
    let start = performance.now();
    let totalTime = null;
    let ttfbTime = null;
    const req = https.request(link, (res) => {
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
        tcpTime = connectTime - dnsTime;
      });

      socket.on("secureConnect", () => {
        secureConnectTime = performance.now() - start;
        tlsTime = secureConnectTime - connectTime;
      });
    });

    req.on("error", reject);
    req.end();
  });
}

async function inspectRedirects(startUrl, maxRedirects = 2) {
  let currentUrl = startUrl;
  const steps = [];

  for (let i = 0; i <= maxRedirects; i++) {
    const res = await fetch(currentUrl, { redirect: "manual" });
    const location = res.headers.get("location");

    steps.push({
      step: i + 1,
      url: currentUrl,
      status: res.status,
      location,
    });

    const isRedirect =
      [301, 302, 303, 307, 308].includes(res.status) && Boolean(location);

    if (!isRedirect) {
      break;
    }

    currentUrl = new URL(location, currentUrl).toString();
  }

  return steps;
}

async function main() {
  const rl = readline.createInterface({ input, output });

  try {
    const site = (await rl.question("Whats your site?")).trim();

    const { hostname } = new URL(site);
    const { address, family } = await dns.lookup(hostname, { family: 4 });
    console.log(`DNS: ${hostname}`);
    console.log("IPv%s", family, address);
    const history = await inspectRedirects(site);
    console.log(history);

    await fetchPage(history[0].location);
    rl.close();
  } catch (err) {
    console.log(`Помилка: ${err}`);
  }
}

main();
