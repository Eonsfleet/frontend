import type { AnnouncementStatus, AnnouncementType } from '@/lib/api/announcements'

export const TYPE_LABELS: Record<AnnouncementType, string> = {
    promotion: 'Promotion',
    product_announcement: 'Product update',
    operational_announcement: 'Operational notice',
}

export const STATUS_LABELS: Record<AnnouncementStatus, string> = {
    draft: 'Draft',
    scheduled: 'Scheduled',
    published: 'Published',
    expired: 'Expired',
    archived: 'Archived',
}

// Same tinted-badge palette the Documents and Vendors modules use.
export const STATUS_STYLES: Record<AnnouncementStatus, string> = {
    draft: 'bg-slate-50 text-slate-600 border-slate-200',
    scheduled: 'bg-amber-50 text-amber-700 border-amber-100',
    published: 'bg-emerald-50 text-emerald-700 border-emerald-100',
    expired: 'bg-rose-50 text-rose-700 border-rose-100',
    archived: 'bg-slate-50 text-slate-500 border-slate-200',
}

export const TYPE_STYLE = 'bg-blue-50 text-blue-700 border-blue-100'
