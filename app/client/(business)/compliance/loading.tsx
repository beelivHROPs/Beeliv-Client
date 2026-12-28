import { PageSkeleton } from "@/components/client/recruitment/states";
import { PhoneOr, PcListSk } from "@/components/client/phone/PcSkeletons";

export default function Loading() {
  return <PhoneOr phone={<PcListSk title="Documents & compliance" tiles={3} />}><PageSkeleton title="Documents & Compliance" label="Loading compliance" blocks={[240, 380, 130]} /></PhoneOr>;
}
