"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ChevronRight, Search, UsersRound } from "@/components/applicant/icons";
import { PageHeading } from "@/components/applicant/primitives";
import { useWorkforce } from "@/lib/client/hooks";
import { plural } from "@/lib/client/format";
import { DEPARTMENT_LABEL, DEPARTMENT_ORDER } from "@/lib/client/labels";
import { analyticsFamilyHref, staffHref } from "@/lib/client/links";
import { useOutletState } from "@/lib/client/outlet";
import { useUrlParams } from "@/lib/client/url-state";
import type { WorkforceMember } from "@/lib/client/types";
import { AnalyticsLink } from "../AnalyticsLink";
import { PersonPhoto } from "../PersonPhoto";
import { MoreActions, type PhoneFilterGroup } from "../phone";
import { FilterSelect } from "../records-filters";
import { ListSearchBar, QuickChips } from "@/components/shared/search/ListSearchBar";
import { FilterSection } from "@/components/admin/standard/FiltersButton";
import { StatusMark } from "@/components/admin/standard/StatusMark";
import { AnalyticsPanel, ChartEmptyState } from "../charts";
import { NoStaffYet, WorkforceError, WorkforceSkeleton } from "./WorkforceStates";
import { PcWorkforce } from "../phone/PcWorkforce";
import { PhoneOr, PcTabListSk } from "@/components/client/phone/PcSkeletons";

const PAGE = 20;
const ALL = "all";



/**
 * My Workforce (brief sections 17-18): who Beeliv has placed at the selected
 * outlet(s). One directory (table on tablet / desktop, cards on phones) with
 * search and filters, plus department chips (with counts) that filter the
 * list. Charts live on the Analytics page. Department, role, status and outlet live in the URL, so an Overview
 * link (?department=kitchen) lands on the filtered list. Nothing sensitive
 * exists in WorkforceMember, so none of it can be shown.
 */
