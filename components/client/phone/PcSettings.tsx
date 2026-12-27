"use client";

/**
 * Client Account & settings on phones (design sheets PC_Settings, PC_Profile, PC_Alerts, PC_Access). The menu is a
 * person card plus rows with coloured tiles; each row opens its own page (?section=...), never a drawer. Every page
 * reads and writes the same stores as the desktop sections (saveOnboarding, workspace prefs, theme), so both agree.
 */
import { PtPicker } from "@/components/talent-phone/PtSheets";
import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";
import { PtBell, PtChip, PtIcon } from "@/components/talent-phone/kit";
import { toast } from "@/components/ui/toast";
import { AlwaysSent } from "@/components/shared/AlwaysSent";
import { ProfilePhotoControl } from "@/components/shared/ProfilePhotoControl";
import { PhoneInput } from "@/components/applicant/form-fields";
import { playAdminSound, previewRingtone, RINGTONE_OPTIONS, setSoundPrefs, SOUND_CATEGORIES, useSoundPrefs, type RingtoneChoice } from "@/lib/admin/sound";
import { isRequired } from "@/lib/notifications/catalog";
import { toggleSetting, useApplicantSettings } from "@/lib/applicant/settings";
import { fullDate, maybeDate } from "@/lib/client/format";
import { ALL_SCOPE } from "@/lib/client/outlet";
import { setWorkspacePrefs, useWorkspacePrefs, type DefaultRange } from "@/lib/client/preferences";
import { saveOnboarding } from "@/lib/client/service";
import { setClientThemeMode, useClientThemeMode } from "@/lib/client/theme";
import type { AgreementAck, ClientContactDetails, ClientSession, NotificationPrefKey, NotificationPrefs } from "@/lib/client/types";
import type { ThemeMode } from "@/lib/shared/theme";
import { errorMessage } from "@/lib/shared/error-messages";
import { useOwnPhoto } from "@/lib/shared/own-photo";
import { useClientLive } from "../ClientLiveBoot";
import { detailsErrors } from "../setup/SetupSteps";
import { DELIVERY, GROUPS, RANGE_OPTIONS, supportHref, type PrefRow } from "../settings/sections";

const MENU = "/client/settings";
const go = (section: string | null) => {
  window.history.pushState(null, "", section ? `${MENU}?section=${section}` : MENU);
  window.scrollTo({ top: 0 });
};

/** Photo, or the approved grey silhouette - never initials. */
function Av({ src, size }: { src: string | null | undefined; size: number }) {
  return (
    <span className="pt-av" style={{ width: size, height: size, boxShadow: src ? "0 0 0 3px #fff, 0 0 0 4px #e8dbe2" : undefined }} aria-hidden="true">
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- a small signed photo link
        <img src={src} alt="" />
      ) : (
        <svg viewBox="0 0 40 40" width={size} height={size}><circle cx="20" cy="16" r="7" fill="#fff" opacity=".92" /><path d="M6 40c1.5-8.5 7-12.5 14-12.5S32.5 31.5 34 40z" fill="#fff" opacity=".92" /></svg>
      )}
    </span>
  );
}

