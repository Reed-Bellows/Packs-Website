const short = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 })

/** A coin icon with an amount. Compact shows 12,345 as 12.3K, with the full figure for screen readers. */
export function Coins({ amount, compact }: { amount: number; compact?: boolean }) {
  const full = amount.toLocaleString()
  const small = compact && amount >= 10_000
  return (
    <span className="coins" title={small ? `${full} coins` : undefined}>
      <svg viewBox="0 0 20 20" aria-hidden="true">
        <circle cx="10" cy="10" r="9" fill="#e09a10" />
        <circle cx="10" cy="9.2" r="8.2" fill="#ffd23f" />
        <path d="M10.800 3.800 5.800 10.200h3.500l-.8 4.600 5.300-6.600h-3.600z" fill="#8a5a00" />
      </svg>
      {small ? <><span aria-hidden="true">{short.format(amount)}</span><span className="sr-only">{full}</span></> : full}
      <span className="sr-only"> coins</span>
    </span>
  )
}
