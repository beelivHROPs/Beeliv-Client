import { StaffDetailSkeleton } from "@/components/client/workforce/StaffDetailBody";
import { PhoneOr, PcDetailSk } from "@/components/client/phone/PcSkeletons";

export default function Loading() {
  return <PhoneOr phone={<PcDetailSk title="Staff" href="/client/workforce" />}><StaffDetailSkeleton /></PhoneOr>;
}
