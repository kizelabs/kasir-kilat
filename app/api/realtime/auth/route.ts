import { fail, sessionRole } from "../../../../lib/server/auth";
import { getPusherConfig, REALTIME_CHANNEL, signChannelAuth } from "../../../../lib/server/realtime";

const SOCKET_ID = /^\d+\.\d+$/;

export async function POST(request: Request) {
  const role = await sessionRole();
  if (!role) return fail(403, "Belum masuk");

  const config = getPusherConfig();
  if (!config) return fail(503, "Realtime belum dikonfigurasi");

  let socketId = "";
  let channelName = "";
  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    const body = await request.json().catch(() => null);
    socketId = typeof body?.socket_id === "string" ? body.socket_id.trim() : "";
    channelName = typeof body?.channel_name === "string" ? body.channel_name.trim() : "";
  } else {
    const text = await request.text().catch(() => "");
    const params = new URLSearchParams(text);
    socketId = (params.get("socket_id") ?? "").trim();
    channelName = (params.get("channel_name") ?? "").trim();
  }

  if (!SOCKET_ID.test(socketId) || channelName !== REALTIME_CHANNEL) {
    return fail(403, "Akses channel ditolak");
  }

  return Response.json({
    auth: signChannelAuth(socketId, channelName, config.key, config.secret),
  });
}
