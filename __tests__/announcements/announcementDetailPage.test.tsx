import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/lib/api/client', () => ({ default: { get: vi.fn(), post: vi.fn(), patch: vi.fn() } }))
vi.mock('@/lib/echo', () => ({ getEcho: () => null }))
vi.mock('next/navigation', () => ({ useParams: () => ({ id: '3' }), useRouter: () => ({ push: vi.fn() }) }))
import apiClient from '@/lib/api/client'
import AnnouncementDetailPage from '@/app/(portal)/announcements/[id]/page'

const base = { type: 'operational_announcement', summary: 's', publish_at: null, published_at: null, expires_at: null }
const wrap = () =>
    render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><AnnouncementDetailPage /></QueryClientProvider>)

describe('AnnouncementDetailPage', () => {
    beforeEach(() => vi.clearAllMocks())

    it('marks a private announcement read on open, then acknowledges as a separate action', async () => {
        vi.mocked(apiClient.get).mockResolvedValue({ data: { data: { ...base, id: 3, visibility: 'organization_specific', title: 'Depot closed', body_html: '<p>Hello</p><script>x</script>', requires_acknowledgement: true, engagement: { read_at: null, acknowledged_at: null } } } })
        vi.mocked(apiClient.post).mockResolvedValue({ data: { data: { announcement_id: 3, read_at: 'now', acknowledged_at: null } } })

        wrap()
        expect(await screen.findByText('Depot closed')).toBeTruthy()
        await waitFor(() => expect(apiClient.post).toHaveBeenCalledWith('/announcements/3/read'))
        expect(document.body.innerHTML).not.toContain('<script')

        const btn = await screen.findByRole('button', { name: /acknowledge/i })
        await waitFor(() => expect((btn as HTMLButtonElement).disabled).toBe(false))
        await userEvent.click(btn)
        await waitFor(() => expect(apiClient.post).toHaveBeenCalledWith('/announcements/3/acknowledge'))
    })

    it('does not track reads for public announcements', async () => {
        vi.mocked(apiClient.get).mockResolvedValue({ data: { data: { ...base, id: 4, type: 'promotion', visibility: 'public', title: 'Promo', body_html: '<p>x</p>' } } })
        wrap()
        await screen.findByText('Promo')
        expect(apiClient.post).not.toHaveBeenCalled()
    })

    it('shows a friendly state when the announcement is outside the audience (404)', async () => {
        vi.mocked(apiClient.get).mockRejectedValue({ response: { status: 404 } })
        wrap()
        expect(await screen.findByText(/isn.t available/)).toBeTruthy()
    })
})
