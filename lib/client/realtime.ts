import Pusher from "pusher-js";

export const REALTIME_CHANNEL = "private-kasir-updates";
export const REALTIME_SALES_EVENT = "kasir:realtime:sales";
export const REALTIME_MENU_EVENT = "kasir:realtime:menu";

let client: Pusher | null = null;
let refs = 0;

export function connectRealtime(): () => void {
  const key = process.env.NEXT_PUBLIC_PUSHER_KEY?.trim();
  const cluster = process.env.NEXT_PUBLIC_PUSHER_CLUSTER?.trim();
  if (typeof window === "undefined" || !key || !cluster) {
    return () => {};
  }

  refs += 1;
  if (!client) {
    client = new Pusher(key, {
      cluster,
      forceTLS: true,
      channelAuthorization: {
        endpoint: "/api/realtime/auth",
        transport: "ajax",
      },
    });

    const channel = client.subscribe(REALTIME_CHANNEL);
    channel.bind("sales:updated", (detail: unknown) => {
      window.dispatchEvent(new CustomEvent(REALTIME_SALES_EVENT, { detail }));
    });
    channel.bind("menu:updated", (detail: unknown) => {
      window.dispatchEvent(new CustomEvent(REALTIME_MENU_EVENT, { detail }));
    });
  }

  let released = false;
  return () => {
    if (released) return;
    released = true;
    refs = Math.max(0, refs - 1);
    if (refs === 0 && client) {
      client.unsubscribe(REALTIME_CHANNEL);
      client.disconnect();
      client = null;
    }
  };
}
