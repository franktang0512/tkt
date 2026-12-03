import { LETTERS } from '../lib/banks.js'
import { progress, summarize } from '../lib/drill.js'

export default function Summary({ session, onRestart, onHome }) {
  const { total, mastered } = progress(session)
  const { attempts, firstTry, answeredQuestions, struggled, domains } = summarize(session)
  const allQuestions = session.order.map((uid) => session.byId[uid])
  const done = mastered === total

  return (
    <div className="summary">
      <section className="panel">
        <h2>{done ? '🎉 全部掌握！' : '這一輪先到這裡'}</h2>
        <div className="stats">
          <Stat label="掌握題數" value={`${mastered} / ${total}`} />
          <Stat label="一次就確定答對" value={answeredQuestions ? `${firstTry} 題（${pct(firstTry, answeredQuestions)}）` : '—'} />
          <Stat label="總作答次數" value={attempts} />
          <Stat label="曾錯或不確定" value={`${struggled.length} 題`} />
        </div>
        <div className="actions">
          {struggled.length > 0 && (
            <button className="primary" onClick={() => onRestart(struggled.map((s) => s.q))}>
              只刷這輪錯過／不確定的 {struggled.length} 題
            </button>
          )}
          <button className={struggled.length ? 'secondary' : 'primary'} onClick={() => onRestart(allQuestions)}>
            同樣題目再刷一次
          </button>
          <button className="ghost" onClick={onHome}>
            回首頁
          </button>
        </div>
      </section>

      {domains.length > 0 && (
        <section className="panel">
          <h2>各領域表現</h2>
          <p className="muted">「一次答對率」越低，代表這個領域越需要回去讀。</p>
          <table className="domain-table">
            <thead>
              <tr>
                <th>科目</th>
                <th>領域</th>
                <th>題數</th>
                <th>一次答對率</th>
                <th>答錯次數</th>
                <th>不確定次數</th>
              </tr>
            </thead>
            <tbody>
              {domains.map((d) => (
                <tr key={`${d.subject}${d.domain}`} className={d.rate < 0.6 ? 'weak' : ''}>
                  <td>{d.subject}</td>
                  <td>{d.domain}</td>
                  <td>{d.total}</td>
                  <td>
                    <div className="mini-bar">
                      <div style={{ width: `${d.rate * 100}%` }} />
                    </div>
                    {pct(d.firstTry, d.total)}
                  </td>
                  <td>{d.wrong}</td>
                  <td>{d.unsure}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {struggled.length > 0 && (
        <section className="panel">
          <h2>卡關的題目</h2>
          {struggled.map(({ q, st }) => (
            <details key={q.uid} className="review">
              <summary>
                <span className="tag domain">{q.domain}</span>
                {q.topic && <span className="tag topic">{q.topic}</span>}
                <span className="review-stem">{q.stem}</span>
                <span className="muted nowrap">
                  錯 {st.wrong}・不確定 {st.unsure}
                </span>
              </summary>
              <div className="review-body">
                <p className="muted">
                  {q.bankTitle} 第 {q.no} 題
                </p>
                <p>{q.stem}</p>
                <ol className="review-options">
                  {q.options.map((o, i) => (
                    <li key={i} className={q.answers.includes(i) ? 'correct' : ''}>
                      ({LETTERS[i]}) {o}
                    </li>
                  ))}
                </ol>
                {q.explanation && <p>{q.explanation}</p>}
              </div>
            </details>
          ))}
        </section>
      )}
    </div>
  )
}

function Stat({ label, value }) {
  return (
    <div className="stat">
      <div className="stat-value">{value}</div>
      <div className="stat-label">{label}</div>
    </div>
  )
}

function pct(a, b) {
  return b ? `${Math.round((a / b) * 100)}%` : '—'
}
