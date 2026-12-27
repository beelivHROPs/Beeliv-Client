import { PageSkeleton } from "@/components/client/recruitment/states";
import { PhoneOr, PcListSk } from "@/components/client/phone/PcSkeletons";

export default function Loading() {
  return <PhoneOr phone={<PcListSk title="Workforce requests" />}><PageSkeleton title="Workforce Requests" label="Loading requests" blocks={[110, 380]} /></PhoneOr>;
}
