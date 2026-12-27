import { ClientPageSkeleton } from "@/components/client/states";
import { PhoneOr, PcAnalyticsSk } from "@/components/client/phone/PcSkeletons";

export default function Loading() {
  return <PhoneOr phone={<PcAnalyticsSk />}><ClientPageSkeleton title="Analytics" layout="report" /></PhoneOr>;
}
