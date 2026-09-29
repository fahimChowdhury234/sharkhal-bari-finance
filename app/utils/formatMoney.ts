const moneyFormatter = new Intl.NumberFormat('en-BD', {
  maximumFractionDigits: 0
})

export function formatMoney(amount: number) {
  return `৳${moneyFormatter.format(amount)}`
}

export function formatOptionalMoney(amount?: number | null) {
  return typeof amount === 'number' ? formatMoney(amount) : '—'
}
