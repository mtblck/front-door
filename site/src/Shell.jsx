import { AlsoBy, CommandPanel, LoopVideo, PageLinks, ThemeToggle, useDismissableDetails, useSupportButton, useTheme } from 'site-kit'
import PAGES from './pages.json'
import starData from './stars.json'
import { DOCS, KOFI, REPO, VERSION, pathOf } from './data.js'

// The locked mark (front-door brand/mark.svg): a door whose panels are a
// README (a title, four lines and a knob) standing on its doorstep.
const DOOR =
  'M80,0h96c8.84,0 16,7.16 16,16v164c0,8.84 -7.16,16 -16,16h-96c-8.84,0 -16,-7.16 -16,-16v-164c0,-8.84 7.16,-16 16,-16zM86,28v12c0,3.31 2.69,6 6,6h30c3.31,0 6,-2.69 6,-6v-12c0,-3.31 -2.69,-6 -6,-6h-30c-3.31,0 -6,2.69 -6,6zM86,68c0,3.31 2.69,6 6,6h72c3.31,0 6,-2.69 6,-6c0,-3.31 -2.69,-6 -6,-6h-72c-3.31,0 -6,2.69 -6,6zM86,90c0,3.31 2.69,6 6,6h59c3.31,0 6,-2.69 6,-6c0,-3.31 -2.69,-6 -6,-6h-59c-3.31,0 -6,2.69 -6,6zM86,112c0,3.31 2.69,6 6,6h67c3.31,0 6,-2.69 6,-6c0,-3.31 -2.69,-6 -6,-6h-67c-3.31,0 -6,2.69 -6,6zM86,134c0,3.31 2.69,6 6,6h38c3.31,0 6,-2.69 6,-6c0,-3.31 -2.69,-6 -6,-6h-38c-3.31,0 -6,2.69 -6,6zM143,157c0,8.84 7.16,16 16,16c8.84,0 16,-7.16 16,-16c0,-8.84 -7.16,-16 -16,-16c-8.84,0 -16,7.16 -16,16zM56,204h144c4.42,0 8,3.58 8,8c0,4.42 -3.58,8 -8,8h-144c-4.42,0 -8,-3.58 -8,-8c0,-4.42 3.58,-8 8,-8z'
const KNOB = 'M148 157a11 11 0 1 0 22 0a11 11 0 1 0 -22 0Z'

/** The door in the current text color, its knob always coral. */
export function Mark({ size = 28 }) {
  return (
    <svg className="fd-mark" width={(size * 160) / 220} height={size} viewBox="48 0 160 220" aria-hidden="true">
      <path d={DOOR} fill="currentColor" />
      <path d={KNOB} fill="var(--fd-knob)" />
    </svg>
  )
}

/** A command or prompt with a Copy button. */
export const Cmd = (props) => <CommandPanel {...props} className="fd-cmd" srClass="fd-sr" />

/** Checker output, colored by level. */
export function Output({ command, text }) {
  return (
    <pre className="fd-out" tabIndex={0}>
      <code translate="no">
        <span className="fd-out-cmd">$ {command}</span>
        {'\n'}
        {text.split('\n').map((line, i) => {
          const level = line.slice(0, 5).trim()
          return (
            <span key={i} className="fd-out-line">
              <span className={`fd-lvl fd-lvl-${level}`}>{line.slice(0, 5)}</span>
              {line.slice(5)}
              {'\n'}
            </span>
          )
        })}
      </code>
    </pre>
  )
}

/** One feature loop, rendered by Front Door's media skill. */
export const Loop = ({ skill }) => (
  <LoopVideo media={skill} id={`${skill.key}-loop`} className="fd-loop" buttonClass="fd-loop-toggle" srClass="fd-sr" />
)

/** The phone and tablet menu. */
function MobileMenu({ current }) {
  const ref = useDismissableDetails()
  return (
    <details ref={ref} className="fd-menu">
      <summary>
        <span className="fd-burger" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        Menu
      </summary>
      <nav aria-label="Front Door" className="fd-menu-panel">
        <PageLinks pages={PAGES} current={current} />
        <a className="fd-menu-extra" href={`${pathOf('home')}#install`}>
          Install
        </a>
        <a className="fd-menu-extra" href={REPO}>
          GitHub <span aria-hidden="true">↗</span>
        </a>
      </nav>
    </details>
  )
}

