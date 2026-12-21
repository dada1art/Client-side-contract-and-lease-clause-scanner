import type { Category, Severity } from './types'

export interface Rule {
  id: string
  category: Category
  severity: Severity
  title: string
  explanation: string
  watchOut: string
  patterns: RegExp[]
  negatable: boolean
  reject?: RegExp
  refine?: (clause: string, severity: Severity) => Severity
}

export const RULES: Rule[] = [
  {
    id: 'auto_renewal',
    category: 'Auto-Renewal',
    severity: 'high',
    title: 'This renews by itself unless you stop it',
    explanation:
      'The agreement keeps going for another term unless someone cancels in time. If you miss that date, you may be charged again.',
    watchOut:
      'Write down the last day you can cancel, how you must send the notice, and keep proof that you sent it.',
    patterns: [
      /\bauto-?renew(?:s|ed|al|ing)?\b/i,
      /\bautomatic(?:ally)?\s+renew(?:s|ed|al|ing)?\b/i,
      /\brenew(?:s|ed|al|ing)?\s+automatic(?:ally)?\b/i,
      /\btacit(?:ly)?\s+renew/i,
      /\bcontinue(?:s)?\s+(?:automatically|until\s+(?:you\s+)?cancel)/i,
      /\bsuccessive\s+(?:renewal\s+)?(?:terms?|periods?)\b/i,
      /\bmonth-to-month\s+(?:thereafter|after)\b/i,
    ],
    negatable: true,
  },
  {
    id: 'notice_window',
    category: 'Notice Window',
    severity: 'medium',
    title: 'You must give notice ahead of time',
    explanation:
      'You may need to tell the other side in advance if you want to stop a renewal, a rent change, or the agreement itself.',
    watchOut:
      'Count every calendar day unless the paper says otherwise, and send the notice earlier than the last day.',
    patterns: [
      /\b(?:at least\s+)?(?:\d+|thirty|sixty|ninety|forty-five|forty five)\s*(?:\([^)]+\)\s*)?days?'?\s+(?:prior\s+|advance\s+|written\s+)?notice\b/i,
      /\bnotice\s+(?:of\s+)?(?:at least\s+)?(?:\d+|thirty|sixty|ninety)\s*(?:\([^)]+\)\s*)?days?\b/i,
      /\b(?:\d+|thirty|sixty|ninety)\s*(?:\([^)]+\)\s*)?days?'?\s+(?:prior\s+)?(?:written\s+)?notice\s+of\s+non-?renewal\b/i,
    ],
    negatable: true,
    refine: (clause, severity) => {
      const days = clause.match(/\b(\d+)\s*(?:\([^)]+\)\s*)?days?/i)
      const word = clause.match(/\b(thirty|sixty|ninety)\b/i)
      const value = days ? Number(days[1]) : word?.[1].toLowerCase() === 'sixty' ? 60 : word?.[1].toLowerCase() === 'ninety' ? 90 : word ? 30 : 0
      return value >= 45 ? 'high' : severity
    },
  },
  {
    id: 'price_escalator',
    category: 'Price Escalator',
    severity: 'high',
    title: 'The price can go up later',
    explanation:
      'The other side can raise the fee or rent without making a new agreement with you. Small yearly increases add up over time.',
    watchOut:
      'Work out what you would pay after the increase, see if there is a limit, and check whether you can leave before the new price starts.',
    patterns: [
      /\b(?:annual(?:ly)?|yearly)\s+(?:price\s+|fee\s+|rate\s+)?(?:increase|escalat)/i,
      /\bprice\s+escalat/i,
      /\b(?:fees?|prices?|rates?|rent|dues)\s+(?:will|shall|may|can)\s+(?:be\s+)?(?:increase|adjust|raise|change)/i,
      /\bincrease(?:s|d)?\s+(?:the\s+)?(?:then-current\s+)?(?:subscription\s+)?(?:fees?|prices?|rates?|rent)\b/i,
      /\bincrease(?:s|d)?\s+by\s+(?:\w+\s+)?(?:percent|\d+(?:\.\d+)?\s*%)/i,
      /\b\d+(?:\.\d+)?\s*%\s*(?:increase|per year|annually|each year)/i,
      /\b(?:CPI|consumer price index)\b/i,
      /\bprices?\s+(?:may|will|can)\s+(?:increase|change|rise)/i,
      /\bwe may (?:increase|change|adjust) (?:the )?(?:price|fees?|rates?)/i,
    ],
    negatable: true,
  },
  {
    id: 'unilateral_changes',
    category: 'Unilateral Changes',
    severity: 'high',
    title: 'They can change the rules without a new signature',
    explanation:
      'One side can change the deal after you have already agreed. If you keep using the service, that may count as accepting the new rules.',
    watchOut:
      'See whether you can leave if you do not accept the change, and keep a copy of the rules you agreed to.',
    patterns: [
      /\breserves?\s+the\s+right\s+to\s+(?:change|modify|amend|update|revise)\b/i,
      /\b(?:may|can)\s+(?:change|modify|amend|update|revise)\s+(?:these\s+|the\s+|this\s+)?(?:terms|agreement|fees|prices|rules|conditions)\b/i,
      /\bsole\s+discretion\s+to\s+(?:change|modify|amend|update)\b/i,
      /\b(?:update|modify|change)\s+(?:these\s+|the\s+)?terms\s+at\s+any\s+time\b/i,
      /\bcontinued\s+use\s+(?:after|constitutes)\b/i,
      /\b(?:landlord|lessor|owner)\s+may\s+(?:change|amend|modify)\s+(?:the\s+)?(?:rules|house rules|regulations)\b/i,
    ],
    negatable: true,
  },
  {
    id: 'hidden_fees',
    category: 'Hidden Fees',
    severity: 'medium',
    title: 'There is an extra fee on top of the main price',
    explanation:
      'Admin, maintenance, processing, or similar charges can make the real cost higher than the price you first saw.',
    watchOut:
      'Add up every extra fee for the whole term, and ask whether any of them can be removed or refunded.',
    patterns: [
      /\b(?:administrative|admin|maintenance|processing|convenience|facility|amenity|technology|account|initiation|enrollment|setup|onboarding)\s+fees?\b/i,
      /\bhidden\s+fees?\b/i,
      /\b(?:plus|additional|extra)\s+(?:a\s+)?(?:service|account|monthly)\s+fees?\b/i,
      /\bmonthly\s+(?:maintenance|administrative|admin|account)\s+(?:fee|charge)\b/i,
    ],
    negatable: true,
    refine: (clause, severity) =>
      /non-?refundable|per month|monthly|each month|annually/i.test(clause) ? 'high' : severity,
  },
  {
    id: 'non_refundable',
    category: 'Non-Refundable',
    severity: 'high',
    title: 'You may not get this money back',
    explanation:
      'A charge marked non-refundable usually stays with the other side, even if you cancel or never use the service.',
    watchOut:
      'Treat that amount as already spent, and check whether any part of it is a deposit that should come back to you.',
    patterns: [
      /\bnon-?refundable\b/i,
      /\bnot\s+refundable\b/i,
      /\bno\s+refunds?\b/i,
      /\bwill\s+not\s+be\s+refunded\b/i,
      /\bfees?\s+are\s+final\b/i,
      /\ball\s+sales\s+are\s+final\b/i,
    ],
    negatable: false,
  },
  {
    id: 'deposit_trap',
    category: 'Deposit Trap',
    severity: 'medium',
    title: 'The deposit rules can keep some of your money',
    explanation:
      'A deposit helps only if the return rules are clear. Deductions or a deposit that cannot be refunded can turn it into another fee.',
    watchOut:
      'Take photos when you move in or hand something over, get the deduction rules in writing, and note the day the refund is due.',
    patterns: [
      /\bsecurity\s+deposit\b/i,
      /\bdeposit\s+(?:is|will be|shall be)\s+(?:non-?refundable|retained|forfeited|applied)\b/i,
      /\bforfeit(?:s|ed|ure)?\s+(?:the\s+)?deposit\b/i,
      /\blast\s+month'?s?\s+(?:rent|deposit)\b/i,
    ],
    negatable: true,
    refine: (clause, severity) =>
      /non-?refundable|forfeit|retain(?:ed)?|not refundable/i.test(clause) ? 'high' : severity,
  },
  {
    id: 'late_fees',
    category: 'Late Fees & Penalties',
    severity: 'medium',
    title: 'Paying late costs extra',
    explanation:
      'A late fee or extra interest can become larger than the missed payment, especially if it is charged every day.',
    watchOut:
      'Check how many days you have before the fee starts, whether it is a flat amount or a percent, and whether interest keeps growing.',
    patterns: [
      /\blate\s+(?:fee|charge|payment fee|penalty)\b/i,
      /\b(?:fee|charge)\s+of\s+\$?\d[\d,]*(?:\.\d+)?\s+(?:if|when|for)\s+(?:payment|rent).{0,24}late\b/i,
      /\binsufficient\s+funds\b/i,
      /\breturned\s+payment\b/i,
      /\bNSF\b/,
      /\bdefault\s+interest\b/i,
      /\binterest\s+of\s+\d+(?:\.\d+)?\s*%/i,
    ],
    negatable: true,
    refine: (clause, severity) => {
      const amount = clause.match(/\$\s*(\d[\d,]*(?:\.\d+)?)/)
      const pct = clause.match(/(\d+(?:\.\d+)?)\s*%/)
      if (amount && Number(amount[1].replace(/,/g, '')) >= 50) return 'high'
      if (pct && Number(pct[1]) >= 5) return 'high'
      return severity
    },
  },
  {
    id: 'early_termination',
    category: 'Early Termination',
    severity: 'high',
    title: 'Leaving early can be expensive',
    explanation:
      'If you end the agreement before the term is over, you may still owe a fee or the payments that remain.',
    watchOut:
      'Find out the cost of leaving before you sign, and check whether that cost gets smaller over time.',
    patterns: [
      /\bearly\s+termination\s+(?:fee|penalty|charge|payment)\b/i,
      /\bterminat(?:e|ion)\s+(?:this\s+)?(?:agreement|lease|membership|contract)?\s*early\b/i,
      /\bliquidated\s+damages\b/i,
      /\bremaining\s+(?:rent|balance|fees|payments)\s+(?:become|shall be|are|will be)\s+(?:immediately\s+)?due\b/i,
      /\btwo\s+months?'?\s+rent\s+as\s+(?:a\s+)?penalty\b/i,
      /\bcancellation\s+fee\b/i,
    ],
    negatable: true,
  },
  {
    id: 'cancellation_trap',
    category: 'Cancellation Trap',
    severity: 'high',
    title: 'Canceling takes extra steps',
    explanation:
      'You may have to cancel by mail, in person, or by phone only. If you miss a step, billing can continue.',
    watchOut:
      'Follow the stated method exactly, send the notice early, and keep a dated copy of every cancellation request.',
    patterns: [
      /\bcancel(?:lation)?\s+(?:requests?\s+)?(?:must|shall|may only|can only)\b/i,
      /\b(?:only|must)\s+(?:be\s+)?(?:cancel(?:led)?|terminated)\s+(?:by|via|through|in)\b/i,
      /\bcertified\s+mail\b/i,
      /\bregistered\s+(?:mail|letter)\b/i,
      /\bin\s+person\s+only\b/i,
      /\bby\s+phone\s+only\b/i,
      /\bcannot\s+cancel\s+online\b/i,
      /\bcancellation\s+(?:is\s+)?(?:not\s+accepted|only\s+accepted)\b/i,
      /\bmust\s+(?:visit|appear|call)\b.{0,40}\bcancel/i,
    ],
    negatable: false,
  },
  {
    id: 'arbitration',
    category: 'Liability & Arbitration',
    severity: 'high',
    title: 'A dispute may not go to regular court',
    explanation:
      'The paper may send disagreements to a private decision-maker, and it may stop you from joining a group claim with other customers.',
    watchOut:
      'See who chooses that process, who pays the fees, whether you can opt out, and whether small claims court is still allowed.',
    patterns: [
      /\bbinding\s+arbitration\b/i,
      /\barbitrat(?:e|ion|or)\b/i,
      /\bwaive(?:s|r)?\s+(?:any\s+)?(?:right\s+to\s+)?(?:a\s+)?jury(?:\s+trial)?\b/i,
      /\bjury\s+(?:trial\s+)?waiver\b/i,
      /\bclass[- ]action\b/i,
      /\bclass\s+or\s+representative\s+(?:proceeding|action)\b/i,
    ],
    negatable: true,
  },
  {
    id: 'liability_cap',
    category: 'Liability & Arbitration',
    severity: 'medium',
    title: 'They may limit what they have to pay you',
    explanation:
      'The other side may cap its responsibility, or say the service is provided as-is. You could be left with the loss even if they caused the problem.',
    watchOut:
      'Compare that limit with what a real problem could cost you, and see whether the limit protects only one side.',
    patterns: [
      /\blimitation\s+of\s+liability\b/i,
      /\baggregate\s+liability\b/i,
      /\bliability\s+(?:shall|will)\s+not\s+exceed\b/i,
      /\bshall\s+not\s+exceed\s+the\s+fees\b/i,
      /\bin\s+no\s+event\s+shall\b.{0,40}\bliab/i,
      /\b(?:shall|will)\s+not\s+be\s+liable\b/i,
      /\bas[- ]is\b/i,
      /\bdisclaim(?:s|er)?\s+(?:all\s+)?warrant/i,
    ],
    negatable: false,
  },
  {
    id: 'indemnity',
    category: 'Indemnity',
    severity: 'medium',
    title: 'You may have to pay for their losses',
    explanation:
      'This wording can make you cover legal costs or damages, even when the claim is only loosely tied to your use of the service or home.',
    watchOut:
      'See whether both sides share this duty, whether they must tell you about a claim, and whether you must pay for problems they caused.',
    patterns: [/\bindemnif(?:y|ies|ication)\b/i, /\bhold\s+(?:harmless|the\s+\w+\s+harmless)\b/i],
    negatable: true,
  },
  {
    id: 'data_sharing',
    category: 'Data & Privacy',
    severity: 'medium',
    title: 'Your personal information may be shared',
    explanation:
      'The company may share or sell your information with partners, advertisers, or other companies you did not choose.',
    watchOut:
      'Check whether sharing is needed for the service, whether you can say no, and whether your information is sold or used for ads.',
    patterns: [
      /\bshare\s+(?:your\s+|personal\s+)?(?:data|information)\b/i,
      /\bsell\s+(?:your\s+)?(?:personal\s+)?(?:data|information)\b/i,
      /\b(?:personal\s+)?(?:data|information)\s+(?:may|will|can)\s+be\s+(?:shared|sold|disclosed)\b/i,
      /\bthird[- ]part(?:y|ies)\b.{0,40}\b(?:market|advertis|partner|affiliat)/i,
      /\badvertising\s+partners?\b/i,
      /\bdisclose\s+(?:your\s+)?personal\s+(?:data|information)\b/i,
    ],
    negatable: true,
    refine: (clause, severity) => (/\bsell\b/i.test(clause) ? 'high' : severity),
  },
  {
    id: 'landlord_access',
    category: 'Landlord Access',
    severity: 'medium',
    title: 'The landlord can come into the home',
    explanation:
      'The landlord may enter the apartment. Entry with little or no notice can affect your privacy.',
    watchOut:
      'Check how much notice is required, what hours are allowed, and whether surprise entry is only for emergencies.',
    patterns: [
      /\b(?:landlord|lessor|owner|management)\s+may\s+enter\b/i,
      /\bright\s+of\s+entry\b/i,
      /\benter\s+the\s+(?:premises|apartment|unit|dwelling)\b/i,
    ],
    negatable: true,
    refine: (clause, severity) =>
      /without\s+(?:prior\s+)?notice|at\s+any\s+time/i.test(clause) ? 'high' : severity,
  },
  {
    id: 'one_sided_termination',
    category: 'One-Sided Termination',
    severity: 'high',
    title: 'They can end this whenever they choose',
    explanation:
      'If the other side can stop the agreement at any time, for any reason, or without notice, you carry the disruption.',
    watchOut:
      'Check whether prepaid fees come back if they end it, and whether you have the same right to leave.',
    patterns: [
      /\b(?:may|can)\s+(?:terminate|suspend|cancel)(?:\s+or\s+(?:terminate|suspend|cancel))?\s+(?:this\s+)?(?:agreement|membership|account|contract|lease)?\s*(?:at any time|immediately|without notice|for any reason|for convenience)/i,
      /\b(?:terminate|suspend)\s+(?:or\s+(?:terminate|suspend)\s+)?(?:this\s+|your\s+)?(?:membership|account|access|agreement)\s+(?:at any time|immediately|without notice)/i,
      /\bwithout\s+(?:prior\s+)?notice,?\s+(?:and|&)\s+for\s+any\s+reason\b/i,
      /\bat any time,?\s+immediately and without notice,?\s+for any reason\b/i,
    ],
    negatable: true,
    reject: /\byou\s+may\s+(?:cancel|terminate)\s+(?:at any time|online)/i,
  },
  {
    id: 'restocking_fee',
    category: 'Return Policy',
    severity: 'high',
    title: 'You may not get all your money back',
    explanation:
      'A restocking fee means the store keeps part of the price when you return the item.',
    watchOut:
      'Check how much the fee is, and whether it applies to opened items or exchanges.',
    patterns: [
      /\brestocking\s+(?:fee|charge)\b/i,
      /\b\d+(?:\.\d+)?\s*%\s*restocking\b/i,
      /\brestocking\s+of\s+\d+(?:\.\d+)?\s*%/i,
    ],
    negatable: true,
  },
  {
    id: 'final_sale',
    category: 'Return Policy',
    severity: 'high',
    title: 'This item may not come back for a refund',
    explanation:
      'If something is final sale or cannot be returned, you usually cannot bring it back, even if you have not used it.',
    watchOut:
      'Check which items are left out before you pay, especially clearance or opened goods.',
    patterns: [
      /\bfinal\s+sale\b/i,
      /\ball\s+sales\s+(?:are\s+)?final\b/i,
      /\bnon-?returnable\b/i,
      /\bcannot\s+be\s+returned\b/i,
      /\bno\s+returns?\b/i,
      /\bnot\s+eligible\s+for\s+(?:a\s+)?returns?\b/i,
    ],
    negatable: true,
  },
  {
    id: 'store_credit_only',
    category: 'Return Policy',
    severity: 'medium',
    title: 'A refund may come back only as store credit',
    explanation:
      'The store may give you credit to spend there later, instead of putting the money back on your card.',
    watchOut:
      'Check whether the credit expires and whether you can use it online.',
    patterns: [
      /\bstore\s+credit\s+only\b/i,
      /\b(?:refunds?|returns?)\b.{0,48}\bstore\s+credit\b/i,
      /\bexchange\s+or\s+store\s+credit\s+only\b/i,
      /\bno\s+cash\s+refunds?\b/i,
    ],
    negatable: true,
  },
  {
    id: 'short_return_window',
    category: 'Return Policy',
    severity: 'medium',
    title: 'You have only a short time to return this',
    explanation:
      'The return period is short, so there is not much time to check the item and bring it back.',
    watchOut:
      'Count the days from the purchase date, and start the return soon if something is wrong.',
    patterns: [
      /\b(?:returns?|exchanges?|refunds?)\b.{0,48}\b(?:within|in)\s+(?:[1-9]|1[0-4]|seven|ten|fourteen)\s+days?\b/i,
      /\b(?:[1-9]|1[0-4]|seven|ten|fourteen)\s*-?\s*day\s+(?:return|refund|exchange)s?\b/i,
      /\breturn\s+within\s+(?:[1-9]|1[0-4])\s+days?\b/i,
    ],
    negatable: true,
    refine: (clause, severity) => {
      const numeric = clause.match(/\b(\d+)\s*-?\s*days?\b/i)
      const word = clause.match(/\b(seven|ten|fourteen)\b/i)?.[1].toLowerCase()
      const days = numeric ? Number(numeric[1]) : word === 'seven' ? 7 : word === 'ten' ? 10 : word === 'fourteen' ? 14 : 14
      return days <= 7 ? 'high' : severity
    },
  },
  {
    id: 'return_conditions',
    category: 'Return Policy',
    severity: 'medium',
    title: 'Keep the receipt and packaging if you may return this',
    explanation:
      'The store may refuse a return if the receipt, tags, or original packaging are missing.',
    watchOut:
      'Keep the receipt, tags, and box until the return period ends.',
    patterns: [
      /\boriginal\s+packag(?:e|ing)\b/i,
      /\breceipt\s+(?:is\s+)?required\b/i,
      /\bmust\s+(?:present|provide|show|include)\s+(?:the\s+)?(?:original\s+)?receipt\b/i,
      /\bwith\s+(?:the\s+)?(?:original\s+)?receipt\b/i,
      /\btags?\s+(?:must\s+be\s+)?attached\b/i,
      /\bunworn\b/i,
      /\bunopened\b/i,
    ],
    negatable: true,
  },
  {
    id: 'warranty_exclusion',
    category: 'Warranty Exclusion',
    severity: 'medium',
    title: 'The warranty may not cover every problem',
    explanation:
      'Some problems, such as accidents or normal wear, may not be covered.',
    watchOut:
      'Read what is left out, and keep the receipt in case you need to make a claim.',
    patterns: [
      /\bwarranty\s+(?:does\s+not|doesn't|will\s+not)\s+cover\b/i,
      /\bno\s+warrant(?:y|ies)\b/i,
      /\bwarranty\s+exclusions?\b/i,
      /\bexcludes?\s+(?:all\s+)?warrant(?:y|ies)\b/i,
      /\blimited\s+warranty\b/i,
      /\bwarranty\s+is\s+void\b/i,
      /\bvoid(?:s|ed)?\s+(?:the\s+)?warranty\b/i,
      /\bgarantie\s+(?:ne\s+couvre|limitee|exclut)\b/i,
    ],
    negatable: true,
  },
  {
    id: 'return_policy_info',
    category: 'Return Policy',
    severity: 'low',
    title: 'This receipt explains returns and exchanges',
    explanation:
      'The store wrote down how long you have to return or exchange an item, and any conditions that apply.',
    watchOut:
      'Keep the receipt, and check whether some items are left out.',
    patterns: [
      /\b(?:echange|exchange|rembours|refund|retour|return)s?\b.{0,60}\b(?:\d+|ninety)\s*(?:jours?|days?)\b/i,
      /\bdans\s+les\s+\d+\s+jours\b/i,
      /\be?m?ballage\s+original\b/i,
      /\bsauf\s+except/i,
    ],
    negatable: true,
  },
  {
    id: 'membership_renewal',
    category: 'Membership & Rewards',
    severity: 'medium',
    title: 'A membership renewal fee or renewal rule is listed',
    explanation:
      'The receipt says a membership can renew, and a renewal fee may be charged later.',
    watchOut:
      'Check when the fee is added, and how to stop or renew the membership.',
    patterns: [
      /\bfrais\s+de\s+renouvellement\b/i,
      /\brenouvellement\s+automatique\b/i,
      /\brenouv(?:ellement)?\b/i,
      /\bmembership\s+renew/i,
      /\brenewal\s+fee\b/i,
    ],
    negatable: true,
  },
  {
    id: 'terms_acceptance',
    category: 'Membership & Rewards',
    severity: 'low',
    title: 'Renewing means you accept the store rules',
    explanation:
      'The receipt says that renewing the membership means you accept the membership rules and the privacy policy.',
    watchOut:
      'Read those rules if you want to know how your information is used.',
    patterns: [
      /\bvous\s+acceptez\b/i,
      /\bconditions\s+et\s+reglements\b/i,
      /\bpolitique\s+sur\s+la\s+protection\b/i,
      /\brenseignements\s+personnels\b/i,
      /\bprivacy\s+policy\b/i,
    ],
    negatable: true,
  },
  {
    id: 'rewards_terms',
    category: 'Membership & Rewards',
    severity: 'low',
    title: 'The rewards program has extra rules',
    explanation:
      'Points or rewards can depend on the store, whole litres, or a visit inside. The amount can also change.',
    watchOut:
      'Read the program rules before you count on the advertised reward.',
    patterns: [
      /\brate subject to change\b/i,
      /\bconditions apply\b/i,
      /\bprogram terms\b/i,
      /\brounded down\b/i,
      /\bnearest whole litre\b/i,
      /\bwhole litres?\b/i,
      /\bmust go inside\b/i,
      /\bvary by location\b/i,
    ],
    negatable: true,
  },
  {
    id: 'policy_link',
    category: 'Policy Link',
    severity: 'low',
    title: 'The full rules are on a website',
    explanation:
      'The receipt points to a website for the full return, membership, or rewards rules.',
    watchOut:
      'Open the link if you need the complete rules, not just the short note on the receipt.',
    patterns: [
      /\b(?:www\.)?[a-z0-9-]+\.(?:ca|com)(?:\/\S*)?/i,
      /\btriangle\.?com\b/i,
      /\bpetro-?points\.?ca\b/i,
    ],
    reject: /\b(?:career|careers|cargers?|sondage|survey|opinion|concours|contest)\b/i,
    negatable: false,
  },
]
