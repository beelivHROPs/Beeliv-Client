import { ClientPageSkeleton } from "@/components/client/states";
import { PhoneOr, PcListSk } from "@/components/client/phone/PcSkeletons";

export default function Loading() {
  return <PhoneOr phone={<PcListSk title="Payroll" tiles={2} rows={4} />}><ClientPageSkeleton title="Payroll" layout="cards" /></PhoneOr>;
}
