/**
 * The party's burst: a dozen bits of confetti flying out of the icon, gone within a second
 * (index.css .burst). Decorative; the caller leaves it out with reduced motion.
 */
const BURST = 12
export function Burst () {
  return <span className="burst" aria-hidden="true">
    {Array.from({ length: BURST }, (_, i) => {
      const a = (i / BURST) * Math.PI * 2 + (i % 2 ? 0.22 : -0.12)
      const d = [30, 23, 17][i % 3]
      return <i key={i} style={{ '--dx': Math.round(Math.cos(a) * d) + 'px', '--dy': Math.round(Math.sin(a) * d) + 'px', '--rot': ((i * 67) % 240 - 120) + 'deg', animationDelay: (i % 4) * 30 + 'ms' }} />
    })}
  </span>
}
