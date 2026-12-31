import { createHash, createHmac } from "node:crypto";

export const REALTIME_CHANNEL = "private-kasir-updates";
export type RealtimeEvent = "sales:updated" | "menu:updated";

export interface PusherConfig {
  appId: string;
  key: string;
  secret: string;
  cluster: string;
}

export function getPusherConfig(): PusherConfig | null {
  const appId = process.env.PUSHER_APP_ID?.trim() ?? "";
  const secret = process.env.PUSHER_SECRET?.trim() ?? "";
  const key = (process.env.PUSHER_KEY || process.env.NEXT_PUBLIC_PUSHER_KEY)?.trim() ?? "";
  const cluster = (process.env.PUSHER_CLUSTER || process.env.NEXT_PUBLIC_PUSHER_CLUSTER)?.trim() ?? "";
  if (!appId || !key || !secret || !cluster) return null;
  return { appId, key, secret, cluster };
}

export function signChannelAuth(socketId: string, channelName: string, key: string, secret: string): string {
  const signature = createHmac("sha256", secret).update(`${socketId}:${channelName}`).digest("hex");
  return `${key}:${signature}`;
}

export function buildPublishRequest(
  config: PusherConfig,
  event: RealtimeEvent,
  payload: Record<string, unknown>,
  timestamp = Math.floor(Date.now() / 1000),
) {
  const path = `/apps/${config.appId}/events`;
  const body = JSON.stringify({
    name: event,
    channels: [REALTIME_CHANNEL],
    data: JSON.stringify(payload),
  });
  const bodyMd5 = createHash("md5").update(body).digest("hex");
  const query = `auth_key=${config.key}&auth_timestamp=${timestamp}&auth_version=1.0&body_md5=${bodyMd5}`;
  const signature = createHmac("sha256", config.secret)
    .update(`POST\n${path}\n${query}`)
    .digest("hex");
  const url = `https://api-${config.cluster}.pusher.com${path}?${query}&auth_signature=${signature}`;
  return { url, body };
}

export async function publishRealtimeEvent(
  event: RealtimeEvent,
  payload: Record<string, unknown> = {},
): Promise<boolean> {
  const config = getPusherConfig();
  if (!config) return false;
  try {
    const { url, body } = buildPublishRequest(config, event, { ...payload, at: Date.now() });
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      signal: AbortSignal.timeout(3000),
    });
    return response.ok;
  } catch {
    return false;
  }
}
