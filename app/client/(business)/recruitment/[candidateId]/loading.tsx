import { PageSkeleton } from "@/components/client/recruitment/states";
import { PhoneOr, PcDetailSk } from "@/components/client/phone/PcSkeletons";

export default function Loading() {
  return <PhoneOr phone={<PcDetailSk title="Candidate" href="/client/recruitment" />}><PageSkeleton title="Candidate" label="Loading candidate" blocks={[150, 200, 260]} /></PhoneOr>;
}
