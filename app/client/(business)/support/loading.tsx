import { ClientPageSkeleton } from "@/components/client/states";
import { PhoneOr, PcListSk } from "@/components/client/phone/PcSkeletons";

export default function Loading() {
  return <PhoneOr phone={<PcListSk title="Support" rows={3} />}><ClientPageSkeleton title="Support" layout="cards" /></PhoneOr>;
}
