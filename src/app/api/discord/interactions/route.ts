import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { after, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { invalidateCatalogCache } from "@/lib/restaurants-server";
import { getSiteUrl } from "@/lib/site-url";

export const runtime = "nodejs";

// ASN.1 DER SubjectPublicKeyInfo header for a raw 32-byte Ed25519 public key
const ED25519_SPKI_PREFIX = Buffer.from("302a300506032b6570032100", "hex");

function verifyDiscordSignature(
  rawBody: string,
  signatureHex: string,
  timestamp: string,
  publicKeyHex: string
): boolean {
  try {
    const publicKeyDer = Buffer.concat([
      ED25519_SPKI_PREFIX,
      Buffer.from(publicKeyHex.trim(), "hex"),
    ]);
    const publicKey = crypto.createPublicKey({
      key: publicKeyDer,
      format: "der",
      type: "spki",
    });
    const message = Buffer.from(`${timestamp}${rawBody}`, "utf8");
    const signature = Buffer.from(signatureHex.trim(), "hex");
    return crypto.verify(null, message, publicKey, signature);
  } catch {
    return false;
  }
}

interface DiscordEmbedField {
  name: string;
  value: string;
  inline?: boolean;
}

interface DiscordEmbed {
  title?: string;
  description?: string;
  color?: number;
  fields?: DiscordEmbedField[];
  thumbnail?: { url?: string };
  timestamp?: string;
  footer?: { text?: string };
}

interface DiscordInteraction {
  type: number;
  application_id?: string;
  token?: string;
  channel_id?: string;
  data?: {
    custom_id?: string;
  };
  member?: {
    user?: {
      id?: string;
      username?: string;
    };
  };
  user?: {
    id?: string;
    username?: string;
  };
  message?: {
    id?: string;
    channel_id?: string;
    embeds?: DiscordEmbed[];
  };
}

function isAuthorizedDiscordAdmin(userId: string | undefined): boolean {
  const allowedRaw = process.env.DISCORD_ADMIN_USER_ID?.trim();
  // Always fail closed if DISCORD_ADMIN_USER_ID isn't configured
  if (!allowedRaw || !userId) return false;
  const allowedIds = allowedRaw
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
  return allowedIds.includes(userId);
}

function updateStatusField(
  embeds: DiscordEmbed[] | undefined,
  statusText: string,
  color: number
): DiscordEmbed[] {
  const raw = embeds?.[0] ?? {};
  // Copy ONLY writable Discord embed fields (strip read-only fields like proxy_url/type)
  const fields: DiscordEmbedField[] = (raw.fields ?? [])
    .filter((f) => typeof f.name === "string" && typeof f.value === "string")
    .map((f) => ({
      name: f.name,
      value: f.name === "Status" ? statusText : f.value,
      inline: Boolean(f.inline),
    }));

  if (!fields.some((f) => f.name === "Status")) {
    fields.push({ name: "Status", value: statusText, inline: false });
  }

  const sanitized: DiscordEmbed = { color, fields };
  if (raw.title) sanitized.title = raw.title.slice(0, 250);
  if (raw.description) sanitized.description = raw.description.slice(0, 4000);
  if (raw.thumbnail?.url && raw.thumbnail.url.startsWith("https://")) {
    sanitized.thumbnail = { url: raw.thumbnail.url };
  }
  if (raw.footer?.text) sanitized.footer = { text: raw.footer.text.slice(0, 2000) };
  if (raw.timestamp) sanitized.timestamp = raw.timestamp;

  return [sanitized];
}

async function editOriginalInteractionMessage(
  applicationId: string,
  token: string,
  body: Record<string, unknown>,
  fallbackTarget?: { channelId?: string; messageId?: string }
) {
  const res = await fetch(
    `https://discord.com/api/v10/webhooks/${applicationId}/${token}/messages/@original`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    console.error("Discord PATCH @original failed:", res.status, errText);

    // Fallback: edit via Bot Token if channelId & messageId are present
    const botToken = process.env.DISCORD_BOT_TOKEN?.trim();
    if (botToken && fallbackTarget?.channelId && fallbackTarget?.messageId) {
      const botRes = await fetch(
        `https://discord.com/api/v10/channels/${fallbackTarget.channelId}/messages/${fallbackTarget.messageId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bot ${botToken}`,
          },
          body: JSON.stringify(body),
        }
      );
      if (!botRes.ok) {
        console.error(
          "Discord bot PATCH fallback failed:",
          botRes.status,
          await botRes.text().catch(() => "")
        );
      }
    }
  }
}

