import { describe, it, expect, vi } from 'vitest'
import { sanitizeHtml } from '@/lib/sanitizeHtml'
import { normalizeList, getAnnouncementIdFromNotification } from '@/lib/api/announcements'
import { buildPayload, emptyForm, validateForPublish } from '@/components/announcements/announcementForm'
import { resolveRealtimeActionUrl } from '@/hooks/useRealtimeNotifications'

vi.mock('@/lib/echo', () => ({ getEcho: () => null }))

describe('sanitizeHtml', () => {
    it('removes scripts, handlers and unsafe links but keeps allowed formatting', () => {
        const out = sanitizeHtml('<h2>Hi</h2><script>alert(1)</script><p onclick="x()">a <strong>b</strong> <a href="javascript:alert(1)">bad</a> <a href="https://e.com">ok</a></p><img src=x onerror=alert(1)>')
        expect(out).not.toMatch(/script|onclick|onerror|javascript:|<img/i)
        expect(out).toContain('<h2>Hi</h2>')
        expect(out).toContain('<strong>b</strong>')
        expect(out).toContain('href="https://e.com"')
        expect(out).toContain('rel="noopener noreferrer nofollow"')
    })
})

describe('announcement notification routing', () => {
    const n = (type: string, data: Record<string, unknown>) => ({ attributes: { type, data } })
    it('finds the announcement id on ANNOUNCEMENT_PUBLISHED notifications', () => {
        expect(getAnnouncementIdFromNotification(n('ANNOUNCEMENT_PUBLISHED', { announcement_id: 7 }))).toBe('7')
        expect(getAnnouncementIdFromNotification(n('announcement_published', { announcementId: '9' }))).toBe('9')
    })
    it('ignores other notifications', () => {
        expect(getAnnouncementIdFromNotification(n('trip_started', { announcement_id: 7 }))).toBeNull()
        expect(getAnnouncementIdFromNotification(n('ANNOUNCEMENT_PUBLISHED', {}))).toBeNull()
    })
    it('routes realtime announcement payloads to the notifications page', () => {
        expect(resolveRealtimeActionUrl({ data: { announcement_id: 5 }, action_url: 'https://x/y' })).toBe('/announcements/5')
        expect(resolveRealtimeActionUrl({ action_url: '/trips/1' })).toBe('/trips/1')
    })
})

describe('normalizeList', () => {
    it('handles paginated and flat envelopes', () => {
        expect(normalizeList({ data: { data: [{ id: 1 }], last_page: 2 } }).data).toHaveLength(1)
        expect(normalizeList({ data: [{ id: 1 }] }).data).toHaveLength(1)
        expect(normalizeList(null).data).toEqual([])
    })
})

describe('announcement form', () => {
    it('always targets the organisation and maps the audience', () => {
        const f = { ...emptyForm(), title: ' T ', audienceMode: 'selected' as const, role_ids: [1], user_ids: [2] }
        const p = buildPayload(f)
        expect(p.visibility).toBe('organization_specific')
        expect(p.title).toBe('T')
        expect(p.audience).toEqual({ mode: 'selected', role_ids: [1], user_ids: [2] })
        expect(buildPayload(emptyForm()).audience).toEqual({ mode: 'all' })
    })
    it('flags what is missing before publish', () => {
        const errs = validateForPublish({ ...emptyForm(), audienceMode: 'selected', expires_at: '2000-01-01T00:00' })
        expect(errs).toEqual(expect.arrayContaining(['Add a title', 'Add a short summary', 'Write the announcement message', 'Select at least one role or user', 'Expiry must be in the future']))
        const ok = validateForPublish({ ...emptyForm(), title: 'a', summary: 'b', body_html: '<p>c</p>' })
        expect(ok).toEqual([])
    })
})


describe('relativeTime', () => {
    it('never says "in the future" for a slightly-ahead server timestamp', async () => {
        const { relativeTime } = await import('@/lib/api/announcements')
        const now = new Date('2026-12-22T12:00:00Z')
        expect(relativeTime('2026-12-22T13:00:00Z', now)).toBe('Just now')
        expect(relativeTime('2026-12-22T10:00:00Z', now)).toMatch(/ago/)
    })
})
