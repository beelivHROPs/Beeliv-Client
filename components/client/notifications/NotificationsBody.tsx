"use client";

/**
 * Client notifications: the shared notification set (components/shared/notifications), the same design
 * every Beeliv app uses. This file maps the Client data onto it and keeps the Client behaviour:
 * opening marks read, delete asks first, "Mark all read", role-restricted and error states.
 * LIVE (a real client user): the same screen reads the real bell (lib/notifications/live.ts). Opening marks read and
 * follows the link; there is no delete (the server keeps the list; read items are cleared after 90 days).
 */
import { useMemo } from "react";
import { confirmAction } from "@/components/applicant/ConfirmDialog";
import { PageHeading } from "@/components/applicant/primitives";
import { NotificationList } from "@/components/shared/notifications/NotificationList";
import {
  NotificationError,
  NotificationSkeleton,
} from "@/components/shared/notifications/NotificationStates";
import { toast } from "@/components/ui/toast";
import { useNotifications } from "@/lib/client/hooks";
import {
  deleteNotification,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/lib/client/service";
import { fromClient } from "@/lib/notifications/adapters";
import { errorMessage } from "@/lib/shared/error-messages";
import { useLiveNotifications } from "@/lib/notifications/live";
import { useClientLive } from "@/components/client/ClientLiveBoot";
import { AlertSettingsCard } from "@/components/shared/notifications/NotificationDesk";
import { setSoundPrefs, useSoundPrefs } from "@/lib/admin/sound";
import { PcNotifications } from "@/components/client/phone/PcNotifications";
import { PhoneOr, PcListSk } from "@/components/client/phone/PcSkeletons";

/** Prototype DK_N_client right column: only real, saved settings (Sound is this device's sound switch). */
function ClientAlerts() {
  const sound = useSoundPrefs();
  return (
    <AlertSettingsCard
      rows={[
        {
          key: "sound",
          label: "Sound",
          on: sound.on,
          onChange: (on) => setSoundPrefs({ on }),
        },
      ]}
      note="Important updates always reach you. Choose the rest in Settings."
      settingsHref="/client/settings#s-notif"
      settingsLabel="All notification settings"
    />
  );
}

const EMPTY_TEXT =
  "Updates about candidates, workforce requests and documents will show up here.";

export function NotificationsBody() {
  return useClientLive() ? (
    <LiveNotificationsBody />
  ) : (
    <SampleNotificationsBody />
  );
}

function SampleNotificationsBody() {
  const { data, status, retry } = useNotifications();
  const items = useMemo(() => (data ?? []).map(fromClient), [data]);

  async function markAll() {
    try {
      await markAllNotificationsRead();
      toast.add({ title: "All notifications marked as read", type: "success" });
    } catch (e) {
      toast.add({
        title: "We couldn't update your notifications",
        description: errorMessage(e),
        type: "error",
      });
    }
  }

  return (
    <div>
      <div
        className={
          status === "ready"
            ? "w-full max-[767px]:hidden min-[1000px]:hidden"
            : status === "loading" ? "w-full max-[767px]:hidden" : "w-full"
        }
      >
        <PageHeading title="Notifications" />
      </div>
      {status === "loading" ? (
        <PhoneOr phone={<PcListSk title="Notifications" href="/client" />}>
          <div className="w-full">
            <NotificationSkeleton />
          </div>
        </PhoneOr>
      ) : status === "error" || status === "restricted" ? (
        <div className="w-full">
          <NotificationError
            onRetry={retry}
            restricted={status === "restricted"}
          />
        </div>
      ) : (
        <>
          <div className="min-[768px]:hidden">
            <PcNotifications
              items={items}
              onOpen={(n) => {
                if (n.readAt === null) void markNotificationRead(n.id);
              }}
              onMarkAllRead={markAll}
            />
          </div>
          <div className="max-[767px]:hidden">
            <NotificationList
              wide
              aside={<ClientAlerts />}
              items={items}
              emptyText={EMPTY_TEXT}
              onOpen={(n) => {
                if (n.readAt === null) void markNotificationRead(n.id);
              }}
              onMarkAllRead={markAll}
              onDelete={async (n) => {
                const ok = await confirmAction({
                  tone: "danger",
                  title: "Delete this notification?",
                  description: `"${n.title}" will be removed from your notifications. This can't be undone.`,
                  confirmLabel: "Delete",
                });
                if (!ok) return;
                void deleteNotification(n.id);
                toast.add({ title: "Notification deleted" });
              }}
            />
          </div>
        </>
      )}
    </div>
  );
}

/** Live: the real notifications. Same heading, states and list as the sample screen. */
function LiveNotificationsBody() {
  const live = useLiveNotifications("client");

  async function markAll() {
    try {
      await live.markAllRead();
      toast.add({ title: "All notifications marked as read", type: "success" });
    } catch (e) {
      toast.add({
        title: "We couldn't update your notifications",
        description: errorMessage(e),
        type: "error",
      });
    }
  }

  return (
    <div>
      <div
        className={
          live.status === "ready"
            ? "w-full max-[767px]:hidden min-[1000px]:hidden"
            : live.status === "loading" ? "w-full max-[767px]:hidden" : "w-full"
        }
      >
        <PageHeading title="Notifications" />
      </div>
      {live.status === "loading" ? (
        <PhoneOr phone={<PcListSk title="Notifications" href="/client" />}>
          <div className="w-full">
            <NotificationSkeleton />
          </div>
        </PhoneOr>
      ) : live.status === "error" || live.status === "restricted" ? (
        <div className="w-full">
          <NotificationError
            onRetry={live.retry}
            restricted={live.status === "restricted"}
          />
        </div>
      ) : (
        <>
          <div className="min-[768px]:hidden">
            <PcNotifications
              items={live.items}
              onOpen={(n) => {
                if (n.readAt === null) void live.markRead(n.id);
              }}
              onMarkAllRead={markAll}
              hasMore={live.hasMore}
              loadingMore={live.loadingMore}
              onLoadMore={() => void live.loadMore()}
            />
          </div>
          <div className="max-[767px]:hidden">
            <NotificationList
              wide
              aside={<ClientAlerts />}
              items={live.items}
              emptyText={EMPTY_TEXT}
              onOpen={(n) => {
                if (n.readAt === null) void live.markRead(n.id);
              }}
              onMarkAllRead={markAll}
              hasMore={live.hasMore}
              loadingMore={live.loadingMore}
              onLoadMore={() => void live.loadMore()}
            />
          </div>
        </>
      )}
    </div>
  );
}
