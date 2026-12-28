import { Head, Shell, Street } from './Shell.jsx'
import { AVOID, GUIDELINES_MD, MORE_STATS, PATTERNS, RESEARCH_MD, SAMPLE, SAMPLE_DATE, STATS } from './data.js'

export function Research() {
  return (
    <Shell current="research">
      <section className="fd-page-hero fd-wrap" aria-labelledby="research-h1">
        <p className="fd-eyebrow">Research · read {SAMPLE_DATE}</p>
        <h1 id="research-h1">
          49 front doors, read <em>line by line</em>.
        </h1>
        <p className="fd-lead">
            Every rule Front Door follows rests on this sample or on GitHub’s and the package registries’ own docs. The
            READMEs were read as committed, from each default branch. Counts were made with a small script and checked
            by hand: treat them as rough shape, not statistics.
        </p>
      </section>

      <section className="fd-section fd-wrap" aria-labelledby="numbers-title">
        <Head center label="The numbers" id="numbers-title" title="What the first screen usually holds." />
        <div className="fd-card fd-numbers">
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
        <table className="fd-table">
          <caption className="fd-sr">More counts from the sample</caption>
          <tbody>
            {MORE_STATS.map(([k, v]) => (
              <tr key={k}>
                <th scope="row">{k}</th>
                <td>{v}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      </section>

      <section className="fd-section fd-wrap" aria-labelledby="sample-title">
        <Head center label="The sample" id="sample-title" title="The street, by kind of project." />
        <div className="fd-sample">
          {SAMPLE.map(([kind, names]) => (
            <div key={kind} className="fd-card">
              <h3>
                {kind} <span>{names.length}</span>
              </h3>
              <Street names={names} />
            </div>
          ))}
        </div>
      </section>

      <section className="fd-section fd-wrap" aria-labelledby="patterns-title">
        <Head center label="Worth copying" id="patterns-title" title="Patterns the best READMEs share." />
        <ol className="fd-patterns">
          {PATTERNS.map(([t, d]) => (
            <li key={t}>
              <h3>{t}</h3>
              <p>{d}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="fd-section fd-wrap" aria-labelledby="avoid-title">
        <Head center label="Use with care" id="avoid-title" title="And the ones that cost trust." />
        <ul className="fd-avoid">
          {AVOID.map(([t, d]) => (
            <li key={t}>
              <h3>{t}</h3>
              <p>{d}</p>
            </li>
          ))}
        </ul>
        <p className="fd-more fd-more-row fd-center">
          <a className="fd-btn" href={RESEARCH_MD}>
            Read research.md <span aria-hidden="true">↗</span>
          </a>
          <a className="fd-btn fd-btn-line" href={GUIDELINES_MD}>
            The rules it supports <span aria-hidden="true">↗</span>
          </a>
        </p>
      </section>
    </Shell>
  )
}
