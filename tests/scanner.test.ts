import { describe, expect, it } from 'vitest'
import { scanDocument } from '../src/engine/scan'
import { buildReport } from '../src/engine/report'
import { SAMPLES } from '../src/samples'
import { GYM_SAMPLE } from '../src/samples/gym'
import { LEASE_SAMPLE } from '../src/samples/lease'
import { RECEIPT_SAMPLE } from '../src/samples/receipt'
import { SAAS_SAMPLE } from '../src/samples/saas'
import { SUBSCRIPTION_SAMPLE } from '../src/samples/subscription'
import { normalizeOcrText } from '../src/ocr/normalize'

function categories(text: string): Set<string> {
  return new Set(scanDocument(text).flags.map((flag) => flag.category))
}

function quotes(text: string): string[] {
  return scanDocument(text).flags.map((flag) => flag.quote)
}

describe('true positives across major categories', () => {
  it('flags auto-renewal, notice windows, escalators, unilateral changes, liability, and arbitration', () => {
    const result = scanDocument(SAAS_SAMPLE)
    const found = new Set(result.flags.map((flag) => flag.category))
    expect(found.has('Auto-Renewal')).toBe(true)
    expect(found.has('Notice Window')).toBe(true)
    expect(found.has('Price Escalator')).toBe(true)
    expect(found.has('Unilateral Changes')).toBe(true)
    expect(found.has('Liability & Arbitration')).toBe(true)
    expect(result.flags.some((flag) => /sixty \(60\) days/i.test(flag.quote))).toBe(true)
    expect(result.flags.some((flag) => /binding arbitration/i.test(flag.quote))).toBe(true)
    expect(result.summary.high).toBeGreaterThan(0)
    expect(result.summary.risk === 'High' || result.summary.risk === 'Elevated').toBe(true)
  })

  it('flags lease deposit traps, late fees, early termination, and landlord access', () => {
    const found = categories(LEASE_SAMPLE)
    expect(found.has('Deposit Trap')).toBe(true)
    expect(found.has('Non-Refundable')).toBe(true)
    expect(found.has('Late Fees & Penalties')).toBe(true)
    expect(found.has('Early Termination')).toBe(true)
    expect(found.has('Auto-Renewal')).toBe(true)
    expect(found.has('Landlord Access')).toBe(true)
    expect(found.has('Unilateral Changes')).toBe(true)
  })

  it('flags subscription cancellation friction, non-refundable billing, price increases, data sharing, and class waiver', () => {
    const result = scanDocument(SUBSCRIPTION_SAMPLE)
    const found = new Set(result.flags.map((flag) => flag.category))
    expect(found.has('Cancellation Trap')).toBe(true)
    expect(found.has('Non-Refundable')).toBe(true)
    expect(found.has('Price Escalator')).toBe(true)
    expect(found.has('Data & Privacy')).toBe(true)
    expect(found.has('Liability & Arbitration')).toBe(true)
    expect(result.flags.some((flag) => /class action/i.test(flag.quote))).toBe(true)
  })

  it('flags gym admin fees, cancellation hoops, auto-renewal, one-sided termination, and indemnity', () => {
    const found = categories(GYM_SAMPLE)
    expect(found.has('Hidden Fees')).toBe(true)
    expect(found.has('Cancellation Trap')).toBe(true)
    expect(found.has('Auto-Renewal')).toBe(true)
    expect(found.has('One-Sided Termination')).toBe(true)
    expect(found.has('Indemnity')).toBe(true)
  })

  it('detects standalone category language outside the sample set', () => {
    expect(categories('A monthly administrative fee of $12.50 will be charged.')).toContain('Hidden Fees')
    expect(categories('This Agreement will automatically renew for successive one-year terms.')).toContain(
      'Auto-Renewal',
    )
    expect(categories('Fees will increase by 7% on each anniversary.')).toContain('Price Escalator')
    expect(categories('Cancellation requests must be submitted by certified mail.')).toContain(
      'Cancellation Trap',
    )
    expect(categories('Provider reserves the right to modify these terms at any time.')).toContain(
      'Unilateral Changes',
    )
    expect(categories('Any dispute shall be resolved by binding arbitration.')).toContain(
      'Liability & Arbitration',
    )
    expect(categories('We may share your personal information with advertising partners.')).toContain(
      'Data & Privacy',
    )
  })
})

