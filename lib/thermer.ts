import type { PrintLine } from "./receipt.ts";

export const THERMER_SCHEME = "thermer://";
export const THERMER_APP_STORE_URL = "https://apps.apple.com/us/app/id1599863946";

export interface ThermerTextEntry {
  type: 0;
  content: string;
  bold: 0 | 1;
  align: 0 | 1 | 2;
  format: 0 | 1 | 2 | 3 | 4;
}

/**
 * Formats PrintLine[] into Thermer's iOS custom schema JSON dictionary
 * (`[Int: PrintEntry]` as documented in tussharmate/ios-thermer-custom-schema).
 */
export function toThermerJson(lines: PrintLine[]): Record<string, ThermerTextEntry> {
  const entries: ThermerTextEntry[] = lines.map((line) => ({
    type: 0,
    content: line.text.length > 0 ? line.text : " ",
    bold: line.bold ? 1 : 0,
    align: line.center ? 1 : 0,
    format: line.huge || line.big ? 2 : line.tall ? 1 : 0,
  }));

  // Trailing empty lines so the thermal paper feeds cleanly past the tear bar.
  entries.push(
    { type: 0, content: " ", bold: 0, align: 0, format: 0 },
    { type: 0, content: " ", bold: 0, align: 0, format: 0 },
  );

  const result: Record<string, ThermerTextEntry> = {};
  for (let i = 0; i < entries.length; i++) {
    result[String(i)] = entries[i];
  }
  return result;
}

export function thermerPrintUrl(lines: PrintLine[]): string {
  const json = JSON.stringify(toThermerJson(lines));
  return `${THERMER_SCHEME}?data=${encodeURIComponent(json)}`;
}
