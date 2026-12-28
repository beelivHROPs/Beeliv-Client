import { PageSkeleton } from "@/components/client/recruitment/states";
import { SetupPhoneSkeleton } from "@/components/shared/setup/AccountSetup";

export default function Loading() {
  return (
    <>
      {/* Phones: the same shimmer the setup page shows while it loads, so nothing jumps. */}
      <div className="px-4 pt-4 pb-6 min-[768px]:hidden"><SetupPhoneSkeleton /></div>
      <div className="max-[767px]:hidden"><PageSkeleton title="Account setup" label="Loading account setup" blocks={[92, 420]} /></div>
    </>
  );
}
