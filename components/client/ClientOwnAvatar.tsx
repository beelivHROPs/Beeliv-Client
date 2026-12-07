"use client";
/** The signed-in client user's own avatar: their profile photo (profile-photos.sql) on live, else the given fallback. */
import { useOwnPhoto } from "@/lib/shared/own-photo";
import { useClientLive } from "./ClientLiveBoot";
import { ClientAvatar } from "./ClientAvatar";

export function ClientOwnAvatar({ name, fallback, size, className }: { name: string; fallback?: string | null; size?: number; className?: string }) {
  const own = useOwnPhoto("client", useClientLive());
  return <ClientAvatar name={name} photoUrl={own ?? fallback ?? null} size={size} className={className} />;
}
