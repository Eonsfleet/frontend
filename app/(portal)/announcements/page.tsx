"use client";

import React, { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BellRing, CheckCircle2, Megaphone, Plus, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { usePermission } from "@/hooks/usePermission";
import * as api from "@/lib/api/announcements";
import { AnnouncementsFeed } from "@/components/announcements/AnnouncementsFeed";
import { useRouter } from "next/navigation";
import { ManageAnnouncements } from "@/components/announcements/ManageAnnouncements";
import { StatCard } from "@/components/announcements/StatCard";

export default function AnnouncementsPage() {
  const { can } = usePermission();
  const canPublish = can("notifications:configure");
  const [tab, setTab] = useState("received");
  const router = useRouter();
  const [newRequest, setNewRequest] = useState(0);

  const feed = useQuery({
    queryKey: ["announcements-feed"],
    queryFn: () => api.getAnnouncementFeed({ per_page: 50 }),
  });
  const items = useMemo(() => feed.data?.data ?? [], [feed.data]);
  const stats = useMemo(() => {
    const priv = items.filter((a) => a.visibility !== "public");
    return {
      total: items.length,
      unread: priv.filter((a) => !a.engagement?.read_at).length,
      pending: items.filter((a) => a.requires_acknowledgement && !a.engagement?.acknowledged_at).length,
      done: items.filter((a) => a.requires_acknowledgement && a.engagement?.acknowledged_at).length,
    };
  }, [items]);

  return (
    <div className="space-y-6 p-6 lg:p-8 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Announcements</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Updates from EonsFleet and your organisation{canPublish ? ", plus the notices you send to your team" : ""}
          </p>
        </div>
        {canPublish && (
          <Button
            className="shrink-0"
            onClick={() => {
              setTab("publish");
              setNewRequest((n) => n + 1);
            }}
          >
            <Plus className="mr-2 h-4 w-4" />
            New announcement
          </Button>
        )}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Announcements" value={stats.total} icon={Megaphone} color="blue" />
        <StatCard label="Unread" value={stats.unread} icon={BellRing} color="amber" />
        <StatCard label="Needs acknowledgement" value={stats.pending} icon={ShieldCheck} color="rose" />
        <StatCard label="Acknowledged" value={stats.done} icon={CheckCircle2} color="emerald" />
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="received">Received</TabsTrigger>
          {canPublish && <TabsTrigger value="publish">Published by us</TabsTrigger>}
        </TabsList>
        <TabsContent value="received" className="mt-4">
          <AnnouncementsFeed
            onOpen={(id) => router.push(api.announcementHref(id))}
            items={items}
            isLoading={feed.isLoading}
            isError={feed.isError}
            refetch={() => feed.refetch()}
          />
        </TabsContent>
        {canPublish && (
          <TabsContent value="publish" className="mt-4">
            <ManageAnnouncements newRequest={newRequest} onRequestHandled={() => setNewRequest(0)} />
          </TabsContent>
        )}
      </Tabs>

    </div>
  );
}