export function WorkforceBody() {
  const { data, status, retry } = useWorkforce();
  const outlet = useOutletState();
  const url = useUrlParams();
  const [q, setQ] = useState("");
  const [shown, setShown] = useState(PAGE);

  const department = url.get("department") || ALL;
  const role = url.get("role") || ALL;
  const assignment = url.get("assignment") || ALL;
  const outletId = url.get("outlet") || ALL;
  const allOutlets = outlet.scope === "all";
  const outletName = (id: string) => outlet.outlets.find((o) => o.id === id)?.name ?? "";

  const members = useMemo(() => data ?? [], [data]);
  const roles = useMemo(() => [...new Set(members.map((m) => m.role).filter(Boolean))].sort((a, b) => a.localeCompare(b)), [members]);

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return members
      .filter((m) => (department === ALL || m.departmentId === department) && (role === ALL || m.role === role) && (assignment === ALL || m.assignmentStatus === assignment) && (!allOutlets || outletId === ALL || m.outletId === outletId))
      .filter((m) => !needle || (m.name ?? "").toLowerCase().includes(needle) || (m.staffId ?? "").toLowerCase().includes(needle) || (m.role ?? "").toLowerCase().includes(needle))
      .sort((a, b) => (a.name ?? "").localeCompare(b.name ?? ""));
  }, [members, q, department, role, assignment, outletId, allOutlets]);

  // Department chip counts ignore the department filter itself so every chip stays comparable.
  const chipBase = useMemo(() => members.filter((m) => (role === ALL || m.role === role) && (assignment === ALL || m.assignmentStatus === assignment) && (!allOutlets || outletId === ALL || m.outletId === outletId)), [members, role, assignment, outletId, allOutlets]);
  const analyticsHref = analyticsFamilyHref("workforce", { department: department === ALL ? undefined : department, role: role === ALL ? undefined : role });
  const filtered = q.trim() !== "" || department !== ALL || role !== ALL || assignment !== ALL || (allOutlets && outletId !== ALL);
  const setFilter = (patch: Record<string, string>) => {
    setShown(PAGE);
    url.set(Object.fromEntries(Object.entries(patch).map(([k, v]) => [k, v === ALL ? undefined : v])));
  };
  const clear = () => {
    setQ("");
    setShown(PAGE);
    url.set({ department: undefined, role: undefined, assignment: undefined, outlet: undefined });
  };

  const phoneGroups: PhoneFilterGroup[] = [
    { key: "role", title: "Role", value: role, onChange: (v) => setFilter({ role: v }), options: [{ value: ALL, label: "All roles" }, ...roles.map((r) => ({ value: r, label: r }))] },
    { key: "assignment", title: "Assignment", value: assignment, onChange: (v) => setFilter({ assignment: v }), options: [{ value: ALL, label: "All" }, { value: "active", label: "Active" }, { value: "ended", label: "Ended" }] },
    ...(allOutlets ? [{ key: "outlet", title: "Outlet", value: outletId, onChange: (v: string) => setFilter({ outlet: v }), options: [{ value: ALL, label: "All outlets" }, ...outlet.outlets.map((o) => ({ value: o.id, label: o.name }))] }] : []),
  ];

  if (status === "loading") return <PhoneOr phone={<PcTabListSk title="My Workforce" />}><WorkforceSkeleton /></PhoneOr>;
  if (status === "error" || status === "restricted") return <WorkforceError retry={retry} />;

  const subtitle = allOutlets ? "Search and review the staff Beeliv has placed across your outlets." : "Search and review the staff Beeliv has placed at this outlet.";
  const count = filtered ? `${rows.length} of ${members.length} ${members.length === 1 ? "person" : "people"} match your filters` : `${plural(members.length, "person", "people")}${allOutlets ? " across all outlets" : " at this outlet"}`;

  // Phone layout (below 768px): its own page built from the same data and filters; the desktop layout below is unchanged.
  const deptCounts = DEPARTMENT_ORDER.map((d) => ({ d, n: chipBase.filter((m) => m.departmentId === d).length })).filter((x) => x.n > 0 || x.d === department);
  // Phone (below 768px): the approved PC_Workforce screen (components/client/phone/PcWorkforce.tsx), same data and filters.
  const sheetGroups: PhoneFilterGroup[] = [
    { key: "department", title: "Department", value: department, onChange: (v) => setFilter({ department: v }), options: [{ value: ALL, label: "All departments" }, ...deptCounts.map(({ d }) => ({ value: d as string, label: DEPARTMENT_LABEL[d] }))] },
    ...phoneGroups.filter((g) => g.key !== "assignment"),
  ];
  const phone = (
    <div className="min-[768px]:hidden">
      <PcWorkforce
        members={members}
        rows={rows}
        shown={shown}
        onMore={() => setShown((n) => n + PAGE)}
        search={{ value: q, onChange: (v) => { setQ(v); setShown(PAGE); } }}
        assignment={assignment}
        onAssignment={(v) => setFilter({ assignment: v })}
        groups={sheetGroups}
        active={[department, role, allOutlets ? outletId : ALL].filter((v) => v !== ALL).length}
        onReset={() => setFilter({ department: ALL, role: ALL, outlet: ALL })}
        outletCount={allOutlets ? outlet.outlets.length : 1}
        outletName={outletName}
        empty={status === "empty"}
        filtered={filtered}
        onClear={clear}
      />
    </div>
  );

  return (
    <>
      {phone}
      <div className="max-[767px]:hidden">
      <PageHeading title="My Workforce" subtitle={subtitle} right={<MoreActions actions={[{ label: "View workforce analytics", href: analyticsHref }]} />} />
      {status === "empty" ? (
        <NoStaffYet />
      ) : (
        <div className="flex flex-col gap-4">
          <div className="max-[767px]:hidden">
            <AnalyticsLink href={analyticsHref} label="View workforce analytics" />
          </div>
          <AnalyticsPanel anchor="records" title="Staff" subtitle={count}>
            {/* Desktop: the approved Jobs-style list top (Department | search | Filter | Find, then Quick department chips). */}
            <div className="mb-4 flex flex-col gap-4">
              <ListSearchBar
                kit="cl"
                label="Find staff"
                leading={{ label: "Department", icon: <UsersRound className="size-[18px] shrink-0 text-(--ap-violet)" aria-hidden="true" />, value: department, onChange: (v) => setFilter({ department: v }), options: [{ value: ALL, label: "All departments" }, ...DEPARTMENT_ORDER.map((d) => ({ value: d, label: DEPARTMENT_LABEL[d] }))] }}
                search={{ value: q, onChange: (v) => { setQ(v); setShown(PAGE); }, label: "Search staff", placeholder: "Search by name, staff ID or role" }}
                filter={{
                  active: [role, assignment, allOutlets ? outletId : ALL].filter((v) => v !== ALL).length,
                  resultCount: rows.length,
                  onClear: () => setFilter({ role: ALL, assignment: ALL, outlet: ALL }),
                  children: (
                    <>
                      <FilterSection title="Role" inline>
                        <FilterSelect label="Role" value={role} onChange={(v) => setFilter({ role: v })} options={[{ value: ALL, label: "All roles" }, ...roles.map((r) => ({ value: r, label: r }))]} />
                      </FilterSection>
                      <FilterSection title="Assignment" inline>
                        <FilterSelect label="Assignment status" value={assignment} onChange={(v) => setFilter({ assignment: v })} options={[{ value: ALL, label: "All statuses" }, { value: "active", label: "Active" }, { value: "ended", label: "Ended" }]} />
                      </FilterSection>
                      {allOutlets ? (
                        <FilterSection title="Outlet" inline>
                          <FilterSelect label="Outlet" value={outletId} onChange={(v) => setFilter({ outlet: v })} options={[{ value: ALL, label: "All outlets" }, ...outlet.outlets.map((o) => ({ value: o.id, label: o.name }))]} />
                        </FilterSection>
                      ) : null}
                    </>
                  ),
                }}
              />
              <DepartmentChips members={chipBase} active={department} onPick={(d) => setFilter({ department: d })} />
            </div>

            {rows.length === 0 ? (
              <ChartEmptyState
                icon={Search}
                title="No staff match these filters"
                description="Try a different search, or clear the filters to see everyone."
                action={
                  <button type="button" onClick={clear} className="ap-btn ap-btn-s ap-btn-sm mt-1">
                    Clear filters
                  </button>
                }
                height={180}
              />
            ) : (
              <>
                <StaffTable rows={rows.slice(0, shown)} showOutlet={allOutlets} outletName={outletName} />
                <StaffCards rows={rows.slice(0, shown)} showOutlet={allOutlets} outletName={outletName} />
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[13px] text-(--ap-muted)">
                  <span>
                    Showing {Math.min(shown, rows.length)} of {rows.length}
                  </span>
                  <span className="flex items-center gap-2">
                    {filtered ? (
                      <button type="button" onClick={clear} className="ap-hit font-bold text-(--ap-violet) hover:text-(--ap-violet-2)">
                        Clear filters
                      </button>
                    ) : null}
                    {rows.length > shown ? (
                      <button type="button" onClick={() => setShown((n) => n + PAGE)} className="ap-btn ap-btn-s ap-btn-sm">
                        Show more
                      </button>
                    ) : null}
                  </span>
                </div>
              </>
            )}
          </AnalyticsPanel>

        </div>
      )}
      </div>
    </>
  );
}

