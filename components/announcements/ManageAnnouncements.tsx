'use client'

import React, { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import { BarChart3, Copy, Loader2, Megaphone, Pencil, Plus, Archive, Undo2, Send } from 'lucide-react'
import { toast } from 'sonner'
import { Skeleton } from '@/components/ui/skeleton'
import { QueryError } from '@/components/shared/QueryError'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import * as api from '@/lib/api/announcements'
import { getRoles, getUsers } from '@/lib/api/settings'
import { RichTextEditor } from './RichTextEditor'
import { AnnouncementBody } from './AnnouncementBody'
import { STATUS_LABELS, STATUS_STYLES, TYPE_LABELS } from './labels'
import { AnnouncementFormState, buildPayload, emptyForm, formFromAnnouncement, validateForPublish } from './announcementForm'

const KEY = ['managed-announcements']
const errorMessage = (e: unknown, fallback: string) => {
    const err = e as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } }
    const first = err.response?.data?.errors && Object.values(err.response.data.errors)[0]?.[0]
    return first || err.response?.data?.message || fallback
}

function useLifecycle(fn: (id: string | number) => Promise<unknown>, done: string, refresh: () => void) {
    return useMutation({ mutationFn: fn, onSuccess: () => { toast.success(done); refresh() }, onError: (e) => toast.error(errorMessage(e, 'Action failed')) })
}

