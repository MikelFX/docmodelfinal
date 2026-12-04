// Credit packs. The only place prices live (Stripe Checkout uses price_data, no dashboard prices needed).
export type Currency = 'czk' | 'eur'
export interface Plan { id: 'start' | 'plus' | 'pro'; credits: number; czk: number; eur: number }
export const PLANS: Plan[] = [
  { id: 'start', credits: 4, czk: 149, eur: 6 },
  { id: 'plus', credits: 12, czk: 349, eur: 14 },
  { id: 'pro', credits: 40, czk: 990, eur: 39 },
]
export const planById = (id: unknown) => PLANS.find(p => p.id === id)
export const priceOf = (p: Plan, c: Currency) => (c === 'czk' ? p.czk : p.eur)
export const formatPrice = (n: number, c: Currency) => (c === 'czk' ? `${n.toLocaleString('cs-CZ')} Kč` : `€${n}`)
