import { escpos, type PrintLine } from "../receipt";
import { THERMER_SCHEME, thermerPrintUrl } from "../thermer";

// GATT services used by common 58mm BLE receipt printers.
const SERVICES = [
  "000018f0-0000-1000-8000-00805f9b34fb",
  "0000ff00-0000-1000-8000-00805f9b34fb",
  "0000ffe0-0000-1000-8000-00805f9b34fb",
  "0000fee7-0000-1000-8000-00805f9b34fb",
  "49535343-fe7d-4ae5-8fa9-9fafd205e455",
  "e7810a71-73ae-499d-8c15-faa9aef0c3f2",
];
const CHUNK = 100;
const THERMER_DETECT_TIMEOUT_MS = 1600;

let device: any = null;
let target: any = null;

export class ThermerNotInstalledError extends Error {
  constructor() {
    super("Aplikasi Thermer belum terpasang di perangkat ini.");
    this.name = "ThermerNotInstalledError";
  }
}

export const isIosDevice = () =>
  typeof navigator !== "undefined" &&
  (/iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));

export const bluetoothSupported = () => typeof navigator !== "undefined" && "bluetooth" in navigator;
export const thermerSupported = () => isIosDevice() && !bluetoothSupported();
export const printerName = () => (device?.name as string | undefined) ?? "";

function launchThermer(url: string): Promise<void> {
  return new Promise((resolve, reject) => {
    let leftPage = false;
    let settled = false;

    const cleanup = () => {
      window.removeEventListener("pagehide", onLeave);
      window.removeEventListener("blur", onLeave);
      document.removeEventListener("visibilitychange", onVisibility);
      clearTimeout(timer);
    };

    const onLeave = () => {
      if (settled) return;
      leftPage = true;
      settled = true;
      cleanup();
      resolve();
    };

    const onVisibility = () => {
      if (document.hidden) onLeave();
    };

    window.addEventListener("pagehide", onLeave);
    window.addEventListener("blur", onLeave);
    document.addEventListener("visibilitychange", onVisibility);

    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.style.display = "none";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      if (leftPage || document.hidden) resolve();
      else reject(new ThermerNotInstalledError());
    }, THERMER_DETECT_TIMEOUT_MS);
  });
}

export async function openThermerApp() {
  await launchThermer(THERMER_SCHEME);
}

async function findWritable(server: any) {
  for (const service of await server.getPrimaryServices()) {
    for (const characteristic of await service.getCharacteristics()) {
      const { write, writeWithoutResponse } = characteristic.properties;
      if (write || writeWithoutResponse) return characteristic;
    }
  }
  throw new Error("Perangkat ini bukan printer yang didukung.");
}

async function connect() {
  const server = device.gatt.connected ? device.gatt : await device.gatt.connect();
  target = await findWritable(server);
}

export async function choosePrinter() {
  if (thermerSupported()) {
    await openThermerApp();
    return;
  }
  if (!bluetoothSupported()) throw new Error("Browser ini tidak mendukung Bluetooth. Gunakan Chrome di Android.");
  device?.gatt?.disconnect();
  target = null;
  device = await (navigator as any).bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: SERVICES });
  device.addEventListener("gattserverdisconnected", () => (target = null));
  await connect();
}

export async function print(lines: PrintLine[]) {
  if (thermerSupported()) {
    await launchThermer(thermerPrintUrl(lines));
    return;
  }

  if (!device) await choosePrinter();
  else if (!target) await connect();
  const data = escpos(lines);
  for (let i = 0; i < data.length; i += CHUNK) {
    const chunk = data.slice(i, i + CHUNK);
    if (target.properties.write) await target.writeValueWithResponse(chunk);
    else {
      await target.writeValueWithoutResponse(chunk);
      await new Promise((resolve) => setTimeout(resolve, 30));
    }
  }
}