function Header({ current, theme, onToggleTheme }) {
  return (
    <header className="fd-header">
      <div className="fd-wrap fd-bar">
        <a className="fd-brand" href={pathOf('home')} aria-label="Front Door, overview">
          <Mark />
          <span>Front Door</span>
        </a>
        <nav aria-label="Front Door" className="fd-nav">
          <PageLinks pages={PAGES} current={current} />
        </nav>
        <a className="fd-gh" href={REPO}>
          GitHub <span aria-hidden="true">↗</span>
        </a>
        <a className="fd-install" href={`${pathOf('home')}#install`}>
          Install
        </a>
        <ThemeToggle theme={theme} onToggle={onToggleTheme} className="fd-theme" />
        <MobileMenu current={current} />
      </div>
    </header>
  )
}

function Footer() {
  return (
    <footer className="fd-footer">
      <div className="fd-wrap fd-footer-grid">
        <div className="fd-footer-about">
          <p className="fd-footer-name">
            <Mark size={30} />
            Front Door {VERSION}
          </p>
          <p>
            Everything a visitor sees before they clone your repo. A free Claude Code plugin, MIT licensed; the name and
            logo are not.
          </p>
          <p>Every loop on these pages came out of the plugin.</p>
        </div>
        <nav aria-label="Pages" className="fd-footer-col">
          <h2>Pages</h2>
          <PageLinks pages={PAGES} />
        </nav>
        <nav aria-label="Docs" className="fd-footer-col">
          <h2>Docs</h2>
          <ul>
            {DOCS.map((l) => (
              <li key={l.label}>
                <a href={l.href}>{l.label}</a>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label="Project" className="fd-footer-col">
          <h2>Project</h2>
          <ul>
            <li>
              <a href={REPO}>Source on GitHub</a>
            </li>
            <li>
              <a href={`${REPO}/issues`}>Report an issue</a>
            </li>
            <li>
              <a href={KOFI}>Tip on Ko-fi</a>
            </li>
            <li>
              <a href="/privacy">Privacy</a>
            </li>
            <li>
              <a href={`${REPO}/blob/main/LICENSE`}>License (MIT)</a>
            </li>
          </ul>
        </nav>
      </div>
      <div className="fd-wrap fd-footer-base">
        <p>
          Made by Matt Black: <a href="/">see more of my work</a>.
        </p>
        <p>
          <AlsoBy slug="front-door" />
        </p>
      </div>
    </footer>
  )
}

/** Every Front Door page: skip link, sticky header, the page, footer. */
export function Shell({ current, children }) {
  const [theme, toggleTheme] = useTheme()
  useSupportButton({ kofi: KOFI, stars: starData, className: 'fd-tipjar', footer: '.fd-footer' })
  return (
    <div className="fd">
      <a href="#main" className="fd-skip">
        Skip to the content
      </a>
      <Header current={current} theme={theme} onToggleTheme={toggleTheme} />
      <main id="main">{children}</main>
      <Footer />
    </div>
  )
}

/** The label and heading that open a section, centered on the overview. */
export function Head({ label, title, id, lead, level = 2, center = false }) {
  const H = `h${level}`
  return (
    <div className={center ? 'fd-head fd-center' : 'fd-head'}>
      <p className="fd-label">{label}</p>
      <H id={id} className="fd-h2">
        {title}
      </H>
      {lead && <p className="fd-lead">{lead}</p>}
    </div>
  )
}

/** An arched frame on its doorstep, around a loop or picture: one room of the house. */
export function Door({ children }) {
  return (
    <div className="fd-door">
      <div className="fd-door-frame">
        <div className="fd-door-pane">{children}</div>
      </div>
      <span className="fd-door-step" aria-hidden="true" />
    </div>
  )
}

/** A row of small doors, one per README in the sample; the ones the rules quote most are painted. */
export function Street({ names, highlight = [] }) {
  return (
    <ul className="fd-street">
      {names.map((n) => (
        <li key={n} className={highlight.includes(n) ? 'fd-house fd-house-hl' : 'fd-house'}>
          <i aria-hidden="true" />
          <span>{n}</span>
        </li>
      ))}
    </ul>
  )
}
