import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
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
  color?: number;
  fields?: DiscordEmbedField[];
  thumbnail?: { url: string };
  timestamp?: string;
  footer?: { text: string };
}

interface DiscordInteraction {
  type: number;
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
  const base = embeds?.[0] ?? {};
  const fields = (base.fields ?? []).map((f) =>
    f.name === "Status" ? { ...f, value: statusText } : f
  );
  if (!fields.some((f) => f.name === "Status")) {
    fields.push({ name: "Status", value: statusText, inline: false });
  }
  return [{ ...base, color, fields }];
}

export async function POST(request: Request) {
  const publicKey = process.env.DISCORD_PUBLIC_KEY?.trim();
  if (!publicKey) {
    return NextResponse.json({ error: "DISCORD_PUBLIC_KEY not configured" }, { status: 500 });
  }

  const signature = request.headers.get("x-signature-ed25519") || "";
  const timestamp = request.headers.get("x-signature-timestamp") || "";
  const rawBody = await request.text();

  if (!signature || !timestamp || !verifyDiscordSignature(rawBody, signature, timestamp, publicKey)) {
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
          flags: 64, // EPHEMERAL (visible only to clicker)
        },
      });
    }

    const customId = interaction.data?.custom_id || "";
    const [action, restaurantId] = customId.split(":");
    if (
      (action !== "rest_approve" && action !== "rest_reject") ||
      !restaurantId
    ) {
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
          content: "SUPABASE_SERVICE_ROLE_KEY is missing on the server.",
          flags: 64,
        },
      });
    }

    const actorName = discordUser?.username ? `@${discordUser.username}` : "Admin";
    const siteUrl = getSiteUrl();

    // Look up restaurant first so we can report its status accurately
    const { data: restaurant } = await admin
      .from("restaurants")
      .select("id, name, slug, is_approved")
      .eq("id", restaurantId)
      .maybeSingle();

    if (!restaurant) {
      return NextResponse.json({
        type: 7, // UPDATE_MESSAGE
        data: {
          embeds: updateStatusField(
            interaction.message?.embeds,
            `ℹ️ Already deleted or not found (checked by ${actorName})`,
            0x64748b
          ),
          components: [],
        },
      });
    }

    if (action === "rest_approve") {
      if (restaurant.is_approved) {
        return NextResponse.json({
          type: 7,
          data: {
            embeds: updateStatusField(
              interaction.message?.embeds,
              `✅ Already approved (checked by ${actorName})`,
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
                    url: `${siteUrl}/restaurants/${restaurant.slug}`,
                  },
                ],
              },
            ],
          },
        });
      }

      const { error } = await admin
        .from("restaurants")
        .update({ is_approved: true })
        .eq("id", restaurantId);

      if (error) {
        return NextResponse.json({
          type: 4,
          data: { content: `Failed to approve: ${error.message}`, flags: 64 },
        });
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

      return NextResponse.json({
        type: 7, // UPDATE_MESSAGE
        data: {
          embeds: updateStatusField(
            interaction.message?.embeds,
            `✅ Approved by ${actorName}`,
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
                  url: `${siteUrl}/restaurants/${restaurant.slug}`,
                },
              ],
            },
          ],
        },
      });
    }

    // rest_reject
    const { error } = await admin.from("restaurants").delete().eq("id", restaurantId);
    if (error) {
      return NextResponse.json({
        type: 4,
        data: { content: `Failed to reject: ${error.message}`, flags: 64 },
      });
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

    return NextResponse.json({
      type: 7, // UPDATE_MESSAGE
      data: {
        embeds: updateStatusField(
          interaction.message?.embeds,
          `❌ Rejected & deleted by ${actorName}`,
          0xef4444
        ),
        components: [],
      },
    });
  }

  return NextResponse.json({ error: "Unsupported interaction type" }, { status: 400 });
}
