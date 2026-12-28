import { Cmd, Door, Head, Loop, Shell, Street } from './Shell.jsx'
import { ASKS, HERO, INSTALL, PROMISES, SAMPLE, SAMPLE_DATE, SKILLS, STATS, pathOf } from './data.js'

const HIGHLIGHT = ['ripgrep', 'jq', 'Vite', 'esbuild', 'uv', 'tldraw', 'Excalidraw', 'Immich']

export function Home() {
  return (
    <Shell current="home">
      <section className="fd-hero fd-wrap" aria-labelledby="fd-title">
        <p className="fd-eyebrow">A Claude Code plugin</p>
        <h1 id="fd-title">
          Your README is the <em>way in</em>.
        </h1>
        <p className="fd-lead">
          Front Door writes and reviews a GitHub README and the repo page around it, from what 49 widely used projects
          actually do.
        </p>
        <div className="fd-hero-cmd">
          <Cmd code={INSTALL} label="Copy the install commands" />
          <p>
            In Claude Code. Then <a href="#install">ask for it in words</a>.
          </p>
        </div>
        <div className="fd-doorway">
          <div className="fd-doorway-frame">
            <div className="fd-doorway-pane">
              <img src={HERO.src} srcSet={HERO.srcSet} sizes={HERO.sizes} width={HERO.w} height={HERO.h} alt={HERO.alt} fetchPriority="high" />
              <div className="fd-doorway-lines" aria-hidden="true">
                <i />
                <i />
                <i />
              </div>
            </div>
            <span className="fd-doorway-knob" aria-hidden="true" />
          </div>
          <span className="fd-doorway-step" aria-hidden="true" />
        </div>
      </section>

      <section className="fd-section fd-wrap" aria-labelledby="rooms-title">
        <Head
          center
          label="Four skills"
          id="rooms-title"
          title="One for every room a visitor walks into."
          lead="Each one writes, or with review reports and changes nothing. Ask in words, or run it by name."
        />
        <div className="fd-hall">
          {SKILLS.map((s) => (
            <article key={s.key} className="fd-room" aria-labelledby={`${s.key}-room`}>
              <Door>
                <Loop skill={s} />
              </Door>
              <h3 id={`${s.key}-room`}>
                <a href={`${pathOf('skills')}#${s.key}`}>{s.key}</a>
              </h3>
              <p>{s.line}</p>
            </article>
          ))}
        </div>
        <p className="fd-more fd-center">
          <a className="fd-btn fd-btn-line" href={pathOf('skills')}>
            What each skill reads, changes and checks <span aria-hidden="true">→</span>
          </a>
        </p>
      </section>

      <section className="fd-section fd-wrap" aria-labelledby="street-title">
        <Head
          center
          label="Where the rules come from"
          id="street-title"
          title="We knocked on 49 front doors."
          lead={`Every rule traces to a README read on ${SAMPLE_DATE}, or to GitHub’s and the package registries’ own docs.`}
        />
        <div className="fd-card fd-street-card">
          <Street names={SAMPLE.flatMap(([, names]) => names)} highlight={HIGHLIGHT} />
          <dl className="fd-facts-row">
            {STATS.map((s) => (
              <div key={s.label}>
                <dt>
                  {s.n}
                  {s.of && <small>{s.of}</small>}
                </dt>
                <dd>{s.label}</dd>
              </div>
            ))}
          </dl>
        </div>
        <p className="fd-more fd-center">
          <a className="fd-btn fd-btn-line" href={pathOf('research')}>
            The numbers and the patterns <span aria-hidden="true">→</span>
          </a>
        </p>
      </section>

      <section className="fd-section fd-wrap" aria-labelledby="rules-title">
        <Head center label="House rules" id="rules-title" title="It asks before it goes public." />
        <ul className="fd-rules">
          {PROMISES.map(([t, d]) => (
            <li key={t}>
              <h3>{t}</h3>
              <p>{d}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="fd-section fd-wrap" id="install" aria-labelledby="install-title">
        <div className="fd-mat">
          <div className="fd-mat-in">
            <h2 id="install-title">
              <span aria-hidden="true">WELCOME</span>
              <span className="fd-sr">Install</span>
            </h2>
            <p>In Claude Code:</p>
            <Cmd code={INSTALL} label="Copy the install commands" />
            <p>Then ask for it in words:</p>
            <ul className="fd-asks">
              {ASKS.map((a) => (
                <li key={a}>“{a}”</li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </Shell>
  )
}
