/**
 * Lightweight, zero-dependency phone notification helper.
 * Supports:
 *  - Discord Bot API (with interactive Approve / Reject buttons via /api/discord/interactions)
 *  - ntfy.sh (iOS/Android push)
 *  - Discord Incoming Webhooks
 *  - Slack Webhooks
 *  - Generic JSON Webhooks
 */
export interface AdminNotification {
  title: string;
  body: string;
  priority?: "default" | "high" | "urgent";
  tags?: string[];
  clickUrl?: string;
}

export interface RestaurantSubmissionAlert {
  restaurantId: string;
  name: string;
  slug: string;
  address: string;
  cuisine?: string | null;
  googleRating?: number | null;
  googleReviewCount?: number | null;
  photoUrl?: string | null;
  submitterLabel?: string;
  siteUrl: string;
}

export function isDiscordBotConfigured(): boolean {
  return Boolean(
    process.env.DISCORD_BOT_TOKEN?.trim() &&
      process.env.DISCORD_ALERTS_CHANNEL_ID?.trim()
  );
}

export function isAdminNotifyConfigured(): boolean {
  if (isDiscordBotConfigured()) return true;
  const url = process.env.ADMIN_NOTIFY_WEBHOOK_URL?.trim();
  return Boolean(url && (url.startsWith("https://") || url.startsWith("http://")));
}

export function getAdminNotifyProvider():
  | "discord-bot"
  | "ntfy"
  | "discord"
  | "slack"
  | "webhook"
  | null {
  if (isDiscordBotConfigured()) return "discord-bot";
  const url = process.env.ADMIN_NOTIFY_WEBHOOK_URL?.trim().toLowerCase();
  if (!url) return null;
  if (url.includes("discord.com/api/webhooks") || url.includes("discordapp.com/api/webhooks")) {
    return "discord";
  }
  if (url.includes("hooks.slack.com")) return "slack";
  if (url.includes("ntfy.sh") || url.includes("/ntfy")) return "ntfy";
  return "webhook";
}

async function sendDiscordBotMessage(body: Record<string, unknown>): Promise<{
  ok: boolean;
  error?: string;
}> {
  const token = process.env.DISCORD_BOT_TOKEN?.trim();
  const channelId = process.env.DISCORD_ALERTS_CHANNEL_ID?.trim();

  if (!token || !channelId) {
    return { ok: false, error: "Discord bot env vars are missing." };
  }

  const res = await fetch(`https://discord.com/api/v10/channels/${channelId}/messages`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bot ${token}`,
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    return {
      ok: false,
      error: `Discord API returned HTTP ${res.status}${errText ? `: ${errText.slice(0, 160)}` : ""}`,
    };
  }

  return { ok: true };
}

export async function notifyAdmin(
  payload: AdminNotification
): Promise<{ ok: boolean; error?: string }> {
  // Prefer Discord Bot if configured
  if (isDiscordBotConfigured()) {
    try {
      return await sendDiscordBotMessage({
        embeds: [
          {
            title: payload.title.slice(0, 250),
            description: payload.body.slice(0, 4000),
            color: payload.priority === "high" || payload.priority === "urgent" ? 0xef4444 : 0xf25a19,
            timestamp: new Date().toISOString(),
          },
        ],
        components: payload.clickUrl
          ? [
              {
                type: 1,
                components: [
                  {
                    type: 2,
                    style: 5, // Link button
                    label: "Open Admin Dashboard",
                    url: payload.clickUrl,
                  },
                ],
              },
            ]
          : undefined,
      });
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : "Failed to send Discord bot alert",
      };
    }
  }

  const webhookUrl = process.env.ADMIN_NOTIFY_WEBHOOK_URL?.trim();
  if (!webhookUrl) {
    return { ok: false, error: "Neither Discord Bot nor ADMIN_NOTIFY_WEBHOOK_URL is configured." };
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

/**
 * Sends a rich pending restaurant submission alert with interactive
 * Approve / Reject buttons when the Discord Bot is configured, or falls
 * back to the standard webhook notification.
 */
export async function notifyAdminRestaurantSubmission(
  submission: RestaurantSubmissionAlert
): Promise<{ ok: boolean; error?: string }> {
  const baseUrl = submission.siteUrl.replace(/\/$/, "");
  const previewUrl = `${baseUrl}/restaurants/${submission.slug}`;
  const adminUrl = `${baseUrl}/admin`;

  if (isDiscordBotConfigured()) {
    const fields: { name: string; value: string; inline?: boolean }[] = [
      { name: "Address", value: submission.address.slice(0, 1000), inline: false },
    ];
    if (submission.cuisine) {
      fields.push({ name: "Cuisine", value: submission.cuisine.slice(0, 100), inline: true });
    }
    if (submission.googleRating !== null && submission.googleRating !== undefined) {
      fields.push({
        name: "Google Rating",
        value: `⭐ ${submission.googleRating}${
          submission.googleReviewCount ? ` (${submission.googleReviewCount})` : ""
        }`,
        inline: true,
      });
    }
    if (submission.submitterLabel) {
      fields.push({ name: "Submitted by", value: submission.submitterLabel, inline: true });
    }
    fields.push({ name: "Status", value: "⏳ Pending review", inline: false });

    const safeThumb =
      submission.photoUrl && submission.photoUrl.startsWith("https://")
        ? { url: submission.photoUrl }
        : undefined;

    try {
      return await sendDiscordBotMessage({
        embeds: [
          {
            title: `New Restaurant Submission: ${submission.name}`.slice(0, 250),
            color: 0xf59e0b, // amber pending
            fields,
            thumbnail: safeThumb,
            timestamp: new Date().toISOString(),
            footer: { text: "ComePR Moderation Queue" },
          },
        ],
        components: [
          {
            type: 1, // Action row
            components: [
              {
                type: 2, // Button
                style: 3, // Success (green)
                label: "Approve",
                custom_id: `rest_approve:${submission.restaurantId}`,
              },
              {
                type: 2, // Button
                style: 4, // Danger (red)
                label: "Reject & Delete",
                custom_id: `rest_reject:${submission.restaurantId}`,
              },
              {
                type: 2, // Link button
                style: 5,
                label: "Preview",
                url: previewUrl,
              },
            ],
          },
        ],
      });
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : "Failed to send Discord submission card",
      };
    }
  }

  return notifyAdmin({
    title: "ComePR: Pending Restaurant Submission",
    body: `${submission.name} (${submission.address}) is waiting for approval in the Admin Queue.`,
    priority: "default",
    tags: ["round_pushpin"],
    clickUrl: adminUrl,
  });
}
