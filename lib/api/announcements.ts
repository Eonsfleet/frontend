import { formatDistanceToNow } from 'date-fns'
import apiClient from './client'

export type AnnouncementType = 'promotion' | 'product_announcement' | 'operational_announcement'
export type AnnouncementVisibility = 'public' | 'authenticated' | 'organization_specific'
export type AnnouncementStatus = 'draft' | 'scheduled' | 'published' | 'expired' | 'archived'

export const ANNOUNCEMENT_PUSH_TYPE = 'ANNOUNCEMENT_PUBLISHED'

export interface AnnouncementAudience {
    mode: 'all' | 'selected'
    role_ids?: (number | string)[]
    user_ids?: (number | string)[]
    cluster_ids?: (number | string)[]
}

export interface AnnouncementInfoPage {
    id: number | string
    title: string
    slug: string
    visibility?: string
    status?: string
    cta_label?: string | null
}

export interface AnnouncementMedia {
    id: number | string
    kind: 'image' | 'video'
    variant: string
    alt_text?: string | null
    url?: string | null
}

export interface Announcement {
    id: number | string
    type: AnnouncementType
    visibility: AnnouncementVisibility
    status?: AnnouncementStatus
    title: string
    summary: string | null
    body_html: string | null
    publish_at: string | null
    published_at: string | null
    expires_at: string | null
    publication_error?: string | null
    requires_acknowledgement?: boolean
    audience?: AnnouncementAudience | null
    engagement?: { read_at: string | null; acknowledged_at: string | null } | null
    information_page?: AnnouncementInfoPage | null
    media?: AnnouncementMedia[]
}

export interface Paged<T> {
    data: T[]
    current_page?: number
    last_page?: number
    per_page?: number
    total?: number
}

export interface AnnouncementEngagement {
    snapshot_available: boolean
    recipient_snapshot_at: string | null
    intended_recipient_count: number | null
    read_count: number | null
    unread_count: number | null
    acknowledgement_count: number | null
    outstanding_acknowledgement_count: number | null
    in_app_delivered_recipient_count: number | null
    push_accepted_recipient_count: number | null
}

export interface AnnouncementInput {
    type: AnnouncementType
    visibility: AnnouncementVisibility
    title: string
    summary?: string | null
    body_html?: string | null
    publish_at?: string | null
    expires_at?: string | null
    audience?: AnnouncementAudience | null
    requires_acknowledgement?: boolean
}

// The API wraps payloads in the standard `data` envelope; a list is paginated inside it.
type Envelope<T> = { data: T }

const unwrap = <T>(body: Envelope<T> | T): T =>
    body && typeof body === 'object' && 'data' in (body as object) ? (body as Envelope<T>).data : (body as T)

/** Normalises both `{data:{data:[...]}}` and `{data:[...]}` list shapes. */
export function normalizeList<T>(body: unknown): Paged<T> {
    const inner = unwrap<unknown>(body as Envelope<unknown>)
    if (Array.isArray(inner)) return { data: inner as T[] }
    if (inner && typeof inner === 'object' && Array.isArray((inner as Paged<T>).data)) return inner as Paged<T>
    return { data: [] }
}

// ── Signed-in feed (dashboard + mobile) ─────────────────────────────────────
export const getAnnouncementFeed = async (params?: { page?: number; per_page?: number }): Promise<Paged<Announcement>> =>
    normalizeList<Announcement>((await apiClient.get('/announcements', { params })).data)

export const getAnnouncement = async (id: number | string): Promise<Announcement> =>
    unwrap<Announcement>((await apiClient.get(`/announcements/${id}`)).data)

export const getAnnouncementSummary = async (): Promise<{ unread_count: number; outstanding_acknowledgement_count: number }> =>
    unwrap((await apiClient.get('/announcements/summary')).data)

export const markAnnouncementRead = async (id: number | string) =>
    unwrap<{ announcement_id: number; read_at: string | null; acknowledged_at: string | null }>(
        (await apiClient.post(`/announcements/${id}/read`)).data,
    )

export const acknowledgeAnnouncement = async (id: number | string) =>
    unwrap<{ announcement_id: number; read_at: string | null; acknowledged_at: string | null }>(
        (await apiClient.post(`/announcements/${id}/acknowledge`)).data,
    )

// ── Organization administrator management ───────────────────────────────────
const ORG = '/organization/announcements'

export const listManagedAnnouncements = async (params?: { page?: number; per_page?: number }): Promise<Paged<Announcement>> =>
    normalizeList<Announcement>((await apiClient.get(ORG, { params })).data)

export const getManagedAnnouncement = async (id: number | string): Promise<Announcement> =>
    unwrap<Announcement>((await apiClient.get(`${ORG}/${id}`)).data)

export const createAnnouncement = async (input: AnnouncementInput): Promise<Announcement> =>
    unwrap<Announcement>((await apiClient.post(ORG, input)).data)

export const updateAnnouncement = async (id: number | string, input: Partial<AnnouncementInput>): Promise<Announcement> =>
    unwrap<Announcement>((await apiClient.patch(`${ORG}/${id}`, input)).data)

export const publishAnnouncement = async (id: number | string): Promise<Announcement> =>
    unwrap<Announcement>((await apiClient.post(`${ORG}/${id}/publish`)).data)

export const unscheduleAnnouncement = async (id: number | string): Promise<Announcement> =>
    unwrap<Announcement>((await apiClient.post(`${ORG}/${id}/unschedule`)).data)

export const archiveAnnouncement = async (id: number | string): Promise<Announcement> =>
    unwrap<Announcement>((await apiClient.post(`${ORG}/${id}/archive`)).data)

export const duplicateAnnouncement = async (id: number | string): Promise<Announcement> =>
    unwrap<Announcement>((await apiClient.post(`${ORG}/${id}/copies`)).data)

export const getAnnouncementEngagement = async (id: number | string): Promise<AnnouncementEngagement> =>
    unwrap<AnnouncementEngagement>((await apiClient.get(`${ORG}/${id}/engagement`)).data)

export const announcementHref = (id: number | string) => `/announcements/${id}`

// ── Notification → announcement routing ─────────────────────────────────────
/**
 * The ANNOUNCEMENT_PUBLISHED inbox notification carries only routing hints (neutral text, no content).
 * Returns the announcement id when a notification refers to one, so the client can load it from the feed.
 */
export function getAnnouncementIdFromNotification(n: { attributes: { type: string; data: Record<string, unknown> } }): string | null {
    const { type, data } = n.attributes
    const raw = data?.announcement_id ?? data?.announcementId
    const isAnnouncement = type === ANNOUNCEMENT_PUSH_TYPE || type.toLowerCase().includes('announcement') || data?.type === ANNOUNCEMENT_PUSH_TYPE
    if (!isAnnouncement || (typeof raw !== 'string' && typeof raw !== 'number')) return null
    return String(raw)
}

/** The API has been seen to stamp local times as UTC, so a just-published item can look like it is in the future. */
export function relativeTime(iso: string, now = new Date()): string {
    const d = new Date(iso)
    return d.getTime() > now.getTime() ? 'Just now' : formatDistanceToNow(d, { addSuffix: true })
}
