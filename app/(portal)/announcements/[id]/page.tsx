"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { ArrowLeft, CheckCircle2, ExternalLink, Loader2, Megaphone } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { QueryError } from "@/components/shared/QueryError";
import * as api from "@/lib/api/announcements";
import { invalidateNotificationInbox } from "@/hooks/useRealtimeNotifications";
import { AnnouncementBody } from "@/components/announcements/AnnouncementBody";
import { TYPE_LABELS, TYPE_STYLE } from "@/components/announcements/labels";

export default function AnnouncementDetailPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["announcement", id],
    queryFn: () => api.getAnnouncement(id),
    retry: false,
  });

  const refresh = () => {
    ["announcements-feed", "announcement", "announcement-summary"].forEach((k) =>
      queryClient.invalidateQueries({ queryKey: [k] }),
    );
    invalidateNotificationInbox(queryClient);
  };
  const readMutation = useMutation({ mutationFn: api.markAnnouncementRead, onSuccess: refresh });
  const ackMutation = useMutation({
    mutationFn: api.acknowledgeAnnouncement,
    onSuccess: () => {
      toast.success("Announcement acknowledged");
      refresh();
    },
    onError: () => toast.error("Could not acknowledge this announcement"),
  });

  const isPrivate = !!data && data.visibility !== "public";
  const needsRead = isPrivate && !data?.engagement?.read_at;
  // Opening the page is the explicit "read" action; the API never records a read on GET.
  useEffect(() => {
    if (data && needsRead && readMutation.isIdle) readMutation.mutate(data.id);
  }, [data, needsRead, readMutation]);

  const read = !!data?.engagement?.read_at || readMutation.isSuccess;
  const acknowledged = !!data?.engagement?.acknowledged_at || ackMutation.isSuccess;
  const notFound = (error as { response?: { status?: number } } | null)?.response?.status === 404;

  return (
    <div className="space-y-6 p-6 lg:p-8 max-w-3xl mx-auto">
      <Link href="/announcements" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" /> All announcements
      </Link>

      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-8 w-2/3" />
          <Skeleton className="h-48 w-full rounded-xl" />
        </div>
      ) : notFound ? (
        <div className="rounded-xl border border-dashed border-slate-200 bg-white py-16 text-center">
          <Megaphone className="mx-auto mb-3 h-10 w-10 text-slate-300" />
          <p className="text-sm font-medium text-slate-600">This announcement isn&apos;t available</p>
          <p className="mt-1 text-xs text-slate-400">It may have expired, or it isn&apos;t addressed to you.</p>
        </div>
      ) : isError || !data ? (
        <QueryError onRetry={() => refetch()} />
      ) : (
        <>
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <Badge variant="outline" className={TYPE_STYLE}>{TYPE_LABELS[data.type] ?? data.type}</Badge>
              {data.published_at && <span>{format(new Date(data.published_at), "PPp")}</span>}
            </div>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">{data.title}</h1>
            {data.summary && <p className="mt-1 text-sm text-slate-500">{data.summary}</p>}
          </div>

          <Card className="shadow-sm border-slate-200">
            <CardContent className="p-6 space-y-5">
              <AnnouncementBody html={data.body_html} />
              {data.information_page && (
                <Button asChild>
                  <a href={`/${data.information_page.slug}`}>
                    {data.information_page.cta_label || "Learn more"}
                    <ExternalLink className="ml-2 h-4 w-4" />
                  </a>
                </Button>
              )}
            </CardContent>
          </Card>

          {data.requires_acknowledgement && (
            <div
              className={`flex items-center justify-between gap-4 rounded-xl border p-4 ${acknowledged ? "border-emerald-100 bg-emerald-50" : "border-amber-100 bg-amber-50"}`}
            >
              <div>
                <p className={`text-sm font-medium ${acknowledged ? "text-emerald-800" : "text-amber-800"}`}>
                  {acknowledged ? "Acknowledged" : "Acknowledgement required"}
                </p>
                <p className={`text-xs ${acknowledged ? "text-emerald-700" : "text-amber-700"}`}>
                  {acknowledged
                    ? "Thanks. Your confirmation has been recorded."
                    : "Confirm that you have read and understood this announcement."}
                </p>
              </div>
              {acknowledged ? (
                <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
              ) : (
                <Button disabled={!read || ackMutation.isPending} onClick={() => ackMutation.mutate(data.id)}>
                  {ackMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Acknowledge
                </Button>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
