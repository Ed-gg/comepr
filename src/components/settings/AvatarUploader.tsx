"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, Loader2, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { saveAvatarUrl, removeAvatar } from "@/app/actions/profile";
import { Avatar } from "@/components/profile/Avatar";

interface AvatarUploaderProps {
  userId: string;
  initialUrl: string | null;
  displayName: string | null;
}

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const OUTPUT_SIZE = 512;

async function resizeAvatarImage(file: File): Promise<{ blob: Blob; ext: string; contentType: string }> {
  // Keep GIFs untouched to preserve animation
  if (file.type === "image/gif" || typeof document === "undefined") {
    const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
    return { blob: file, ext, contentType: file.type };
  }

  try {
    const bitmap = await createImageBitmap(file);
    const side = Math.min(bitmap.width, bitmap.height);
    const sx = (bitmap.width - side) / 2;
    const sy = (bitmap.height - side) / 2;
    const targetSize = Math.min(side, OUTPUT_SIZE);

    const canvas = document.createElement("canvas");
    canvas.width = targetSize;
    canvas.height = targetSize;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      bitmap.close();
      return { blob: file, ext: file.name.split(".").pop()?.toLowerCase() || "jpg", contentType: file.type };
    }

    ctx.drawImage(bitmap, sx, sy, side, side, 0, 0, targetSize, targetSize);
    bitmap.close();

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/webp", 0.85)
    );
    if (!blob) {
      return { blob: file, ext: file.name.split(".").pop()?.toLowerCase() || "jpg", contentType: file.type };
    }

    return { blob, ext: "webp", contentType: "image/webp" };
  } catch {
    const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
    return { blob: file, ext, contentType: file.type };
  }
}

export function AvatarUploader({ userId, initialUrl, displayName }: AvatarUploaderProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(initialUrl);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setError(null);
    setStatus(null);

    if (!ALLOWED_TYPES.has(file.type)) {
      setError("Please upload a JPG, PNG, WebP, or GIF image.");
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setError("Image must be 5 MB or smaller.");
      return;
    }

    setBusy(true);
    try {
      const { blob, ext, contentType } = await resizeAvatarImage(file);
      const path = `${userId}/avatar-${Date.now()}.${ext}`;

      const supabase = createClient();
      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(path, blob, { contentType, upsert: false });

      if (uploadError) {
        setError(uploadError.message);
        return;
      }

      const {
        data: { publicUrl },
      } = supabase.storage.from("avatars").getPublicUrl(path);

      const result = await saveAvatarUrl(publicUrl);
      if (result.error) {
        setError(result.error);
        return;
      }

      setAvatarUrl(publicUrl);
      setStatus("Profile picture updated!");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not upload profile picture.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRemove() {
    setError(null);
    setStatus(null);
    setBusy(true);
    try {
      const result = await removeAvatar();
      if (result.error) {
        setError(result.error);
        return;
      }
      setAvatarUrl(null);
      setStatus("Profile picture removed.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove profile picture.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="relative w-fit">
          <Avatar
            src={avatarUrl}
            name={displayName}
            size="lg"
            className="ring-2 ring-slate-200 dark:ring-slate-700"
          />
          {busy && (
            <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/50 text-white">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          )}
        </div>

        <div className="flex-1 space-y-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Profile Picture</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Shown next to your reviews and in the navigation bar. JPG, PNG, WebP, or GIF up to 5 MB.
            </p>
          </div>

          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            onChange={handleFileChange}
            className="hidden"
          />

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-500 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-brand-600 disabled:opacity-50"
            >
              <Camera className="h-3.5 w-3.5" />
              {avatarUrl ? "Change Photo" : "Upload Photo"}
            </button>

            {avatarUrl && (
              <button
                type="button"
                disabled={busy}
                onClick={handleRemove}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remove
              </button>
            )}
          </div>

          {error && (
            <p className="text-xs font-medium text-red-600 dark:text-red-400">{error}</p>
          )}
          {status && (
            <p className="text-xs font-medium text-visited-600 dark:text-emerald-400">{status}</p>
          )}
        </div>
      </div>
    </div>
  );
}
