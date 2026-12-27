import { AttendanceSkeleton } from "@/components/client/attendance/AttendanceStates";
import { PhoneOr, PcTabListSk } from "@/components/client/phone/PcSkeletons";

export default function Loading() {
  return <PhoneOr phone={<PcTabListSk title="Attendance" tiles={4} />}><AttendanceSkeleton /></PhoneOr>;
}
