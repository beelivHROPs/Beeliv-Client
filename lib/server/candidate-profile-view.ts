import "server-only";
import { AuthFailure } from "./auth/service";
import { verifiedClientActor } from "./client-workspace/context";
import { view } from "./applicant-profile-view";

/** Client: a shared candidate's work profile (docs/contracts/applicant-profile-views.sql decides the fields). Client repo only. */
type Rec = Record<string, unknown>;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function clientCandidateProfile(candidateId: unknown): Promise<Rec> {
  if (typeof candidateId !== "string" || !UUID.test(candidateId)) throw new AuthFailure("invalid_request", 400);
  const actor = await verifiedClientActor("candidate-profile").catch(() => {
    throw new AuthFailure("unauthenticated", 401);
  });
  return view("client", actor.uid, actor.sessionId, candidateId.toLowerCase());
}