describe('exact verbatim quote matching', () => {
  it('quotes text that appears unchanged in the source document', () => {
    for (const sample of SAMPLES) {
      const result = scanDocument(sample.text)
      expect(result.flags.length).toBeGreaterThan(0)
      for (const flag of result.flags) {
        expect(sample.text.includes(flag.quote)).toBe(true)
        expect(sample.text.slice(flag.start, flag.end)).toBe(flag.quote)
      }
    }
  })

  it('keeps section citations next to the quoted clause', () => {
    const result = scanDocument(SAAS_SAMPLE)
    const renewal = result.flags.find((flag) => flag.category === 'Auto-Renewal')
    expect(renewal).toBeDefined()
    expect(renewal?.citation).toMatch(/Section 4/)
    expect(renewal?.quote).toContain('automatically renew')
  })

  it('includes verbatim quotes in the exported report', () => {
    const result = scanDocument(LEASE_SAMPLE)
    const report = buildReport(result, 'md')
    const first = result.flags[0]
    expect(first).toBeDefined()
    expect(report).toContain(first!.quote)
    expect(report).toContain('not legal advice')
  })
})

describe('negation false-positive checks', () => {
  it('does not flag a denied cancellation fee', () => {
    const result = scanDocument('There is no cancellation fee if you end the plan.')
    expect(result.flags.some((flag) => flag.category === 'Early Termination')).toBe(false)
    expect(result.flags.some((flag) => /cancellation fee/i.test(flag.quote))).toBe(false)
  })

  it('does not flag a promise that the agreement will not auto-renew', () => {
    const result = scanDocument('This Agreement will not auto-renew at the end of the term.')
    expect(result.flags.some((flag) => flag.category === 'Auto-Renewal')).toBe(false)
  })

  it('does not flag a statement that there are no hidden fees', () => {
    const result = scanDocument('There are no hidden fees beyond the price shown at checkout.')
    expect(result.flags.some((flag) => flag.category === 'Hidden Fees')).toBe(false)
  })

  it('does not flag a promise that fees will not increase', () => {
    const result = scanDocument('Fees will not increase during the initial term.')
    expect(result.flags.some((flag) => flag.category === 'Price Escalator')).toBe(false)
  })

  it('does not flag a denial of automatic renewal written as does not', () => {
    const result = scanDocument('This subscription does not automatically renew.')
    expect(result.flags.some((flag) => flag.category === 'Auto-Renewal')).toBe(false)
  })

  it('does not flag a denial of third-party data sharing', () => {
    const result = scanDocument(
      'We do not share your personal information with advertising partners.',
    )
    expect(result.flags.some((flag) => flag.category === 'Data & Privacy')).toBe(false)
  })

  it('still flags a late fee that follows an unrelated negation', () => {
    const result = scanDocument('If you do not pay rent when due, a late fee of $75 applies.')
    expect(result.flags.some((flag) => flag.category === 'Late Fees & Penalties')).toBe(true)
    expect(quotes('If you do not pay rent when due, a late fee of $75 applies.')[0]).toContain(
      'late fee of $75',
    )
  })

  it('quotes only the late-fee sentence in an unstructured paste', () => {
    const text =
      'There is no cancellation fee. This Agreement will not auto-renew. There are no hidden fees. If you do not pay rent when due, a late fee of $75 applies.'
    const result = scanDocument(text)
    expect(result.flags).toHaveLength(1)
    expect(result.flags[0]?.quote).toBe('If you do not pay rent when due, a late fee of $75 applies.')
    expect(result.summary.keyTerms.some((term) => term.label === 'Renewal')).toBe(false)
  })

  it('still flags non-refundable charges, where the negation is the risk', () => {
    const result = scanDocument('All prepaid fees are non-refundable.')
    expect(result.flags.some((flag) => flag.category === 'Non-Refundable')).toBe(true)
  })

  it('does not flag a denied late fee', () => {
    const result = scanDocument('No late fee applies to this account.')
    expect(result.flags.some((flag) => flag.category === 'Late Fees & Penalties')).toBe(false)
  })

  it('does not treat a section heading as a liability flag by itself', () => {
    const result = scanDocument('Section 6. Limitation of Liability\n6.1 Cap. Fees are due on the first of the month.')
    expect(result.flags.some((flag) => flag.quote === 'Section 6. Limitation of Liability')).toBe(false)
  })
})

