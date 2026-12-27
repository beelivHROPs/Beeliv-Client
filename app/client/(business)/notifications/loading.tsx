import { NotificationsPageSkeleton } from "@/components/shared/notifications/NotificationStates";
import { PhoneOr, PcListSk } from "@/components/client/phone/PcSkeletons";

export default function Loading() {
  return <PhoneOr phone={<PcListSk title="Notifications" href="/client" />}><NotificationsPageSkeleton /></PhoneOr>;
}
