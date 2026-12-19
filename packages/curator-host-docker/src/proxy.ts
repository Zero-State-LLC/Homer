/**
 * Scripts run by the proxy image (a pinned Node image). Both are trusted, written by the runner,
 * and mounted read-only. Neither takes input from the agent except proxy requests.
 */

/** The proxy port on the internal network. */
export const PROXY_PORT = 3128;
export const PROXY_UPSTREAM_MARKER = "homer-curator-provider-response";

/**
 * An HTTPS CONNECT proxy that allows only exact host names on port 443. Arguments: listen
 * address, port, then the allowed host names. Plain HTTP requests are refused.
 */
export const PROXY_SCRIPT = `import dns from "node:dns/promises";
import http from "node:http";
import net from "node:net";

const CONNECT_TIMEOUT_MS = 10_000;
const IDLE_TIMEOUT_MS = 60_000;
const HOST_LABEL = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/;
const validHost = (host) =>
  host !== "" &&
  net.isIP(host) === 0 &&
  host.split(".").every((label) => HOST_LABEL.test(label));
const isBlockedIpv4 = (addr) => {
  const parts = addr.split(".").map((part) => Number(part));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
  const [a, b, c] = parts;
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 0 && (c === 0 || c === 2)) ||
    (a === 192 && b === 88 && c === 99) ||
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19)) ||
    (a === 198 && b === 51 && c === 100) ||
    (a === 203 && b === 0 && c === 113)
  );
};
const expandIpv6 = (addr) => {
  const lower = addr.toLowerCase();
  const zoneIndex = lower.indexOf("%");
  const clean = zoneIndex === -1 ? lower : lower.slice(0, zoneIndex);
  let normalized = clean;
  const lastColon = clean.lastIndexOf(":");
  if (clean.includes(".") && lastColon !== -1) {
    const tail = clean.slice(lastColon + 1);
    const octets = tail.split(".").map((part) => Number(part));
    if (octets.length !== 4 || octets.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return null;
    const hi = ((octets[0] << 8) | octets[1]).toString(16);
    const lo = ((octets[2] << 8) | octets[3]).toString(16);
    normalized = clean.slice(0, lastColon + 1) + hi + ":" + lo;
  }
  const halves = normalized.split("::");
  if (halves.length > 2) return null;
  const left = halves[0] === "" ? [] : halves[0].split(":");
  const right = halves.length === 2 && halves[1] !== "" ? halves[1].split(":") : [];
  const missing = 8 - left.length - right.length;
  if (halves.length === 1 ? missing !== 0 : missing < 1) return null;
  const groups = [...left, ...Array(Math.max(0, missing)).fill("0"), ...right];
  if (groups.length !== 8) return null;
  const values = groups.map((group) => (/^[0-9a-f]{1,4}$/.test(group) ? parseInt(group, 16) : -1));
  return values.some((v) => v < 0) ? null : values;
};
const isBlockedIp = (addr) => {
  const family = net.isIP(addr);
  if (family === 4) return isBlockedIpv4(addr);
  if (family !== 6) return true;
  const h = expandIpv6(addr);
  if (h === null) return true;
  const allZeroPrefix5 = h[0] === 0 && h[1] === 0 && h[2] === 0 && h[3] === 0 && h[4] === 0;
  if (allZeroPrefix5 && h[5] === 0xffff) {
    const v4 = [h[6] >> 8, h[6] & 0xff, h[7] >> 8, h[7] & 0xff].join(".");
    return isBlockedIpv4(v4);
  }
  if (allZeroPrefix5 && h[5] === 0) return true;
  if (h[0] === 0x0064 && h[1] === 0xff9b && (h[2] === 1 || (h[2] === 0 && h[3] === 0 && h[4] === 0 && h[5] === 0))) return true;
  if (h[0] === 0x0100 && h[1] === 0 && h[2] === 0 && h[3] === 0) return true;
  if (h[0] === 0x2001 && (h[1] === 0 || h[1] === 0x0db8)) return true;
  if (h[0] === 0x2002) return true;
  if ((h[0] & 0xfe00) === 0xfc00) return true;
  if ((h[0] & 0xffc0) === 0xfe80) return true;
  if ((h[0] & 0xff00) === 0xff00) return true;
  return false;
};

const [listenHost, portText, ...hosts] = process.argv.slice(2);
const allowed = new Set(hosts.map((host) => host.toLowerCase()).filter(validHost));
let observedUpstream = false;
const deny = (socket) => {
  if (!socket.destroyed) socket.end("HTTP/1.1 403 Forbidden\\r\\n\\r\\n");
};
const server = http.createServer((request, response) => {
  response.writeHead(403).end();
});
server.headersTimeout = 10_000;
server.requestTimeout = 30_000;
server.on("connect", (request, socket, head) => {
  const match = /^([A-Za-z0-9.-]+):443$/.exec(request.url ?? "");
  const host = match ? match[1].toLowerCase() : "";
  if (!validHost(host) || !allowed.has(host)) {
    deny(socket);
    return;
  }
  let upstream;
  const closeBoth = () => {
    if (upstream) upstream.destroy();
    socket.destroy();
  };
  socket.setTimeout(IDLE_TIMEOUT_MS, closeBoth);
  socket.on("error", closeBoth);
  socket.on("close", () => {
    if (upstream) upstream.destroy();
  });
  void dns
    .lookup(host, { all: true, verbatim: true })
    .then((addresses) => {
      if (
        !Array.isArray(addresses) ||
        addresses.length === 0 ||
        !addresses.every((entry) => !isBlockedIp(entry.address))
      ) {
        deny(socket);
        return;
      }
      if (socket.destroyed || !socket.writable) return;
      const target = addresses[0];
      upstream = net.connect({ host: target.address, port: 443, family: target.family });
      upstream.setTimeout(CONNECT_TIMEOUT_MS, closeBoth);
      upstream.on("connect", () => {
        if (socket.destroyed || !socket.writable) {
          upstream.destroy();
          return;
        }
        upstream.setTimeout(IDLE_TIMEOUT_MS, closeBoth);
        socket.write("HTTP/1.1 200 Connection Established\\r\\n\\r\\n");
        if (head.length > 0) upstream.write(head);
        upstream.pipe(socket);
        socket.pipe(upstream);
      });
      upstream.once("data", () => {
        if (!observedUpstream) console.log("${PROXY_UPSTREAM_MARKER}");
        observedUpstream = true;
      });
      upstream.on("error", closeBoth);
      upstream.on("close", () => socket.destroy());
    })
    .catch(() => deny(socket));
});
server.on("clientError", (error, socket) => socket.destroy());
server.listen(Number(portText), listenHost);
`;

/**
 * Exit codes of the egress probe, run on the internal network before each session: a direct
 * connection out must fail, and the proxy must answer.
 */
export const PROBE_OK = 0;
export const PROBE_EGRESS_OPEN = 2;
export const PROBE_NO_PROXY = 3;

/** Arguments: proxy address, proxy port, then a public address to try directly. */
export const PROBE_SCRIPT = `import net from "node:net";

const [proxyHost, proxyPort, outside] = process.argv.slice(2);
const attempt = (port, host) =>
  new Promise((resolve) => {
    const socket = net.connect({ port, host, timeout: 3000 });
    socket.on("connect", () => { socket.destroy(); resolve(true); });
    socket.on("timeout", () => { socket.destroy(); resolve(false); });
    socket.on("error", () => resolve(false));
  });
if (await attempt(443, outside)) process.exit(${PROBE_EGRESS_OPEN});
for (let tries = 0; tries < 20; tries++) {
  if (await attempt(Number(proxyPort), proxyHost)) process.exit(${PROBE_OK});
  await new Promise((resolve) => setTimeout(resolve, 250));
}
process.exit(${PROBE_NO_PROXY});
`;
