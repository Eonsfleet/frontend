import React from 'react'
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/lib/api/notifications', () => ({
    getInbox: vi.fn().mockResolvedValue({
        data: {
            notifications: [
                { id: 'a', attributes: { type: 'ANNOUNCEMENT_PUBLISHED', subject: 'New announcement', body: 'Open it to read', data: { announcement_id: 12 }, is_read: false, read_at: null, created_at: new Date().toISOString() } },
                { id: 'b', attributes: { type: 'trip_started', subject: 'Trip started', body: 'Trip 3', data: {}, is_read: false, read_at: null, created_at: new Date().toISOString() } },
            ],
            pagination: { current_page: 1, last_page: 1, per_page: 10, total: 2 },
        },
    }),
    markAsRead: vi.fn(),
    markAllAsRead: vi.fn(),
}))
vi.mock('@/lib/notificationLocation', () => ({ useNotificationAddress: () => null, withLocation: (b: string) => b }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }))
import { NotificationBell } from '@/components/shared/NotificationBell'

describe('NotificationBell', () => {
    it('marks announcements distinctly from ordinary notifications', async () => {
        render(<QueryClientProvider client={new QueryClient()}><NotificationBell /></QueryClientProvider>)
        await userEvent.click(screen.getByRole('button'))
        expect(await screen.findByText('New announcement')).toBeTruthy()
        const flagged = document.querySelectorAll('[data-announcement="true"]')
        expect(flagged).toHaveLength(1)
        expect(flagged[0].textContent).toContain('Announcement')
        expect(screen.getByText('Trip started').closest('[data-announcement]')).toBeNull()
    })
})
