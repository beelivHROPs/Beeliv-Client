import { PageSkeleton } from "@/components/client/recruitment/states";
import { PhoneOr, PcTabListSk } from "@/components/client/phone/PcSkeletons";

export default function Loading() {
  return <PhoneOr phone={<PcTabListSk title="Recruitment" />}><PageSkeleton title="Recruitment / Candidates" label="Loading recruitment" blocks={[180, 420]} /></PhoneOr>;
}
