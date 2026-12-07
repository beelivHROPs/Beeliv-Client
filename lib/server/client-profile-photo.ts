import "server-only";
import { AuthFailure } from "./auth/service";
import { verifiedClientActor } from "./client-workspace/context";
import { profilePhotoAction } from "./profile-photos";

/** Client: own profile photo (docs/contracts/profile-photos.sql). Client repo only (verifiedClientActor). */
export async function clientProfilePhoto(action: string, input: Record<string, unknown>): Promise<Record<string, unknown>> {
  const actor = await verifiedClientActor("profile-photo", action === "self" ? "org_read" : "org_write").catch(() => {
    throw new AuthFailure("unauthenticated", 401);
  });
  return profilePhotoAction("client", actor.uid, actor.sessionId, action, input);
}