describe('receipt fine print', () => {
  it('flags restocking fees, final sale, store credit, short return windows, conditions, and warranty exclusions', () => {
    const result = scanDocument(RECEIPT_SAMPLE)
    const found = new Set(result.flags.map((flag) => flag.category))
    expect(found.has('Return Policy')).toBe(true)
    expect(found.has('Warranty Exclusion')).toBe(true)
    expect(result.flags.some((flag) => flag.ruleId === 'restocking_fee')).toBe(true)
    expect(result.flags.some((flag) => flag.ruleId === 'final_sale')).toBe(true)
    expect(result.flags.some((flag) => flag.ruleId === 'store_credit_only')).toBe(true)
    expect(result.flags.some((flag) => flag.ruleId === 'short_return_window')).toBe(true)
    expect(result.flags.some((flag) => flag.ruleId === 'return_conditions')).toBe(true)
    expect(result.summary.keyTerms.some((term) => term.label === 'Return window')).toBe(true)
    expect(result.summary.keyTerms.some((term) => term.label === 'Restocking fee' && term.value === '15%')).toBe(true)
    expect(result.summary.keyTerms.some((term) => term.label === 'Total' && term.value.includes('86.40'))).toBe(true)
    expect(result.summary.keyTerms.some((term) => term.label === 'Amount' && /86\.40|82\.00/.test(term.value))).toBe(false)
    for (const flag of result.flags) {
      expect(RECEIPT_SAMPLE.includes(flag.quote)).toBe(true)
    }
  })

  it('still flags receipt clauses in slightly noisy OCR text', () => {
    const noisy = [
      'Returns accepted wlthin 7 days of purchase.',
      'Items must be in original packaglng with the rece1pt.',
      'A 15% restocklng fee applies to opened electronics.',
      'Clearance items are flnal sale and non-returnab1e.',
      'Refunds are issued as store credlt only.',
      'The limited warrantv does not cover accidental damage.',
    ].join('\n')
    const result = scanDocument(noisy)
    expect(result.flags.some((flag) => flag.ruleId === 'restocking_fee')).toBe(true)
    expect(result.flags.some((flag) => flag.ruleId === 'final_sale')).toBe(true)
    expect(result.flags.some((flag) => flag.ruleId === 'store_credit_only')).toBe(true)
    expect(result.flags.some((flag) => flag.ruleId === 'short_return_window')).toBe(true)
    expect(result.flags.some((flag) => flag.ruleId === 'warranty_exclusion')).toBe(true)
    expect(result.flags.some((flag) => flag.ruleId === 'return_conditions')).toBe(true)
    expect(result.summary.keyTerms.some((term) => term.label === 'Return window')).toBe(true)
    expect(result.summary.keyTerms.some((term) => term.label === 'Restocking fee' && term.value === '15%')).toBe(true)
    expect(normalizeOcrText('restocklng flnal rece1pt')).toContain('restocking')
    expect(normalizeOcrText('non- returnable')).toBe('non-returnable')
    for (const flag of result.flags) {
      expect(noisy.includes(flag.quote)).toBe(true)
    }
  })

  it('does not flag a denied restocking fee or a denied final sale', () => {
    const result = scanDocument(
      'There is no restocking fee on returns. This jacket is not a final sale item.',
    )
    expect(result.flags.some((flag) => flag.ruleId === 'restocking_fee')).toBe(false)
    expect(result.flags.some((flag) => flag.ruleId === 'final_sale')).toBe(false)
  })

  it('does not treat a 30-day return window as a short window', () => {
    const result = scanDocument('Returns are accepted within 30 days of purchase with a receipt.')
    expect(result.flags.some((flag) => flag.ruleId === 'short_return_window')).toBe(false)
  })

  it('flags a hyphen-wrapped non-returnable OCR line and still quotes the source', () => {
    const text = 'Opened electronics are non- returnable after purchase.'
    const result = scanDocument(text)
    expect(result.flags.some((flag) => flag.ruleId === 'final_sale')).toBe(true)
    expect(result.flags[0]?.quote).toBe(text)
  })
})