/** Desktop: the department chips with counts, in the "Quick:" chip look (?department=; counts follow the outlet, role and assignment filters). Choosing the selected department again clears it. */
function DepartmentChips({ members, active, onPick }: { members: WorkforceMember[]; active: string; onPick: (d: string) => void }) {
  const counts = DEPARTMENT_ORDER.map((d) => ({ d, n: members.filter((m) => m.departmentId === d).length })).filter((x) => x.n > 0 || x.d === active);
  return (
    <QuickChips
      kit="cl"
      label="Filter by department"
      value={active}
      onChange={(k) => onPick(k !== ALL && k === active ? ALL : k)}
      options={[{ key: ALL, label: "All", count: members.length }, ...counts.map(({ d, n }) => ({ key: d as string, label: DEPARTMENT_LABEL[d], count: n }))]}
    />
  );
}

type ListProps = { rows: WorkforceMember[]; showOutlet: boolean; outletName: (id: string) => string };

const ASSIGN_TONE = { active: "ok", ended: "mute" } as const;
const ASSIGN_LABEL = { active: "Active", ended: "Ended" } as const;

/** Tablet / desktop: table. The name is the real link; the whole row is also clickable. */
function StaffTable({ rows, showOutlet, outletName }: ListProps) {
  const router = useRouter();
  return (
    <div className="max-[767px]:hidden">
      <table className="w-full border-collapse text-left text-[14px]">
        <caption className="sr-only">Staff placed at your outlets</caption>
        <thead>
          <tr className="text-[12px] font-bold tracking-[.06em] text-(--ap-muted) uppercase">
            <th scope="col" className="pb-2 font-bold">Staff</th>
            <th scope="col" className="pb-2 font-bold">Role</th>
            <th scope="col" className="pb-2 font-bold max-[1100px]:hidden">Department</th>
            {showOutlet ? <th scope="col" className="pb-2 font-bold max-[1240px]:hidden">Outlet</th> : null}
            <th scope="col" className="pb-2 font-bold">Assignment</th>
            <th scope="col" className="w-6 pb-2">
              <span className="sr-only">Open</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((m) => (
            <tr key={m.id} onClick={() => router.push(staffHref(m.id))} className="cursor-pointer border-t border-(--ap-line-2) hover:bg-(--ap-tint-soft)">
              <td className="py-2.5 pr-3">
                <span className="flex items-center gap-2.5">
                  <PersonPhoto name={m.name} photoUrl={m.photoUrl} placementId={m.id} size={34} />
                  <span className="min-w-0 leading-tight">
                    <Link href={staffHref(m.id)} onClick={(e) => e.stopPropagation()} className="block font-semibold text-(--ap-ink) hover:text-(--ap-violet)">
                      {m.name}
                    </Link>
                    {m.staffId ? <span className="block text-[12px] text-(--ap-muted) tabular-nums">{m.staffId}</span> : null}
                  </span>
                </span>
              </td>
              <td className="py-2.5 pr-3 text-(--ap-ink-2)">{m.role}</td>
              <td className="py-2.5 pr-3 whitespace-nowrap text-(--ap-ink-2) max-[1100px]:hidden">{DEPARTMENT_LABEL[m.departmentId]}</td>
              {showOutlet ? <td className="py-2.5 pr-3 whitespace-nowrap text-(--ap-ink-2) max-[1240px]:hidden">{outletName(m.outletId)}</td> : null}
              <td className="py-2.5 pr-3">
                <StatusMark tone={ASSIGN_TONE[m.assignmentStatus]}>{ASSIGN_LABEL[m.assignmentStatus]}</StatusMark>
              </td>
              <td className="py-2.5 text-(--ap-faint)">
                <ChevronRight className="size-4" aria-hidden="true" />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Phone: one compact 56px row per person in a single hairline-divided list (never a squeezed table). */
function StaffCards({ rows, showOutlet, outletName }: ListProps) {
  return (
    <ul aria-label="Staff" className="m-0 flex list-none flex-col p-0 min-[768px]:hidden">
      {rows.map((m) => (
        <li key={m.id} className="border-t border-(--ap-line-2) first:border-t-0">
          <Link href={staffHref(m.id)} className="flex min-h-14 items-center gap-3 py-2">
            <PersonPhoto name={m.name} photoUrl={m.photoUrl} placementId={m.id} size={36} />
            <span className="min-w-0 flex-1 leading-tight">
              <b className="block text-[15px]">{m.name}</b>
              <span className="block text-[13px] text-(--ap-muted)">
                {m.role}
                {showOutlet ? ` · ${outletName(m.outletId)}` : ""}
              </span>
            </span>
            {m.assignmentStatus === "ended" ? <StatusMark tone="mute">Ended</StatusMark> : null}
            <ChevronRight className="size-4 shrink-0 text-(--ap-faint)" aria-hidden="true" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
