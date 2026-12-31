import { escpos, type PrintLine } from "../receipt";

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

let device: any = null;
let target: any = null;

export const bluetoothSupported = () => typeof navigator !== "undefined" && "bluetooth" in navigator;
export const printerName = () => (device?.name as string | undefined) ?? "";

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
  if (!bluetoothSupported()) throw new Error("Browser ini tidak mendukung Bluetooth. Gunakan Chrome di Android.");
  device?.gatt?.disconnect();
  target = null;
  device = await (navigator as any).bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: SERVICES });
  device.addEventListener("gattserverdisconnected", () => (target = null));
  await connect();
}

export async function print(lines: PrintLine[]) {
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