describe('plain-English receipt basics', () => {
  const frenchReceipt = [
    'MARCHE DU QUAI',
    'RECU',
    'DATE 2026/07/05',
    'SOUS-TOTAL 35,68',
    'TPS 1,78',
    'TVQ 3,55',
    'TOTAL 41,01',
    'Echange ou remboursement dans les 90 jours, dans l emballage original, sauf exceptions.',
    'Details : www.exemple-magasin.ca/retours',
  ].join('\n')

  it('always shows a plain-English summary with merchant, date, totals, and return rules', () => {
    const result = scanDocument(frenchReceipt)
    expect(result.basics.documentType).toBe('Store receipt')
    expect(result.basics.merchant).toBe('MARCHE DU QUAI')
    expect(result.basics.date).toBe('July 5, 2026')
    expect(result.basics.facts.some((fact) => fact.label === 'Total' && fact.value === '$41.01')).toBe(true)
    expect(result.basics.facts.some((fact) => fact.label === 'Tax' && fact.value === '$5.33')).toBe(true)
    expect(result.basics.returnPolicy?.summary).toMatch(/90 days/)
    expect(result.basics.returnPolicy?.quote).toContain('90 jours')
    expect(result.basics.plainEnglish[0]).toMatch(/store receipt|retail receipt/i)
    expect(result.basics.plainEnglish.join(' ')).toContain('$41.01')
    expect(result.basics.plainEnglish.join(' ')).toContain('$5.33')
    expect(result.flags.some((flag) => flag.ruleId === 'return_policy_info')).toBe(true)
    expect(result.flags.some((flag) => flag.ruleId === 'short_return_window')).toBe(false)
    for (const flag of result.flags) {
      expect(frenchReceipt.includes(flag.quote)).toBe(true)
    }
  })

  it('reads French membership renewal notes and does not flag a denied renewal fee', () => {
    const text = [
      'CLUB DU NORD',
      'Les frais de renouvellement sont ajoutes au premier achat apres expiration.',
      'Pour le renouvellement automatique, visitez le comptoir.',
      'En renouvelant, vous acceptez les conditions et la politique de confidentialite.',
      'www.exemple-club.ca',
    ].join('\n')
    const result = scanDocument(text)
    expect(result.flags.some((flag) => flag.ruleId === 'membership_renewal')).toBe(true)
    expect(result.flags.some((flag) => flag.ruleId === 'terms_acceptance')).toBe(true)
    expect(result.basics.renewalTerms?.summary).toMatch(/renew/i)
    expect(result.basics.links.some((link) => link.includes('exemple-club.ca'))).toBe(true)

    const denied = scanDocument('Il n y a pas de frais de renouvellement pour cette adhesion.')
    expect(denied.flags.some((flag) => flag.ruleId === 'membership_renewal')).toBe(false)
  })

  it('flags English rewards conditions as good-to-know notes', () => {
    const text = [
      'REWARDS PROGRAM',
      'Points are rounded down to the nearest whole litre.',
      'Rate subject to change and varies by location.',
      'Must go inside to collect rewards.',
      'Conditions apply. Program terms at rewards.example.com/terms',
    ].join('\n')
    const result = scanDocument(text)
    expect(result.basics.documentType).toBe('Rewards program rules')
    expect(result.flags.some((flag) => flag.ruleId === 'rewards_terms' && flag.severity === 'low')).toBe(true)
    expect(result.flags.some((flag) => flag.ruleId === 'policy_link')).toBe(true)
    expect(result.basics.plainEnglish.join(' ')).toMatch(/rounded down|whole litres/i)
  })

  it('writes a plain-English summary for the sample store receipt', () => {
    const result = scanDocument(RECEIPT_SAMPLE)
    const summary = result.basics.plainEnglish.join(' ')
    expect(summary).toContain('$86.40')
    expect(summary).toMatch(/7 days/)
    expect(result.basics.returnPolicy?.quote).toMatch(/7 days/)
  })

  it('does not treat a masked card line as the store name', () => {
    const text = [
      'CUSTOMER COPY',
      'KXXXXXXXXXXXX1234 66',
      'DATE/HEURE: 2026/10/06 18:58:38',
      'MONTANT: 20,00 $',
      'TOTAL TAXES 1,50',
    ].join('\n')
    const result = scanDocument(text)
    expect(result.basics.merchant).toBeNull()
    expect(result.basics.plainEnglish.join(' ')).not.toMatch(/XXXX/)
    expect(result.title).not.toMatch(/XXXX/)
  })

  it('does not call a careers page the full store rules', () => {
    const text = [
      'MARCHE DU QUAI',
      'TOTAL 12,00',
      'Echange dans les 90 jours.',
      'Apply online at www.exemple-magasin.ca/careers',
    ].join('\n')
    const result = scanDocument(text)
    expect(result.basics.links.some((link) => /career/i.test(link))).toBe(false)
    expect(result.basics.otherLinks.some((link) => /career/i.test(link))).toBe(true)
    expect(result.basics.plainEnglish.join(' ')).not.toMatch(/full rules at .*career/i)
    expect(result.flags.some((flag) => flag.ruleId === 'policy_link')).toBe(false)
  })

  it('does not repeat the packaging note when the return rule already says it', () => {
    const result = scanDocument(frenchReceipt)
    const packagingNotes = result.basics.conditions.filter((note) => /packaging/i.test(note.summary))
    expect(result.basics.returnPolicy?.summary).toMatch(/original packaging/)
    expect(packagingNotes).toHaveLength(0)
    expect(result.basics.plainEnglish.filter((sentence) => /packaging/i.test(sentence))).toHaveLength(1)
  })

  it('does not treat a transaction status line as the store name', () => {
    const text = ['CUSTOMER COPY', 'OPERATION NON TERMINEE', 'MONTANT: 20,00 $', 'TOTAL TAXES 1,50'].join('\n')
    const result = scanDocument(text)
    expect(result.basics.merchant).toBeNull()
    expect(result.basics.plainEnglish[0]).toBe('This is a store receipt.')
  })

  it('mentions tax from GST and QST when a combined tax line is missing', () => {
    const text = ['MARCHE DU QUAI', 'TPS 1,78', 'TVQ 3,55', 'TOTAL 41,01'].join('\n')
    const result = scanDocument(text)
    expect(result.basics.plainEnglish.join(' ')).toContain('including $5.33 in tax')
  })

  it('uses plural wording for rewards rules and tidies a missing dot in a website', () => {
    const text = [
      'REWARDS PROGRAM',
      'Points are rounded down to the nearest whole litre.',
      'Conditions apply. Learn more at petro-pointsca/terms',
    ].join('\n')
    const result = scanDocument(text)
    expect(result.basics.plainEnglish[0]).toMatch(/^These are rewards program rules/)
    expect(result.basics.links).toContain('petro-points.ca/terms')
  })

  it('describes sample contracts as contracts, not store receipts', () => {
    expect(scanDocument(SAAS_SAMPLE).basics.documentType).toBe('Subscription agreement')
    expect(scanDocument(SAAS_SAMPLE).basics.plainEnglish[0]).toMatch(/^This is a subscription agreement from NORTHLINE ANALYTICS, INC\./)
    expect(scanDocument(SAAS_SAMPLE).basics.renewalTerms).toBeNull()
    expect(scanDocument(LEASE_SAMPLE).basics.documentType).toBe('Lease')
    expect(scanDocument(SUBSCRIPTION_SAMPLE).basics.documentType).toBe('Terms of service')
    expect(scanDocument(GYM_SAMPLE).basics.documentType).toBe('Membership agreement')
    expect(scanDocument(SAAS_SAMPLE).basics.plainEnglish.join(' ')).toMatch(/keeps going for another term/i)
  })
})
