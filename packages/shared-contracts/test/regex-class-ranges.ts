export interface SuspiciousRange {
  readonly range: string;
  readonly reason: string;
}

const LITERAL_ENDPOINT = /^[A-Za-z0-9]$/;
const ESCAPED_ENDPOINT = /^\\(?:u[0-9A-Fa-f]{4}|x[0-9A-Fa-f]{2}|u\{[0-9A-Fa-f]+\})$/;

function isSafeEndpoint(endpoint: string): boolean {
  return LITERAL_ENDPOINT.test(endpoint) || ESCAPED_ENDPOINT.test(endpoint);
}

function readAtom(source: string, at: number): string {
  if (source[at] !== "\\") return source.slice(at, at + 1);
  const unicode = /^\\u(?:\{[0-9A-Fa-f]+\}|[0-9A-Fa-f]{4})|^\\x[0-9A-Fa-f]{2}/.exec(
    source.slice(at),
  );
  return unicode ? unicode[0] : source.slice(at, at + 2);
}

/**
 * Finds `a-b` ranges inside a character class whose endpoint is not an ASCII letter, a digit or a
 * `\uXXXX` / `\xXX` escape. `[\s\^@-\^_]` is the case that matters: `@-\^` is a range from 0x40 to
 * 0x5E, which swallows every uppercase letter. A trailing or leading `-` is a literal and is fine.
 */
export function suspiciousClassRanges(pattern: string): SuspiciousRange[] {
  const found: SuspiciousRange[] = [];
  let at = 0;
  while (at < pattern.length) {
    if (pattern[at] === "\\") {
      at += 2;
      continue;
    }
    if (pattern[at] !== "[") {
      at += 1;
      continue;
    }
    at += 1;
    if (pattern[at] === "^") at += 1;
    let first = true;
    while (at < pattern.length && (pattern[at] !== "]" || first)) {
      first = false;
      const from = readAtom(pattern, at);
      const next = at + from.length;
      if (pattern[next] === "-" && next + 1 < pattern.length && pattern[next + 1] !== "]") {
        const to = readAtom(pattern, next + 1);
        if (!isSafeEndpoint(from) || !isSafeEndpoint(to)) {
          found.push({
            range: `${from}-${to}`,
            reason: `range endpoint ${isSafeEndpoint(from) ? to : from} is punctuation or a short escape`,
          });
        }
        at = next + 1 + to.length;
      } else {
        at = next;
      }
    }
    at += 1;
  }
  return found;
}
