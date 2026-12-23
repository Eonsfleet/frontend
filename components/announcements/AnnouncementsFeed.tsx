'use client'

import React, { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Search, Megaphone, CheckCircle2, ChevronRight } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { QueryError } from '@/components/shared/QueryError'
import { cn } from '@/lib/utils'
import * as api from '@/lib/api/announcements'
import { htmlToText } from '@/lib/sanitizeHtml'
import { TYPE_LABELS, TYPE_STYLE } from './labels'

export function AnnouncementsFeed({ onOpen, items, isLoading, isError, refetch }: {
    onOpen: (id: string) => void
    items: api.Announcement[]
    isLoading: boolean
    isError: boolean
    refetch: () => void
}) {
    const [search, setSearch] = useState('')
    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase()
        return q ? items.filter((a) => `${a.title} ${a.summary ?? ''}`.toLowerCase().includes(q)) : items
    }, [items, search])

    return (
        <div className="space-y-4">
            <div className="relative max-w-sm">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input placeholder="Search announcements…" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
            </div>

            {isError ? (
                <QueryError onRetry={refetch} />
            ) : isLoading ? (
                <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-20 w-full rounded-xl" />)}</div>
            ) : filtered.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-white py-16 text-center">
                    <Megaphone className="mx-auto mb-3 h-10 w-10 text-slate-300" />
                    <p className="text-sm font-medium text-slate-600">{search ? 'No announcements match your search' : 'No announcements yet'}</p>
                    <p className="mt-1 text-xs text-slate-400">Updates from EonsFleet and your organisation will appear here.</p>
                </div>
            ) : (
                <ul className="space-y-3">
                    {filtered.map((a) => {
                        const isPrivate = a.visibility !== 'public'
                        const unread = isPrivate && !a.engagement?.read_at
                        const pendingAck = !!a.requires_acknowledgement && !a.engagement?.acknowledged_at
                        return (
                            <li key={a.id}>
                                <button
                                    type="button"
                                    onClick={() => onOpen(String(a.id))}
                                    className="group flex w-full items-center gap-4 rounded-xl border border-slate-200 bg-white p-4 text-left transition-all hover:border-blue-200 hover:shadow-sm"
                                >
                                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-50 transition-colors group-hover:bg-blue-50">
                                        <Megaphone className="h-5 w-5 text-slate-400 group-hover:text-blue-500" />
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-center gap-2">
                                            <p className={cn('truncate text-sm text-slate-900', unread ? 'font-bold' : 'font-medium')}>{a.title}</p>
                                            {unread && <span className="h-2 w-2 shrink-0 rounded-full bg-blue-600" aria-label="Unread" />}
                                        </div>
                                        <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">{a.summary || htmlToText(a.body_html)}</p>
                                        <div className="mt-2 flex flex-wrap items-center gap-2">
                                            <Badge variant="outline" className={TYPE_STYLE}>{TYPE_LABELS[a.type] ?? a.type}</Badge>
                                            {pendingAck && <Badge variant="outline" className="border-amber-100 bg-amber-50 text-amber-700">Needs acknowledgement</Badge>}
                                            {a.requires_acknowledgement && !pendingAck && (
                                                <span className="flex items-center gap-1 text-xs text-emerald-600"><CheckCircle2 className="h-3.5 w-3.5" />Acknowledged</span>
                                            )}
                                        </div>
                                    </div>
                                    <div className="flex shrink-0 items-center gap-2 text-xs text-slate-400">
                                        {a.published_at && api.relativeTime(a.published_at)}
                                        <ChevronRight className="h-4 w-4 text-slate-300 group-hover:text-blue-500" />
                                    </div>
                                </button>
                            </li>
                        )
                    })}
                </ul>
            )}
        </div>
    )
}
