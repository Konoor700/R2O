import { DEFAULT_TIMEOUT_MS } from "./setup.js";
import https from "node:https";
import http from "node:http";
import { performance } from "node:perf_hooks";

export function fetchPage(link, timeoutMs = DEFAULT_TIMEOUT_MS) {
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
