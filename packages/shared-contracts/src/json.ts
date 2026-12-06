import { readFileSync } from "node:fs";

export { isRecord } from "./is-record.js";

export function readJson(filePath: string): unknown {
  return parseJson(readFileSync(filePath, "utf8"));
}

function parseJson(text: string): unknown {
  return JSON.parse(text) as unknown;
}
