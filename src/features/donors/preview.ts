import { permissions } from '@/lib/routes'
import type { Sample, Donor, Summary } from './model'

// Development fixtures only. Edits to these examples live in the open tab.
export function sampleDirectory(): Sample {
  const names = [
    'Mohammed Yusuf',
    'Fatima Shaikh',
    'Abdul Rahman',
    'Ayesha Patel',
    'Irfan Ansari',
    'Zainab Khan',
    'Salim Merchant',
    'Asma Desai',
    'Imran Memon',
    'Farah Qureshi',
    'Arif Mansuri',
    'Nazia Shaikh',
    'Sajid Ali',
    'Sana Kapadia',
    'Rehan Khan',
    'Noor Patel',
    'Amin Sheikh',
    'Saira Syed',
    'Javed Hussain',
    'Samira Memon',
    'Adil Mirza',
    'Maryam Khan',
    'Farhan Malik',
    'Rizwan Ansari',
  ]
  const summaries: Record<string, Summary> = {}
  const donors = names.map((name, i): Donor => {
    const id = '00000000-0000-4000-8000-' + String(720061892101 - i * 127).padStart(12, '0')
    const inactive = i % 8 === 4
    const count = inactive ? 0 : [1, 2, 1, 0, 1, 2, 1, 1, 3, 0][i % 10]
    summaries[id] = {
      lifetimeTotal: count || inactive ? 13500 + i * 250 : 0,
      gallas: Array.from({ length: count }, (_, j) => ({
        id: id + '-' + j,
        displayCode: 67 + i * 3 + 'ABC'[j],
        area: ['Kalipul', 'Chowk Bazaar', 'Rander', 'Adajan'][(i + j) % 4],
        collectorName: ['Collector A', 'Collector B', 'Collector C'][i % 3],
      })),
    }
    return {
      id,
      number: count ? 67 + i * 3 : null,
      name,
      mobile: String(9800000137 + i * 3382917),
      altMobile: i % 3 === 1 ? String(8800000234 + i * 2351) : null,
      preferredLanguage: (['gu', 'hi', 'ur', 'en', 'hi', 'gu'] as const)[i % 6],
      status: inactive ? 'INACTIVE' : 'ACTIVE',
      createdAt: new Date(Date.UTC(2026, 11, 23 - i * 3)).toISOString(),
      activeGallas: count,
      mustChangePin: i < 2,
      locked: i === 7,
    }
  })
  return {
    donors,
    summaries,
    user: {
      id: 'preview',
      name: 'Kaif Chandiwala',
      roles: { admin: true, head: false, collector: false },
      permissions: [...permissions],
    },
  }
}
