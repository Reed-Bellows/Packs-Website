/** A coin icon with an amount. Screen readers hear "100 coins". */
export function Coins({ amount }: { amount: number }) {
  return (
    <span className="coins">
      <svg viewBox="0 0 20 20" aria-hidden="true">
        <circle cx="10" cy="10" r="9" fill="#e09a10" />
        <circle cx="10" cy="9.2" r="8.2" fill="#ffd23f" />
        <path d="M10.800 3.800 5.800 10.200h3.500l-.8 4.600 5.300-6.600h-3.600z" fill="#8a5a00" />
      </svg>
      {amount.toLocaleString()}
      <span className="sr-only"> coins</span>
    </span>
  )
}
