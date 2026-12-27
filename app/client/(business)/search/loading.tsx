// Phone-only shimmer. Desktop keeps the page as it was: these routes had no loading screen of their own, so above
// 768px this shows the same dashboard shimmer the parent loading file showed before.
import { OverviewSkeleton } from "@/components/client/overview/OverviewStates";
import { PhoneOr, PcPlainSk } from "@/components/client/phone/PcSkeletons";

export default function Loading() {
  return <PhoneOr phone={<PcPlainSk title="Search" href="/client" search />}><OverviewSkeleton /></PhoneOr>;
}
