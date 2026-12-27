import { ScheduleSkeleton } from "@/components/client/schedules/ScheduleStates";
import { PhoneOr, PcListSk } from "@/components/client/phone/PcSkeletons";

export default function Loading() {
  return <PhoneOr phone={<PcListSk title="Schedules" />}><ScheduleSkeleton /></PhoneOr>;
}