const ico = (d: ReactNode) => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>;
const I = {
  bell: ico(<><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" /><path d="M10 20a2 2 0 0 0 4 0" /></>),
  moon: ico(<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />),
  shield: ico(<><path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z" /><path d="M9 12l2 2 4-4" /></>),
  lock: ico(<><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>),
  grid: ico(<><rect x="4" y="4" width="7" height="7" rx="1.5" /><rect x="13" y="4" width="7" height="7" rx="1.5" /><rect x="4" y="13" width="7" height="7" rx="1.5" /><rect x="13" y="13" width="7" height="7" rx="1.5" /></>),
  doc: ico(<><path d="M7 3h7l4 4v14H7z" /><path d="M14 3v4h4" /></>),
  help: ico(<><circle cx="12" cy="12" r="8" /><path d="M9.8 9.5a2.3 2.3 0 0 1 4.4.8c0 1.6-2.2 2-2.2 3.4M12 16.5v.3" /></>),
  out: ico(<><path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4" /><path d="M10 16l-4-4 4-4M6 12h10" /></>),
};

function Top({ title, back }: { title: string; back: () => void }) {
  return (
    <div className="pt-top">
      <button type="button" className="pt-rb" aria-label="Back" onClick={back}>{PtIcon.back(18)}</button>
      <div className="pt-tt">{title}</div>
      <PtBell />
    </div>
  );
}

const Hint = ({ children }: { children: ReactNode }) => <p className="m-0 px-1 text-[13px] leading-[1.45] text-(--pt-muted)">{children}</p>;

function MenuRow({ tile, icon, name, sub, onClick, href }: { tile: [string, string]; icon: ReactNode; name: string; sub: string; onClick?: () => void; href?: string }) {
  const inner = (
    <>
      <span className="pt-ic" style={{ background: tile[0], color: tile[1] }}>{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="pt-nm">{name}</span>
        <span className="pt-sub">{sub}</span>
      </span>
      <span className="text-[#b3aab8]">{PtIcon.chev(18)}</span>
    </>
  );
  const cls = "pt-row w-full border-x-0 border-b-0 bg-transparent text-left";
  return href ? <Link href={href} className={cls}>{inner}</Link> : <button type="button" onClick={onClick} className={cls}>{inner}</button>;
}

export function PcSettings({ section, session, details, prefs, agreements, onSignOut }: { section: string | null; session: ClientSession; details: ClientContactDetails; prefs: NotificationPrefs; agreements: AgreementAck[]; onSignOut: () => void }) {
  const back = () => go(null);
  if (section === "s-profile") return <Profile details={details} session={session} back={back} />;
  if (section === "s-notif") return <Alerts prefs={prefs} back={back} />;
  if (section === "s-access") return <Access session={session} back={back} />;
  if (section === "s-appearance") return <Appearance back={back} />;
  if (section === "s-workspace") return <Workspace session={session} back={back} />;
  if (section === "s-privacy") return <Privacy agreements={agreements} back={back} />;
  return <Menu session={session} details={details} onSignOut={onSignOut} />;
}

function Menu({ session, details, onSignOut }: { session: ClientSession; details: ClientContactDetails; onSignOut: () => void }) {
  const own = useOwnPhoto("client", useClientLive());
  const name = details.fullName || `${session.user.firstName} ${session.user.lastName}`.trim() || "Your profile";
  const line = [details.jobTitle, session.clientName].filter(Boolean).join(" · ");
  return (
    <div className="pt">
      <div className="pt-top">
        <Link href="/client/more" className="pt-rb" aria-label="Back">{PtIcon.back(18)}</Link>
        <div className="pt-tt">Account & settings</div>
        <PtBell />
      </div>
      <div className="pt-body" style={{ gap: 14 }}>
        <button type="button" onClick={() => go("s-profile")} className="flex w-full items-center gap-3 rounded-[22px] bg-[#f8eef3] p-4 text-left">
          <Av src={own ?? session.user.avatarUrl} size={56} />
          <span className="min-w-0 flex-1">
            <b className="block truncate text-[17px]">{name}</b>
            {line ? <span className="block truncate text-[13.5px] text-(--pt-muted)">{line}</span> : null}
          </span>
          <span className="text-[#b3aab8]">{PtIcon.chev(18)}</span>
        </button>
        <div className="pt-card overflow-hidden">
          <MenuRow tile={["#f3e2eb", "#6f294f"]} icon={I.bell} name="Notifications" sub="What we tell you about" onClick={() => go("s-notif")} />
          <MenuRow tile={["#ebe6f7", "#4f3aa8"]} icon={I.moon} name="Appearance" sub="Light, dark or match phone" onClick={() => go("s-appearance")} />
          <MenuRow tile={["#dcf1e4", "#1d6b3f"]} icon={I.shield} name="Access & organisation" sub="Your outlets and access level" onClick={() => go("s-access")} />
          <MenuRow tile={["#f5ecd8", "#7a5d1e"]} icon={I.grid} name="Workspace" sub="Default outlet and period" onClick={() => go("s-workspace")} />
          <MenuRow tile={["#efecf1", "#4a434c"]} icon={I.lock} name="Change password" sub="Update how you sign in" href="/client/forgot-password" />
        </div>
        <div className="pt-card overflow-hidden">
          <MenuRow tile={["#efecf1", "#4a434c"]} icon={I.doc} name="Privacy & agreements" sub="Policies and what you accepted" onClick={() => go("s-privacy")} />
          <MenuRow tile={["#efecf1", "#4a434c"]} icon={I.help} name="Help & support" sub="Message your Beeliv team" href="/client/support" />
        </div>
        <div className="pt-card overflow-hidden">
          <button type="button" onClick={onSignOut} className="pt-row w-full border-x-0 border-b-0 bg-transparent text-left">
            <span className="pt-ic" style={{ background: "#ffe1e5", color: "#8a0f1e" }}>{I.out}</span>
            <span className="pt-nm flex-1 text-[#8a0f1e]!">Sign out</span>
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- Profile */

function Profile({ details, session, back }: { details: ClientContactDetails; session: ClientSession; back: () => void }) {
  const live = useClientLive();
  const own = useOwnPhoto("client", live);
  const [draft, setDraft] = useState(details);
  const [saved, setSaved] = useState(details);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLFormElement>(null);
  const err = tried ? detailsErrors(draft) : {};
  const dirty = draft.fullName !== saved.fullName || draft.jobTitle !== saved.jobTitle || draft.phone !== saved.phone;

  async function save() {
    if (Object.values(detailsErrors(draft)).some(Boolean) || ref.current?.querySelector('[aria-invalid="true"]')) {
      setTried(true);
      (ref.current?.querySelector('[aria-invalid="true"]') as HTMLElement | null)?.focus();
      return;
    }
    setBusy(true);
    try {
      const next = { ...saved, fullName: draft.fullName.trim(), jobTitle: draft.jobTitle.trim(), phone: draft.phone };
      await saveOnboarding({ details: next });
      setSaved(next);
      setTried(false);
      toast.add({ title: "Profile saved", type: "success" });
      back(); // back to Account & settings, so it is clear the save went through
    } catch (e) {
      toast.add({ title: "We couldn't save that", description: errorMessage(e), type: "error" });
    } finally {
      setBusy(false);
    }
  }

  const label = "mb-1.5 block px-1 text-[13px] font-bold text-(--pt-muted)";
  const errCls = "mt-1 block px-1 text-[13px] font-semibold text-[#b4233c]";
  return (
    <div className="pt">
      <Top title="Profile" back={back} />
      <form ref={ref} noValidate onSubmit={(e) => { e.preventDefault(); void save(); }} className="pt-body" style={{ gap: 16, paddingBottom: 110 }}>
        <div className="flex flex-col items-center gap-2.5 pt-1">
          <Av src={own ?? session.user.avatarUrl} size={88} />
          <ProfilePhotoControl app="client" live={live} hasPhoto={!!own} look="link" />
        </div>
        <div>
          <label htmlFor="pc-name" className={label}>Full name</label>
          <input id="pc-name" className="pt-fld w-full" autoComplete="name" value={draft.fullName} onChange={(e) => setDraft({ ...draft, fullName: e.target.value })} aria-invalid={err.fullName ? true : undefined} />
          {err.fullName ? <span className={errCls}>{err.fullName}</span> : null}
        </div>
        <div>
          <label htmlFor="pc-title" className={label}>Job title</label>
          <input id="pc-title" className="pt-fld w-full" autoComplete="organization-title" placeholder="e.g. General Manager" value={draft.jobTitle} onChange={(e) => setDraft({ ...draft, jobTitle: e.target.value })} aria-invalid={err.jobTitle ? true : undefined} />
          {err.jobTitle ? <span className={errCls}>{err.jobTitle}</span> : null}
        </div>
        <div>
          <label htmlFor="pc-phone" className={label}>Phone number</label>
          <PhoneInput quiet id="pc-phone" value={draft.phone} onChange={(v) => setDraft({ ...draft, phone: v })} invalid={Boolean(err.phone)} />
          {err.phone ? <span className={errCls}>{err.phone}</span> : null}
        </div>
        <div>
          <label htmlFor="pc-email" className={label}>Email</label>
          <input id="pc-email" className="pt-fld w-full bg-[#f7f5f8]! text-(--pt-muted)" readOnly value={session.user.email || "Not available yet"} />
        </div>
        <Hint>Your email is how you sign in. To change it, message Beeliv.</Hint>
        <div className="pt-foot">
          <button type="submit" className="pt-pbtn w-full" disabled={busy || !dirty}>{busy ? "Saving..." : "Save changes"}</button>
        </div>
      </form>
    </div>
  );
}

/* ----------------------------------------------------------- Notifications */

function Alerts({ prefs: initial, back }: { prefs: NotificationPrefs; back: () => void }) {
  const [prefs, setPrefs] = useState<NotificationPrefs>(initial);
  const latest = useRef(prefs);
  function flip(key: NotificationPrefKey) {
    const before = latest.current;
    const next = { ...before, [key]: !before[key] };
    latest.current = next;
    setPrefs(next);
    saveOnboarding({ notifications: next }).then(
      () => toast.add({ title: "Saved", type: "success" }),
      () => {
        latest.current = { ...latest.current, [key]: before[key] };
        setPrefs(latest.current);
        toast.add({ title: "We couldn't save that", type: "error" });
      },
    );
  }
  const rows = (list: PrefRow[]) => (
    <div className="pt-card overflow-hidden">
      {list.map((r) => (
        <div key={r.key} className="pt-row">
          <span className="min-w-0 flex-1">
            <span className="pt-nm whitespace-normal!">{r.label}</span>
            <span className="pt-sub whitespace-normal!">{r.detail}</span>
          </span>
          {r.event && isRequired(r.event) ? <AlwaysSent label={r.label} /> : <button type="button" role="switch" aria-checked={prefs[r.key] === true} aria-label={r.label} className="pt-switch" onClick={() => flip(r.key)} />}
        </div>
      ))}
    </div>
  );
  return (
    <div className="pt">
      <Top title="Notifications" back={back} />
      <div className="pt-body" style={{ gap: 10 }}>
        {GROUPS.map((g) => (
          <section key={g.title} className="flex flex-col gap-2">
            <h2 className="pt-h2 mt-2">{g.title}</h2>
            {rows(g.rows)}
          </section>
        ))}
        <section className="flex flex-col gap-2">
          <h2 className="pt-h2 mt-2">How we reach you</h2>
          {rows(DELIVERY)}
        </section>
        <Hint>Security, invitations and agreements are always sent.</Hint>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ Access */

function Access({ session, back }: { session: ClientSession; back: () => void }) {
  const primary = session.outlets.find((o) => o.id === session.primaryOutletId);
  return (
    <div className="pt">
      <Top title="Access & organisation" back={back} />
      <div className="pt-body" style={{ gap: 14 }}>
        <div className="pt-card overflow-hidden">
          <div className="pt-kv"><span>Company</span><b>{session.clientName || "Not available yet"}</b></div>
          <div className="pt-kv"><span>Client ID</span><b>{session.clientId || "Not available yet"}</b></div>
          <div className="pt-kv"><span>Your access</span><b>{session.accessLevel ?? "Client"}</b></div>
          {primary ? <div className="pt-kv"><span>Default outlet</span><b>{primary.name}</b></div> : null}
        </div>
        <section className="flex flex-col gap-2">
          <h2 className="pt-h2">Your outlets</h2>
          {session.outlets.length ? (
            <div className="pt-card overflow-hidden">
              {session.outlets.map((o) => (
                <div key={o.id} className="pt-row">
                  <span className="pt-ic" style={{ background: "#f3e2eb", color: "#6f294f" }}>{PtIcon.pin(20)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="pt-nm">{o.name}</span>
                    {o.location ? <span className="pt-sub">{o.location}</span> : null}
                  </span>
                  <PtChip tone="ok">Active</PtChip>
                </div>
              ))}
            </div>
          ) : (
            <p className="pt-card m-0 px-4 py-5 text-center text-[14px] text-(--pt-muted)">Your Beeliv team hasn&apos;t assigned outlets yet.</p>
          )}
        </section>
        <Link href={supportHref("Access change request")} className="pt-gbtn h-12! w-full rounded-3xl! text-[15px]!">Ask Beeliv to change access</Link>
        <Hint>Beeliv manages your access. Need another outlet or more visibility? Ask and your Beeliv team will update it.</Hint>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------- Appearance */

const THEMES: { mode: ThemeMode; label: string }[] = [
  { mode: "light", label: "Light" },
  { mode: "dark", label: "Dark" },
  { mode: "system", label: "Match phone" },
];

function Appearance({ back }: { back: () => void }) {
  const mode = useClientThemeMode();
  const settings = useApplicantSettings();
  return (
    <div className="pt">
      <Top title="Appearance" back={back} />
      <div className="pt-body" style={{ gap: 14 }}>
        <section className="flex flex-col gap-2">
          <h2 className="pt-h2">Theme</h2>
          <div className="pt-seg" role="group" aria-label="Theme">
            {THEMES.map((t) => (
              <button key={t.mode} type="button" aria-pressed={mode === t.mode} onClick={() => setClientThemeMode(t.mode)}>{t.label}</button>
            ))}
          </div>
        </section>
        <div className="pt-card overflow-hidden">
          <div className="pt-row">
            <span className="min-w-0 flex-1">
              <span className="pt-nm">Reduce motion</span>
              <span className="pt-sub whitespace-normal!">Turn off animations and transitions</span>
            </span>
            <button type="button" role="switch" aria-checked={settings.motion} aria-label="Reduce motion" className="pt-switch" onClick={() => toggleSetting("motion")} />
          </div>
        </div>
        <PcSounds />
        <Hint>These are saved on this phone only. Every sound also shows a message on screen.</Hint>
      </div>
    </div>
  );
}

/** Interface sounds in the phone style: the same prefs as the desktop SoundSettingsRows (saved on this device). */
const VOLUMES = [["Low", 0.25], ["Medium", 0.5], ["High", 0.85]] as const;
function SwitchRow({ name, sub, on, onClick }: { name: string; sub?: string; on: boolean; onClick: () => void }) {
  return (
    <div className="pt-row">
      <span className="min-w-0 flex-1">
        <span className="pt-nm whitespace-normal!">{name}</span>
        {sub ? <span className="pt-sub whitespace-normal!">{sub}</span> : null}
      </span>
      <button type="button" role="switch" aria-checked={on} aria-label={name} className="pt-switch" onClick={onClick} />
    </div>
  );
}
function PcSounds() {
  const sound = useSoundPrefs();
  const time = "pt-fld min-w-0 flex-1 text-center";
  return (
    <section className="flex flex-col gap-2">
      <h2 className="pt-h2 mt-1">Sounds</h2>
      <div className="pt-card overflow-hidden">
        <SwitchRow
          name="Interface sounds"
          sub="Soft sounds for new messages, requests and confirmations"
          on={sound.on}
          onClick={() => {
            setSoundPrefs({ on: !sound.on });
            if (!sound.on) window.setTimeout(() => playAdminSound("saved", { preview: true }), 60);
          }}
        />
      </div>
      {sound.on ? (
        <>
          <span className="mt-2 px-1 text-[13px] font-bold text-(--pt-muted)">Volume</span>
          <div className="pt-seg" role="group" aria-label="Sound volume">
            {VOLUMES.map(([label, v]) => (
              <button key={label} type="button" aria-pressed={sound.volume === v} onClick={() => { setSoundPrefs({ volume: v }); window.setTimeout(() => playAdminSound("notify", { preview: true }), 60); }}>{label}</button>
            ))}
          </div>
          <div className="pt-card mt-2 overflow-hidden">
            {SOUND_CATEGORIES.map((c) => (
              <SwitchRow key={c.key} name={c.label} sub={c.detail} on={sound.categories[c.key]} onClick={() => setSoundPrefs({ categories: { [c.key]: !sound.categories[c.key] } })} />
            ))}
          </div>
          <span className="mt-2 px-1 text-[13px] font-bold text-(--pt-muted)">Ringtone for new requests</span>
          <div className="flex gap-2">
            <PtPicker label="Ringtone" className="min-w-0 flex-1" value={sound.ringtone} options={RINGTONE_OPTIONS.map((o) => ({ value: o.value, label: o.label }))} onChange={(v) => { setSoundPrefs({ ringtone: v as RingtoneChoice }); previewRingtone(v as RingtoneChoice); }} />
            <button type="button" className="pt-gbtn h-12! flex-none rounded-3xl! px-5!" onClick={() => previewRingtone(sound.ringtone)}>Play</button>
          </div>
          <div className="pt-card mt-2 overflow-hidden">
            <SwitchRow name="Quiet hours" sub="No sounds between these times" on={sound.quiet.on} onClick={() => setSoundPrefs({ quiet: { on: !sound.quiet.on } })} />
            {sound.quiet.on ? (
              <div className="flex items-center gap-2 border-t border-(--pt-line) px-3.5 py-3">
                <input type="time" aria-label="Quiet hours start" value={sound.quiet.from} onChange={(e) => e.target.value && setSoundPrefs({ quiet: { from: e.target.value } })} className={time} />
                <span className="text-[14px] text-(--pt-muted)">to</span>
                <input type="time" aria-label="Quiet hours end" value={sound.quiet.to} onChange={(e) => e.target.value && setSoundPrefs({ quiet: { to: e.target.value } })} className={time} />
              </div>
            ) : null}
          </div>
        </>
      ) : null}
    </section>
  );
}

/* --------------------------------------------------------------- Workspace */

function Workspace({ session, back }: { session: ClientSession; back: () => void }) {
  const prefs = useWorkspacePrefs();
  const outlets = session.outlets;
  const options = [...(outlets.length > 1 ? [{ value: ALL_SCOPE as string, label: "All outlets" }] : []), ...outlets.map((o) => ({ value: o.id, label: o.name }))];
  const shown = options.some((o) => o.value === prefs.defaultOutlet) ? (prefs.defaultOutlet as string) : options.some((o) => o.value === session.defaultScope) ? session.defaultScope : (options[0]?.value ?? "");
  const label = "mb-1.5 block px-1 text-[13px] font-bold text-(--pt-muted)";
  return (
    <div className="pt">
      <Top title="Workspace" back={back} />
      <div className="pt-body" style={{ gap: 16 }}>
        <div>
          <span className={label}>Default outlet</span>
          <PtPicker label="Default outlet" value={shown} disabled={!options.length} options={options} onChange={(v) => { setWorkspacePrefs({ defaultOutlet: v }); toast.add({ title: "Saved", type: "success" }); }} />
        </div>
        <div>
          <span className={label}>Default reporting period</span>
          <PtPicker label="Default reporting period" value={prefs.defaultRange} options={RANGE_OPTIONS} onChange={(v) => { setWorkspacePrefs({ defaultRange: v as DefaultRange }); toast.add({ title: "Saved", type: "success" }); }} />
        </div>
        <Hint>The outlet the app opens on, and the period Analytics starts with. Saved on this phone.</Hint>
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------- Privacy */

function Privacy({ agreements, back }: { agreements: AgreementAck[]; back: () => void }) {
  const live = useClientLive();
  return (
    <div className="pt">
      <Top title="Privacy & agreements" back={back} />
      <div className="pt-body" style={{ gap: 14 }}>
        <div className="pt-card overflow-hidden">
          <div className="pt-row">
            <span className="min-w-0 flex-1"><span className="pt-nm">Privacy Policy</span><span className="pt-sub">Beeliv will publish this on its website</span></span>
            <PtChip tone="mu">Coming soon</PtChip>
          </div>
          <div className="pt-row">
            <span className="min-w-0 flex-1"><span className="pt-nm">Terms of Service</span><span className="pt-sub">Beeliv will publish this on its website</span></span>
            <PtChip tone="mu">Coming soon</PtChip>
          </div>
        </div>
        <section className="flex flex-col gap-2">
          <h2 className="pt-h2">Accepted agreements</h2>
          {agreements.length ? (
            <div className="pt-card overflow-hidden">
              {agreements.map((a) => (
                <div key={a.id} className="pt-row">
                  <span className="min-w-0 flex-1">
                    <span className="pt-nm whitespace-normal!">{a.title}</span>
                    <span className="pt-sub">{a.acknowledged ? `${a.version ? `Version ${a.version} · ` : ""}${maybeDate(a.acknowledgedAt, (d) => `Accepted ${fullDate(d)}`, "Accepted")}` : "Not accepted yet"}</span>
                  </span>
                  {a.acknowledged ? <PtChip tone="ok">Accepted</PtChip> : <Link href="/client/setup?step=4" className="pt-gbtn">Review</Link>}
                </div>
              ))}
            </div>
          ) : (
            <p className="pt-card m-0 px-4 py-5 text-center text-[14px] text-(--pt-muted)">{live ? "Your accepted agreements will show here soon." : "No agreements on your account."}</p>
          )}
        </section>
        <Hint>Beeliv will provide the full text of each agreement.</Hint>
      </div>
    </div>
  );
}