export function ManageAnnouncements({ newRequest = 0, onRequestHandled }: { newRequest?: number; onRequestHandled?: () => void }) {
    const queryClient = useQueryClient()
    const [editing, setEditing] = useState<{ id: string | null; form: AnnouncementFormState } | null>(null)
    const [metricsFor, setMetricsFor] = useState<api.Announcement | null>(null)
    const [showPreview, setShowPreview] = useState(false)

    const openNew = () => setEditing({ id: null, form: emptyForm() })
    useEffect(() => {
        // The header button switches tabs, so this may mount with a request already pending.
        if (newRequest > 0) {
            // eslint-disable-next-line react-hooks/set-state-in-effect -- header button requests the editor
            openNew()
            onRequestHandled?.()
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [newRequest])

    const { data, isLoading, isError, refetch } = useQuery({ queryKey: KEY, queryFn: () => api.listManagedAnnouncements({ per_page: 50 }) })
    const { data: rolesData } = useQuery({ queryKey: ['settings-roles-simple'], queryFn: getRoles, enabled: !!editing })
    const { data: usersData } = useQuery({ queryKey: ['users-list-simple'], queryFn: () => getUsers({ per_page: 100 }), enabled: !!editing })

    const refresh = () => queryClient.invalidateQueries({ queryKey: KEY })
    const unschedule = useLifecycle(api.unscheduleAnnouncement, 'Returned to draft', refresh)
    const archive = useLifecycle(api.archiveAnnouncement, 'Announcement archived', refresh)
    const duplicate = useLifecycle(api.duplicateAnnouncement, 'Draft copy created', refresh)

    const save = useMutation({
        mutationFn: async ({ publish }: { publish: boolean }) => {
            if (!editing) return
            const payload = buildPayload(editing.form)
            const saved = editing.id ? await api.updateAnnouncement(editing.id, payload) : await api.createAnnouncement(payload)
            if (publish) await api.publishAnnouncement(saved.id)
            return saved
        },
        onSuccess: (_d, { publish }) => {
            toast.success(publish ? (editing?.form.publish_at ? 'Announcement scheduled' : 'Announcement published') : 'Draft saved')
            setEditing(null)
            setShowPreview(false)
            refresh()
        },
        onError: (e) => toast.error(errorMessage(e, 'Could not save announcement')),
    })

    const form = editing?.form
    const patch = (p: Partial<AnnouncementFormState>) => setEditing((s) => (s ? { ...s, form: { ...s.form, ...p } } : s))
    const toggle = (key: 'role_ids' | 'user_ids', id: number) =>
        form && patch({ [key]: form[key].includes(id) ? form[key].filter((x) => x !== id) : [...form[key], id] } as Partial<AnnouncementFormState>)
    const problems = form ? validateForPublish(form) : []
    const items = data?.data ?? []

    return (
        <div className="space-y-4">
            {isError ? (
                <QueryError onRetry={() => refetch()} />
            ) : isLoading ? (
                <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-20 w-full rounded-xl" />)}</div>
            ) : items.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-white py-16 text-center">
                    <Megaphone className="mx-auto mb-3 h-10 w-10 text-slate-300" />
                    <p className="text-sm font-medium text-slate-600">You haven&apos;t published anything yet</p>
                    <p className="mt-1 text-xs text-slate-400">Share notices with everyone in your organisation, or only the roles and people you choose.</p>
                    <Button className="mt-4" onClick={openNew}><Plus className="mr-2 h-4 w-4" />New announcement</Button>
                </div>
            ) : (
                <ul className="space-y-3">
                    {items.map((a) => {
                        const status = a.status ?? 'draft'
                        return (
                            <li key={a.id} className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-white p-4 transition-all hover:border-blue-200 hover:shadow-sm">
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-50">
                                    <Megaphone className="h-5 w-5 text-slate-400" />
                                </div>
                                <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <p className="truncate text-sm font-medium text-slate-900">{a.title}</p>
                                        <Badge variant="outline" className={STATUS_STYLES[status]}>{STATUS_LABELS[status]}</Badge>
                                    </div>
                                    <p className="mt-0.5 text-xs text-slate-500">
                                        {TYPE_LABELS[a.type]} ·{' '}
                                        {a.published_at ? `Published ${format(new Date(a.published_at), 'PP')}` : a.publish_at ? `Goes out ${format(new Date(a.publish_at), 'PPp')}` : 'Not published'}
                                    </p>
                                    {a.publication_error && <p className="mt-1 text-xs text-rose-600">{a.publication_error}</p>}
                                </div>
                                <div className="flex gap-1">
                                    {status === 'draft' && (
                                        <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-blue-600" aria-label={`Edit ${a.title}`} onClick={() => setEditing({ id: String(a.id), form: formFromAnnouncement(a) })}><Pencil className="h-4 w-4" /></Button>
                                    )}
                                    {status === 'scheduled' && (
                                        <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-blue-600" aria-label={`Unschedule ${a.title}`} onClick={() => unschedule.mutate(a.id)}><Undo2 className="h-4 w-4" /></Button>
                                    )}
                                    {(status === 'published' || status === 'expired') && (
                                        <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-blue-600" aria-label={`View engagement for ${a.title}`} onClick={() => setMetricsFor(a)}><BarChart3 className="h-4 w-4" /></Button>
                                    )}
                                    <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-emerald-600" aria-label={`Duplicate ${a.title}`} onClick={() => duplicate.mutate(a.id)}><Copy className="h-4 w-4" /></Button>
                                    {status !== 'archived' && (
                                        <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-rose-600" aria-label={`Archive ${a.title}`} onClick={() => archive.mutate(a.id)}><Archive className="h-4 w-4" /></Button>
                                    )}
                                </div>
                            </li>
                        )
                    })}
                </ul>
            )}

            <Dialog open={!!editing} onOpenChange={(open) => { if (!open) { setEditing(null); setShowPreview(false) } }}>
                <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
                    <DialogHeader>
                        <DialogTitle>{editing?.id ? 'Edit announcement' : 'New announcement'}</DialogTitle>
                        <DialogDescription>Visible only to people in your organisation who match the audience below.</DialogDescription>
                    </DialogHeader>
                    {form && (
                        <div className="space-y-4">
                            <div className="space-y-2">
                                <Label>Type</Label>
                                <Select value={form.type} onValueChange={(v) => patch({ type: v as api.AnnouncementType })}>
                                    <SelectTrigger><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="operational_announcement">{TYPE_LABELS.operational_announcement}</SelectItem>
                                        <SelectItem value="product_announcement">{TYPE_LABELS.product_announcement}</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="ann-title">Title</Label>
                                <Input id="ann-title" value={form.title} onChange={(e) => patch({ title: e.target.value })} />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="ann-summary">Summary</Label>
                                <Textarea id="ann-summary" rows={2} value={form.summary} onChange={(e) => patch({ summary: e.target.value })} placeholder="Shown on cards and in lists" />
                            </div>
                            <div className="space-y-2">
                                <Label>Message</Label>
                                <RichTextEditor value={form.body_html} onChange={(html) => patch({ body_html: html })} placeholder="Write the announcement…" />
                            </div>

                            <div className="space-y-2">
                                <Label>Audience</Label>
                                <Select value={form.audienceMode} onValueChange={(v) => patch({ audienceMode: v as 'all' | 'selected' })}>
                                    <SelectTrigger><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">Everyone in my organisation</SelectItem>
                                        <SelectItem value="selected">Selected roles / people</SelectItem>
                                    </SelectContent>
                                </Select>
                                {form.audienceMode === 'selected' && (
                                    <div className="grid grid-cols-2 gap-3">
                                        <fieldset className="max-h-40 space-y-1 overflow-y-auto rounded-lg border p-3">
                                            <legend className="px-1 text-xs font-bold text-slate-500">Roles</legend>
                                            {rolesData?.data?.roles?.map((r) => (
                                                <label key={r.id} className="flex items-center gap-2 text-sm">
                                                    <input type="checkbox" checked={form.role_ids.includes(Number(r.id))} onChange={() => toggle('role_ids', Number(r.id))} />
                                                    {r.attributes.name}
                                                </label>
                                            ))}
                                        </fieldset>
                                        <fieldset className="max-h-40 space-y-1 overflow-y-auto rounded-lg border p-3">
                                            <legend className="px-1 text-xs font-bold text-slate-500">People</legend>
                                            {usersData?.data?.users?.map((u) => (
                                                <label key={u.id} className="flex items-center gap-2 text-sm">
                                                    <input type="checkbox" checked={form.user_ids.includes(Number(u.id))} onChange={() => toggle('user_ids', Number(u.id))} />
                                                    {u.attributes.full_name}
                                                </label>
                                            ))}
                                        </fieldset>
                                    </div>
                                )}
                            </div>

                            <label className="flex items-center gap-2 text-sm">
                                <input type="checkbox" checked={form.requires_acknowledgement} onChange={(e) => patch({ requires_acknowledgement: e.target.checked })} />
                                Require recipients to acknowledge
                            </label>

                            <div className="grid grid-cols-2 gap-3">
                                <div className="space-y-2">
                                    <Label htmlFor="ann-publish">Publish at (optional)</Label>
                                    <Input id="ann-publish" type="datetime-local" value={form.publish_at} onChange={(e) => patch({ publish_at: e.target.value })} />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="ann-expires">Expires at (optional)</Label>
                                    <Input id="ann-expires" type="datetime-local" value={form.expires_at} onChange={(e) => patch({ expires_at: e.target.value })} />
                                </div>
                            </div>

                            {showPreview && (
                                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                                    <p className="text-sm font-bold text-slate-900">{form.title || 'Untitled'}</p>
                                    <p className="mb-2 text-xs text-slate-500">{form.summary}</p>
                                    <AnnouncementBody html={form.body_html} />
                                </div>
                            )}
                            {problems.length > 0 && (
                                <ul className="list-disc pl-5 text-xs text-amber-700" aria-label="Required before publishing">
                                    {problems.map((p) => <li key={p}>{p}</li>)}
                                </ul>
                            )}
                        </div>
                    )}
                    <DialogFooter className="gap-2">
                        <Button variant="outline" onClick={() => setShowPreview((v) => !v)}>{showPreview ? 'Hide preview' : 'Preview'}</Button>
                        <Button variant="outline" disabled={!form?.title.trim() || save.isPending} onClick={() => save.mutate({ publish: false })}>Save draft</Button>
                        <Button disabled={problems.length > 0 || save.isPending} onClick={() => save.mutate({ publish: true })}>
                            {save.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
                            {form?.publish_at ? 'Schedule' : 'Publish now'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <EngagementDialog announcement={metricsFor} onClose={() => setMetricsFor(null)} />
        </div>
    )
}

function EngagementDialog({ announcement, onClose }: { announcement: api.Announcement | null; onClose: () => void }) {
    const { data, isLoading } = useQuery({
        queryKey: ['announcement-engagement', announcement?.id],
        queryFn: () => api.getAnnouncementEngagement(announcement!.id),
        enabled: !!announcement,
    })
    const stat = (label: string, v: number | null | undefined) => (
        <div className="rounded-lg border border-slate-200 bg-white p-3">
            <p className="text-xs font-medium text-slate-500">{label}</p>
            <p className="text-2xl font-black text-slate-900">{v ?? '—'}</p>
        </div>
    )
    return (
        <Dialog open={!!announcement} onOpenChange={(o) => !o && onClose()}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>{announcement?.title}</DialogTitle>
                    <DialogDescription>Engagement for the audience at publication time.</DialogDescription>
                </DialogHeader>
                {isLoading ? (
                    <Loader2 className="mx-auto h-6 w-6 animate-spin text-slate-300" />
                ) : data && !data.snapshot_available ? (
                    <p className="text-sm text-slate-500">Metrics are unavailable: this announcement was published before recipient snapshots existed.</p>
                ) : (
                    <div className="grid grid-cols-2 gap-3">
                        {stat('Intended', data?.intended_recipient_count)}
                        {stat('Read', data?.read_count)}
                        {stat('Unread', data?.unread_count)}
                        {stat('Acknowledged', data?.acknowledgement_count)}
                        {stat('Outstanding acks', data?.outstanding_acknowledgement_count)}
                        {stat('In-app delivered', data?.in_app_delivered_recipient_count)}
                        {stat('Push accepted', data?.push_accepted_recipient_count)}
                    </div>
                )}
            </DialogContent>
        </Dialog>
    )
}
