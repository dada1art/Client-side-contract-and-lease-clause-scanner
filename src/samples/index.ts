import { GYM_SAMPLE } from './gym'
import { LEASE_SAMPLE } from './lease'
import { RECEIPT_SAMPLE } from './receipt'
import { SAAS_SAMPLE } from './saas'
import { SUBSCRIPTION_SAMPLE } from './subscription'

export interface SampleDocument {
  id: string
  title: string
  blurb: string
  text: string
}

export const SAMPLES: SampleDocument[] = [
  {
    id: 'saas',
    title: 'B2B SaaS Agreement',
    blurb: 'Auto-renewal, 60-day notice, annual escalator, liability cap, and arbitration.',
    text: SAAS_SAMPLE,
  },
  {
    id: 'lease',
    title: 'Apartment Lease',
    blurb: 'Deposit traps, steep late fees, early-exit penalty, and landlord entry rights.',
    text: LEASE_SAMPLE,
  },
  {
    id: 'subscription',
    title: 'Subscription Terms of Service',
    blurb: 'Mail-only cancellation, non-refundable annual billing, data sharing, class waiver.',
    text: SUBSCRIPTION_SAMPLE,
  },
  {
    id: 'gym',
    title: 'Gym Membership Contract',
    blurb: 'Admin and maintenance fees, cancellation hoops, auto-renewal, and broad indemnity.',
    text: GYM_SAMPLE,
  },
  {
    id: 'receipt',
    title: 'Store Receipt',
    blurb: 'Short return window, restocking fee, final sale, store credit, and warranty exclusion.',
    text: RECEIPT_SAMPLE,
  },
]
