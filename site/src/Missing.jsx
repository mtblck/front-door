import { Shell } from './Shell.jsx'
import PAGES from './pages.json'

/** What an address the site doesn't have shows. */
export function Missing() {
  return (
    <Shell>
      <section className="fd-page-hero fd-wrap" aria-labelledby="missing-h1">
        <h1 id="missing-h1">No door at this address.</h1>
        <p className="fd-lead">The page may have moved, or the link may be mistyped. These are the pages Front Door has:</p>
        <nav className="fd-jump" aria-label="Pages that are here">
          {PAGES.map((page) => (
            <a key={page.key} href={page.path}>
              {page.label}
            </a>
          ))}
        </nav>
      </section>
    </Shell>
  )
}
