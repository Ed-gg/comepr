/**
 * Lightweight, zero-dependency phone notification helper.
 * Supports ntfy.sh (iOS/Android push), Discord webhooks, Slack webhooks,
 * or any generic JSON webhook endpoint via ADMIN_NOTIFY_WEBHOOK_URL.
 */
export interface AdminNotification {
  title: string;
  body: string;
  priority?: "default" | "high" | "urgent";
  tags?: string[];
  clickUrl?: string;
}

export function isAdminNotifyConfigured(): boolean {
  const url = process.env.ADMIN_NOTIFY_WEBHOOK_URL?.trim();
  return Boolean(url && (url.startsWith("https://") || url.startsWith("http://")));
}

export function getAdminNotifyProvider(): "ntfy" | "discord" | "slack" | "webhook" | null {
  const url = process.env.ADMIN_NOTIFY_WEBHOOK_URL?.trim().toLowerCase();
  if (!url) return null;
  if (url.includes("discord.com/api/webhooks") || url.includes("discordapp.com/api/webhooks")) {
    return "discord";
  }
  if (url.includes("hooks.slack.com")) return "slack";
  if (url.includes("ntfy.sh") || url.includes("/ntfy")) return "ntfy";
  return "webhook";
}

export async function notifyAdmin(payload: AdminNotification): Promise<{ ok: boolean; error?: string }> {
  const webhookUrl = process.env.ADMIN_NOTIFY_WEBHOOK_URL?.trim();
  if (!webhookUrl) {
    return { ok: false, error: "ADMIN_NOTIFY_WEBHOOK_URL is not configured." };
  }

  const provider = getAdminNotifyProvider();

  try {
    let res: Response;

    if (provider === "discord") {
      const content = [
        `**${payload.title}**`,
        payload.body,
        payload.clickUrl ? payload.clickUrl : null,
      ]
        .filter(Boolean)
        .join("\n");

      res = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: content.slice(0, 1900) }),
      });
    } else if (provider === "slack") {
      const text = [
        `*${payload.title}*`,
        payload.body,
        payload.clickUrl ? `<${payload.clickUrl}|Open Admin Dashboard>` : null,
      ]
        .filter(Boolean)
        .join("\n");

      res = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
    } else if (provider === "ntfy") {
      const headers: Record<string, string> = {
        Title: payload.title,
        Priority: payload.priority || "default",
      };
      if (payload.tags && payload.tags.length > 0) {
        headers.Tags = payload.tags.join(",");
      }
      if (payload.clickUrl) {
        headers.Click = payload.clickUrl;
      }
      res = await fetch(webhookUrl, {
        method: "POST",
        headers,
        body: payload.body,
      });
    } else {
      res = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
    }

    if (!res.ok) {
      return { ok: false, error: `Webhook returned HTTP ${res.status}` };
    }

    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Failed to send notification" };
  }
}
