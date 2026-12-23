import type { Announcement, AnnouncementInput, AnnouncementType } from '@/lib/api/announcements'

export interface AnnouncementFormState {
    type: AnnouncementType
    title: string
    summary: string
    body_html: string
    requires_acknowledgement: boolean
    audienceMode: 'all' | 'selected'
    role_ids: number[]
    user_ids: number[]
    publish_at: string // datetime-local
    expires_at: string // datetime-local
}

export const emptyForm = (): AnnouncementFormState => ({
    type: 'operational_announcement',
    title: '',
    summary: '',
    body_html: '',
    requires_acknowledgement: false,
    audienceMode: 'all',
    role_ids: [],
    user_ids: [],
    publish_at: '',
    expires_at: '',
})

const toLocalInput = (iso: string | null) => {
    if (!iso) return ''
    const d = new Date(iso)
    const pad = (n: number) => String(n).padStart(2, '0')
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}
const toIso = (local: string) => (local ? new Date(local).toISOString() : null)

export function formFromAnnouncement(a: Announcement): AnnouncementFormState {
    return {
        type: a.type,
        title: a.title,
        summary: a.summary ?? '',
        body_html: a.body_html ?? '',
        requires_acknowledgement: !!a.requires_acknowledgement,
        audienceMode: a.audience?.mode ?? 'all',
        role_ids: (a.audience?.role_ids ?? []).map(Number),
        user_ids: (a.audience?.user_ids ?? []).map(Number),
        publish_at: toLocalInput(a.publish_at),
        expires_at: toLocalInput(a.expires_at),
    }
}

/** Organization administrators may only publish organization-specific announcements; the API derives the organization. */
export function buildPayload(f: AnnouncementFormState): AnnouncementInput {
    return {
        type: f.type,
        visibility: 'organization_specific',
        title: f.title.trim(),
        summary: f.summary.trim() || null,
        body_html: f.body_html || null,
        publish_at: toIso(f.publish_at),
        expires_at: toIso(f.expires_at),
        requires_acknowledgement: f.requires_acknowledgement,
        audience:
            f.audienceMode === 'all'
                ? { mode: 'all' }
                : { mode: 'selected', role_ids: f.role_ids, user_ids: f.user_ids },
    }
}

/** Mirrors the server's publication checks so problems show before a round trip. */
export function validateForPublish(f: AnnouncementFormState, now = new Date()): string[] {
    const errors: string[] = []
    if (!f.title.trim()) errors.push('Add a title')
    if (!f.summary.trim()) errors.push('Add a short summary')
    if (!f.body_html.replace(/<[^>]+>/g, '').trim()) errors.push('Write the announcement message')
    if (f.audienceMode === 'selected' && f.role_ids.length + f.user_ids.length === 0) errors.push('Select at least one role or user')
    if (f.expires_at && new Date(f.expires_at) <= now) errors.push('Expiry must be in the future')
    if (f.publish_at && f.expires_at && new Date(f.expires_at) <= new Date(f.publish_at)) errors.push('Expiry must be after the publish time')
    return errors
}