async function sendFollowupMessage(
  applicationId: string,
  token: string,
  content: string,
  ephemeral = false
) {
  const res = await fetch(
    `https://discord.com/api/v10/webhooks/${applicationId}/${token}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        content: content.slice(0, 1900),
        flags: ephemeral ? 64 : undefined,
      }),
    }
  );
  if (!res.ok) {
    console.error(
      "Discord followup message failed:",
      res.status,
      await res.text().catch(() => "")
    );
  }
}

export async function POST(request: Request) {
  const publicKey = process.env.DISCORD_PUBLIC_KEY?.trim();
  if (!publicKey) {
    return NextResponse.json({ error: "DISCORD_PUBLIC_KEY not configured" }, { status: 500 });
  }

  const signature = request.headers.get("x-signature-ed25519") || "";
  const timestamp = request.headers.get("x-signature-timestamp") || "";
  const rawBody = await request.text();

  if (
    !signature ||
    !timestamp ||
    !verifyDiscordSignature(rawBody, signature, timestamp, publicKey)
  ) {
    return NextResponse.json({ error: "Invalid request signature" }, { status: 401 });
  }

  let interaction: DiscordInteraction;
  try {
    interaction = JSON.parse(rawBody) as DiscordInteraction;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  // Type 1: PING (used by Discord when verifying the Interactions Endpoint URL)
  if (interaction.type === 1) {
    return NextResponse.json({ type: 1 });
  }

  // Type 3: MESSAGE_COMPONENT (Approve / Reject buttons)
  if (interaction.type === 3) {
    const discordUser = interaction.member?.user ?? interaction.user;
    if (!isAuthorizedDiscordAdmin(discordUser?.id)) {
      return NextResponse.json({
        type: 4, // CHANNEL_MESSAGE_WITH_SOURCE
        data: {
          content:
            "Unauthorized: only the configured ComePR admin Discord ID can approve or reject submissions.",
          flags: 64, // EPHEMERAL
        },
      });
    }

    const customId = interaction.data?.custom_id || "";
    const [action, restaurantId] = customId.split(":");
    if ((action !== "rest_approve" && action !== "rest_reject") || !restaurantId) {
      return NextResponse.json({
        type: 4,
        data: { content: "Unknown button action.", flags: 64 },
      });
    }

    const admin = createAdminClient();
    if (!admin) {
      return NextResponse.json({
        type: 4,
        data: {
          content: "SUPABASE_SERVICE_ROLE_KEY is missing in Vercel Production env vars.",
          flags: 64,
        },
      });
    }

    const appId = interaction.application_id;
    const token = interaction.token;
    const actorName = discordUser?.username ? `@${discordUser.username}` : "Admin";
    const originalEmbeds = interaction.message?.embeds;
    const fallbackTarget = {
      channelId: interaction.message?.channel_id ?? interaction.channel_id,
      messageId: interaction.message?.id,
    };
    const siteUrl = getSiteUrl();

    if (!appId || !token) {
      return NextResponse.json({
        type: 4,
        data: { content: "Missing Discord interaction token.", flags: 64 },
      });
    }

    // Respond immediately (< 5ms) with DEFERRED_UPDATE_MESSAGE so Discord never times out
    // (Discord strictly requires an initial response within 3 seconds).
    after(async () => {
      try {
        const { data: restaurant, error: fetchErr } = await admin
          .from("restaurants")
          .select("id, name, slug, is_approved")
          .eq("id", restaurantId)
          .maybeSingle();

        if (fetchErr) {
          await editOriginalInteractionMessage(
            appId,
            token,
            {
              embeds: updateStatusField(
                originalEmbeds,
                `⚠️ Error loading restaurant: ${fetchErr.message}`,
                0xf59e0b
              ),
            },
            fallbackTarget
          );
          await sendFollowupMessage(
            appId,
            token,
            `⚠️ Error loading restaurant: ${fetchErr.message}`,
            true
          );
          return;
        }

        if (!restaurant) {
          await editOriginalInteractionMessage(
            appId,
            token,
            {
              embeds: updateStatusField(
                originalEmbeds,
                `ℹ️ Already deleted or not found (checked by ${actorName})`,
                0x64748b
              ),
              components: [],
            },
            fallbackTarget
          );
          await sendFollowupMessage(
            appId,
            token,
            `ℹ️ That restaurant was already deleted or not found.`,
            true
          );
          return;
        }

        if (action === "rest_approve") {
          const alreadyApproved = Boolean(restaurant.is_approved);

          if (!alreadyApproved) {
            const { error: approveErr } = await admin
              .from("restaurants")
              .update({ is_approved: true })
              .eq("id", restaurantId);

            if (approveErr) {
              await editOriginalInteractionMessage(
                appId,
                token,
                {
                  embeds: updateStatusField(
                    originalEmbeds,
                    `⚠️ Failed to approve: ${approveErr.message}`,
                    0xf59e0b
                  ),
                },
                fallbackTarget
              );
              await sendFollowupMessage(
                appId,
                token,
                `⚠️ Failed to approve **${restaurant.name}**: ${approveErr.message}`,
                true
              );
              return;
            }

            try {
              await admin.from("admin_audit_logs").insert({
                actor_id: null,
                action: "restaurant.approve.discord",
                target_type: "restaurant",
                target_id: restaurantId,
                summary: `Approved "${restaurant.name}" via Discord (${actorName})`,
              });
            } catch {
              // Non-fatal
            }

            invalidateCatalogCache();
            revalidatePath("/admin");
            revalidatePath("/explore");
            revalidatePath("/map");
            revalidatePath("/");
          }

          const liveUrl = `${siteUrl}/restaurants/${restaurant.slug}`;
          await editOriginalInteractionMessage(
            appId,
            token,
            {
              embeds: updateStatusField(
                originalEmbeds,
                alreadyApproved
                  ? `✅ Already approved (checked by ${actorName})`
                  : `✅ Approved by ${actorName}`,
                0x10b981
              ),
              components: [
                {
                  type: 1,
                  components: [
                    {
                      type: 2,
                      style: 5,
                      label: "View Live",
                      url: liveUrl,
                    },
                  ],
                },
              ],
            },
            fallbackTarget
          );
          await sendFollowupMessage(
            appId,
            token,
            alreadyApproved
              ? `ℹ️ **${restaurant.name}** was already approved.\n${liveUrl}`
              : `✅ Approved **${restaurant.name}** by ${actorName} — now live!\n${liveUrl}`
          );
          return;
        }

        // rest_reject
        const { error: deleteErr } = await admin
          .from("restaurants")
          .delete()
          .eq("id", restaurantId);

        if (deleteErr) {
          await editOriginalInteractionMessage(
            appId,
            token,
            {
              embeds: updateStatusField(
                originalEmbeds,
                `⚠️ Failed to reject: ${deleteErr.message}`,
                0xf59e0b
              ),
            },
            fallbackTarget
          );
          await sendFollowupMessage(
            appId,
            token,
            `⚠️ Failed to reject **${restaurant.name}**: ${deleteErr.message}`,
            true
          );
          return;
        }

        try {
          await admin.from("admin_audit_logs").insert({
            actor_id: null,
            action: "restaurant.delete.discord",
            target_type: "restaurant",
            target_id: restaurantId,
            summary: `Rejected / deleted "${restaurant.name}" via Discord (${actorName})`,
          });
        } catch {
          // Non-fatal
        }

        invalidateCatalogCache();
        revalidatePath("/admin");
        revalidatePath("/explore");
        revalidatePath("/map");
        revalidatePath("/");

        await editOriginalInteractionMessage(
          appId,
          token,
          {
            embeds: updateStatusField(
              originalEmbeds,
              `❌ Rejected & deleted by ${actorName}`,
              0xef4444
            ),
            components: [],
          },
          fallbackTarget
        );
        await sendFollowupMessage(
          appId,
          token,
          `❌ Rejected & deleted **${restaurant.name}** by ${actorName}.`
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Unexpected error";
        console.error("Discord interaction handler error:", err);
        await editOriginalInteractionMessage(
          appId,
          token,
          {
            embeds: updateStatusField(originalEmbeds, `⚠️ Error: ${msg}`, 0xf59e0b),
          },
          fallbackTarget
        );
        await sendFollowupMessage(appId, token, `⚠️ Error: ${msg}`, true);
      }
    });

    return NextResponse.json({ type: 6 }); // DEFERRED_UPDATE_MESSAGE
  }

  return NextResponse.json({ error: "Unsupported interaction type" }, { status: 400 });
}
