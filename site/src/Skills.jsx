import { Cmd, Door, Head, Loop, Output, Shell } from './Shell.jsx'
import { LIMITS, PROMISES, SKILLS } from './data.js'

export function Skills() {
  return (
    <Shell current="skills">
      <section className="fd-page-hero fd-wrap" aria-labelledby="skills-h1">
        <p className="fd-eyebrow">Skills</p>
        <h1 id="skills-h1">
          One skill for each <em>room</em>.
        </h1>
        <p className="fd-lead">
          Each writes, or with <code>review</code> reports only. Each has a checker you can run without Claude.
        </p>
        <nav aria-label="Skills on this page" className="fd-jump">
          {SKILLS.map((s) => (
            <a key={s.key} href={`#${s.key}`}>
              {s.key}
            </a>
          ))}
        </nav>
      </section>

      {SKILLS.map((s, i) => (
        <section key={s.key} id={s.key} className={`fd-skill fd-wrap${i % 2 ? ' fd-skill-flip' : ''}`} aria-labelledby={`${s.key}-h`}>
          <div className="fd-skill-text">
            <p className="fd-label">
              {String(i + 1).padStart(2, '0')} / {String(SKILLS.length).padStart(2, '0')}
            </p>
            <h2 id={`${s.key}-h`} className="fd-skill-name">
              {s.key}
            </h2>
            <p className="fd-lead">{s.line}</p>
            <dl className="fd-facts">
              <div>
                <dt>Covers</dt>
                <dd>
                  <ul>
                    {s.covers.map((c) => (
                      <li key={c}>{c}</li>
                    ))}
                  </ul>
                </dd>
              </div>
              <div>
                <dt>Reads</dt>
                <dd>{s.reads}</dd>
              </div>
              <div>
                <dt>Changes</dt>
                <dd>{s.changes}</dd>
              </div>
            </dl>
            <p className="fd-run">{s.run ?? 'Run it, or add review to report only:'}</p>
            <Cmd code={s.command} label={`Copy ${s.command}`} />
          </div>
          <div className="fd-skill-media">
            <Door>
              <Loop skill={s} />
            </Door>
            <Output command={s.check} text={s.output} />
            {s.audit && <Output command={s.audit.check} text={s.audit.output} />}
          </div>
        </section>
      ))}

      <section className="fd-section fd-wrap" aria-labelledby="promises-title">
        <Head center label="House rules" id="promises-title" title="Whichever skill runs." />
        <ul className="fd-rules">
          {PROMISES.map(([t, d]) => (
            <li key={t}>
              <h3>{t}</h3>
              <p>{d}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="fd-section fd-wrap" aria-labelledby="limits-title">
        <Head center label="Limits" id="limits-title" title="Where it stops." />
        <ul className="fd-limits">
          {LIMITS.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      </section>
    </Shell>
  )
}
