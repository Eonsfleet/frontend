'use client'

import React, { useMemo } from 'react'
import { sanitizeHtml } from '@/lib/sanitizeHtml'

const STYLES =
    'text-sm leading-relaxed text-slate-700 [&_h1]:text-xl [&_h1]:font-bold [&_h2]:text-lg [&_h2]:font-bold [&_h3]:text-base [&_h3]:font-bold [&_p]:my-2 ' +
    '[&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_blockquote]:border-l-4 [&_blockquote]:border-slate-200 [&_blockquote]:pl-3 [&_blockquote]:italic ' +
    '[&_a]:text-blue-600 [&_a]:underline'

/** Renders announcement HTML only after it has passed the allowlist sanitiser. */
export function AnnouncementBody({ html }: { html: string | null | undefined }) {
    const safe = useMemo(() => sanitizeHtml(html), [html])
    if (!safe) return null
    return <div className={STYLES} data-testid="announcement-body" dangerouslySetInnerHTML={{ __html: safe }} />
}
