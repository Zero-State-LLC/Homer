import { isRecord } from "@zs-home/shared-contracts/workers";

export function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (!isRecord(value)) return false;
  const prototype: unknown = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) return false;
  // Parsed JSON has data properties. A getter could change evidence after validation.
  return Object.values(Object.getOwnPropertyDescriptors(value)).every((field) => "value" in field);
}

export function validRepo(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^Zero-State-LLC\/(?!(?:\.|\.\.)$)[A-Za-z0-9._-]{1,100}$/.test(value)
  );
}

export function utc(
  value: unknown,
  precision: "milliseconds" | "nanoseconds" = "milliseconds",
): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,9})?Z$/.test(value))
    return false;
  if (precision === "milliseconds" && value.length > "YYYY-MM-DDTHH:mm:ss.sssZ".length)
    return false;
  const time = Date.parse(value);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 19) === value.slice(0, 19);
}
