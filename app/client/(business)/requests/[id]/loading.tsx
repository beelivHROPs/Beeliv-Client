import { PageSkeleton } from "@/components/client/recruitment/states";
import { PhoneOr, PcDetailSk } from "@/components/client/phone/PcSkeletons";

export default function Loading() {
  return <PhoneOr phone={<PcDetailSk title="Request" href="/client/requests" />}><PageSkeleton title="Workforce request" label="Loading request" blocks={[130, 220, 160]} /></PhoneOr>;
}
