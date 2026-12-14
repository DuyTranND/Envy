// Best times for fast writing. A convenience, not learning data, so they stay
// out of the reviews and their backup.
const KEY = 'twotongues.fast'
const all = (): Record<string, number> => {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {} } catch { return {} }
}
export const bestOf = (text: string): number | null => all()[text] ?? null
/** True when the time beats the earlier one. */
export function keepBest(text: string, ms: number): boolean {
  const records = all()
  if (records[text] <= ms) return false
  try { localStorage.setItem(KEY, JSON.stringify({ ...records, [text]: ms })) } catch { /* storage full or off */ }
  return true
}
