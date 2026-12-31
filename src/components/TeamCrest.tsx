/** Your team's crest: a gold shield with a football, used wherever "You" appear in games. */
export function TeamCrest({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} role="img" aria-label="Your team">
      <path d="M12 1.5l9 3v7c0 5.5-3.8 9.6-9 11-5.2-1.4-9-5.5-9-11v-7z" fill="#ffd23f" />
      <path d="M12 3.6l7 2.3v5.6c0 4.3-2.9 7.6-7 8.8-4.1-1.2-7-4.5-7-8.8V5.9z" fill="#12382a" />
      <path d="M6.6 12c1.9-3.6 8.9-3.6 10.8 0-1.9 3.6-8.9 3.6-10.8 0z" fill="#ffd23f" />
      <path d="M9.6 11.6h4.8v.8H9.6zM10.4 10.9h.7v2.2h-.7zM11.65 10.9h.7v2.2h-.7zM12.9 10.9h.7v2.2h-.7z" fill="#12382a" />
    </svg>
  )
}
