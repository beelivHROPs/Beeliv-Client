import { WorkforceSkeleton } from "@/components/client/workforce/WorkforceStates";
import { PhoneOr, PcTabListSk } from "@/components/client/phone/PcSkeletons";

export default function Loading() {
  return <PhoneOr phone={<PcTabListSk title="My Workforce" />}><WorkforceSkeleton /></PhoneOr>;
}
