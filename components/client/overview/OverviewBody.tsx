"use client";

import "./calm.css";
import { useOnboarding, useOverview } from "@/lib/client/hooks";
import { useOutletState } from "@/lib/client/outlet";
import { ActivityCard, TeamCard } from "./ActivityTeam";
import { AttendanceTodayCard } from "./AttendanceCards";
import { AttentionCard } from "./AttentionCard";
import { Banner } from "./Banner";
import { FreshBanner, WhatHappensNext } from "./FreshAccount";
import { DistributionCard } from "./DistributionCard";
import { MetricStrip } from "./MetricStrip";
import { OnboardingWelcome } from "./OnboardingWelcome";
import { ComplianceCard, PayrollCard } from "./OpsCards";
import { OverviewError, OverviewSkeleton } from "./OverviewStates";
import { PayrollBanner } from "./PayrollBanner";
import { PcFreshHome, PcHome } from "../phone/PcHome";
import { PcHomeSk, PhoneOr } from "../phone/PcSkeletons";
import { RecruitmentCard } from "./RecruitmentCard";
import { CoverageCard, WeekStripCard } from "./ScheduleCards";
import { WorkforceToday } from "./WorkforceToday";
import { usePilotMenu } from "@/lib/pilot/context";
import { useLiveNoData } from "../ClientLiveBoot";

/**
 * Overview = an operational briefing (brief section 7). One question: "how is
 * my operation doing today, and what needs my attention?" It answers in the
 * banner + five numbers, then an editorial grid where cards are deliberately
 * different sizes (12 columns from 1241px, 2 on tablets, 1 on phones).
 *
 * DOM order is the desktop reading order. On phones `order-*` reorders it on
 * purpose: attention first, then who is on today, then coverage, then the
 * two at-a-glance rings (charts live on Analytics), then the slower-moving sections. The Overview (banner, tiles,
 * attention) comes from one getOverview call; each card loads its own data, so
 * one slow or failed section never blanks the page.
 */
export function OverviewBody() {
  const { data: ov, status, retry } = useOverview();
  const outlet = useOutletState();
  const onboarding = useOnboarding();
  const pilot = usePilotMenu();
  // Live: attendance and schedules are real (day1-assignment-client-shifts.sql), so their cards show (with their own empty
  // states when nothing is published). Compliance and payroll still have no backend (Coming soon), so their cards are left
  // out and the cards beside them take the full row.
  const noData = useLiveNoData();
  const opsHidden = noData("/client/compliance") && noData("/client/payroll");

  if (status === "loading" || onboarding.status === "loading") return <PhoneOr phone={<PcHomeSk />}><OverviewSkeleton /></PhoneOr>;
  if (status === "error" || !ov) return <OverviewError retry={retry} />;

  const empty = ov.metrics.activeStaff === 0;
  return (
    <div className="calm-client flex flex-col gap-5 min-[768px]:gap-4">
      {/* New client: the non-blocking "Getting started" card above the Overview; renders nothing once everything is done. */}
      {/* Phones show it as a compact card under the greeting instead (PcGettingStarted in PcHome). */}
      <div className="empty:hidden max-[767px]:hidden"><OnboardingWelcome /></div>
      {/* Live: payroll due within 3 days or overdue (renders nothing otherwise). */}
      {/* Desktop only: phones follow the approved PC_Home, whose payroll tile shows the next payroll. */}
      <div className="max-[767px]:hidden"><PayrollBanner /></div>
      {empty ? (
        <>
          {/* Phones: their own no-staff Home (PcFreshHome); the desktop cards below are unchanged. */}
          <div className="min-[768px]:hidden"><PcFreshHome ov={ov} /></div>
          <div className="flex flex-col gap-5 max-[767px]:hidden min-[768px]:gap-4">
            <FreshBanner ov={ov} firstOutlet={outlet.outlets[0] ?? null} />
            <WhatHappensNext />
            <TeamCard team={ov.team} />
          </div>
        </>
      ) : (
        <>
        {/* Phones get their own Home (artifact PC_Home); the approved desktop Overview below is hidden under 768px. */}
        <div className="min-[768px]:hidden"><PcHome ov={ov} /></div>
        <div className="flex flex-col gap-4 max-[767px]:hidden">
        <Banner ov={ov} firstOutlet={outlet.outlets[0] ?? null} />
        <MetricStrip ov={ov} />
        {pilot ? (
          /* Pilot menu: attendance, schedule, compliance and payroll cards point only at later-stage screens, so they are left out. */
          <div className="grid grid-cols-1 gap-5 min-[768px]:grid-cols-2 min-[768px]:gap-4 min-[1241px]:grid-cols-12">
            <AttentionCard items={ov.attention} className="order-1 min-[768px]:order-none min-[1241px]:col-span-4 min-[1241px]:col-start-9 min-[1241px]:row-start-1" />
            <RecruitmentCard showOutlet={ov.scope === "all"} className="order-2 min-[768px]:order-none min-[1241px]:col-span-8 min-[1241px]:row-start-1" />
            <DistributionCard className="order-3 min-[768px]:order-none min-[1241px]:col-span-4" />
            <ActivityCard className="order-4 min-[768px]:order-none min-[1241px]:col-span-8" />
            <TeamCard team={ov.team} className="order-5 min-[768px]:order-none min-[768px]:col-span-2 min-[1241px]:col-span-12" />
          </div>
        ) : (
        <div className="grid grid-cols-1 gap-5 min-[768px]:grid-cols-2 min-[768px]:gap-4 min-[1241px]:grid-cols-12">
          <WorkforceToday className="order-2 min-[768px]:order-none min-[768px]:col-span-2 min-[1241px]:col-span-8" />
          <AttentionCard items={ov.attention} className="order-1 min-[768px]:order-none min-[1241px]:col-span-4" />
          {/* Phone: the figures strip and Today's workforce already say this; the two charts live on desktop and in Analytics. */}
          <AttendanceTodayCard className="order-4 max-[767px]:hidden min-[768px]:order-none min-[1241px]:col-span-4" />
          <DistributionCard className="order-5 max-[767px]:hidden min-[768px]:order-none min-[1241px]:col-span-4" />
          <CoverageCard className="order-3 min-[768px]:order-none min-[768px]:col-span-2 min-[1241px]:col-span-4" />
          <WeekStripCard className={`order-6 max-[767px]:hidden min-[768px]:order-none min-[768px]:col-span-2 ${opsHidden ? "min-[1241px]:col-span-12" : "min-[1241px]:col-span-8"}`} />
          {opsHidden ? null : <ComplianceCard className="order-9 min-[768px]:order-none min-[1241px]:col-span-4" />}
          <RecruitmentCard showOutlet={ov.scope === "all"} className={`order-7 min-[768px]:order-none min-[768px]:col-span-2 ${opsHidden ? "min-[1241px]:col-span-12" : "min-[1241px]:col-span-8"}`} />
          {opsHidden ? null : <PayrollCard className="order-10 min-[768px]:order-none min-[1241px]:col-span-4" />}
          <ActivityCard className="order-11 min-[768px]:order-none min-[768px]:col-span-2 min-[1241px]:col-span-12" />
          <TeamCard team={ov.team} className="order-12 min-[768px]:order-none min-[768px]:col-span-2 min-[1241px]:col-span-12" />
        </div>
        )}
        </div>
        </>
      )}
    </div>
  );
}
