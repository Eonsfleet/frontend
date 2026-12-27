import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import VerifyOtpPage from '@/app/(auth)/verify-otp/page'
import { requestPasswordReset } from '@/lib/api/auth'

// The code boxes measure themselves, which the test browser cannot do.
globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} }
document.elementFromPoint = () => null

const push = vi.fn()
let query = ''

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push }),
    useSearchParams: () => new URLSearchParams(query),
}))
vi.mock('@/lib/api/auth', () => ({
    verifyOtp: vi.fn(),
    requestPasswordReset: vi.fn().mockResolvedValue({}),
}))

const renderPage = () =>
    render(
        <QueryClientProvider client={new QueryClient()}>
            <VerifyOtpPage />
        </QueryClientProvider>,
    )

describe('the code page for a new account', () => {
    beforeEach(() => {
        query = 'flow=register'
        window.location.hash = '#email=ada%40example.com'
    })

    it('reads the email after the # and sends a new sign-up code', async () => {
        renderPage()

        expect(await screen.findByText('ada@example.com')).toBeTruthy()
        fireEvent.click(screen.getByRole('button', { name: 'Resend' }))

        await waitFor(() =>
            expect(vi.mocked(requestPasswordReset).mock.calls[0][0]).toEqual({ email: 'ada@example.com', type: 'register' }),
        )
    })

    it('keeps the password reset page as it was', () => {
        query = 'email=ada%40example.com'
        window.location.hash = ''
        renderPage()

        expect(screen.getByRole('heading', { name: 'Verify Code' })).toBeTruthy()
        expect(screen.getByRole('link', { name: 'Resend' })).toBeTruthy()
    })
})
