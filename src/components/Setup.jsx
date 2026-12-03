import { useMemo, useRef, useState } from 'react'
import { normalizeBank, SAMPLE_BANK } from '../lib/banks.js'

const LIMITS = [
  { value: 0, label: '全部' },
  { value: 10, label: '10 題' },
  { value: 20, label: '20 題' },
  { value: 50, label: '50 題' },
]

export default function Setup({ banks, onImport, onRemoveImported, onStart }) {
  const [selected, setSelected] = useState(() => new Set(banks.map((b) => b.id)))
  const [excludedDomains, setExcludedDomains] = useState(() => new Set())
  const [shuffleQuestions, setShuffleQuestions] = useState(true)
  const [shuffleOptions, setShuffleOptions] = useState(true)
  const [limit, setLimit] = useState(0)
  const [messages, setMessages] = useState([])
  const fileRef = useRef(null)

  // 依科目分組
  const bySubject = useMemo(() => {
    const m = new Map()
    for (const b of banks) {
      if (!m.has(b.subject)) m.set(b.subject, [])
      m.get(b.subject).push(b)
    }
    return [...m.entries()]
  }, [banks])

  const chosenBanks = banks.filter((b) => selected.has(b.id))

  // 已選題庫裡有哪些領域
  const domains = useMemo(() => {
    const m = new Map()
    for (const b of chosenBanks) {
      for (const q of b.questions) {
        const key = `${q.subject}｜${q.domain}`
        if (!m.has(key)) m.set(key, { key, subject: q.subject, domain: q.domain, count: 0 })
        m.get(key).count++
      }
    }
    return [...m.values()]
  }, [chosenBanks])

  const questions = chosenBanks
    .flatMap((b) => b.questions)
    .filter((q) => !excludedDomains.has(`${q.subject}｜${q.domain}`))

  function toggle(setter, key) {
    setter((prev) => {
      const next = new Set(prev)
      next.has(key) ? next.delete(key) : next.add(key)
      return next
    })
  }

  function toggleSubject(list) {
    const allOn = list.every((b) => selected.has(b.id))
    setSelected((prev) => {
      const next = new Set(prev)
      for (const b of list) allOn ? next.delete(b.id) : next.add(b.id)
      return next
    })
  }

  async function handleFiles(files) {
    const msgs = []
    for (const file of files) {
      try {
        const raw = JSON.parse(await file.text())
        const { bank, errors } = normalizeBank(raw, file.name)
        if (bank) {
          onImport(bank)
          setSelected((prev) => new Set(prev).add(bank.id))
          msgs.push({ ok: true, text: `已匯入「${bank.title}」：${bank.questions.length} 題` })
        }
        for (const e of errors.slice(0, 5)) msgs.push({ ok: false, text: `${file.name}：${e}` })
        if (errors.length > 5) msgs.push({ ok: false, text: `${file.name}：還有 ${errors.length - 5} 個問題…` })
      } catch (err) {
        msgs.push({ ok: false, text: `${file.name}：不是有效的 JSON（${err.message}）` })
      }
    }
    setMessages(msgs)
    if (fileRef.current) fileRef.current.value = ''
  }

  function downloadSample() {
    const blob = new Blob([JSON.stringify(SAMPLE_BANK, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = '題庫範例.json'
    a.click()
    URL.revokeObjectURL(a.href)
  }

  return (
    <div className="setup">
      <section className="panel">
        <h2>1. 選擇題庫</h2>
        {bySubject.map(([subject, list]) => {
          const allOn = list.every((b) => selected.has(b.id))
          return (
            <div key={subject} className="subject-group">
              <label className="subject-head">
                <input type="checkbox" checked={allOn} onChange={() => toggleSubject(list)} />
                <strong>{subject}</strong>
              </label>
              <div className="bank-list">
                {list.map((b) => (
                  <label key={b.id} className={`bank-chip ${selected.has(b.id) ? 'on' : ''}`}>
                    <input type="checkbox" checked={selected.has(b.id)} onChange={() => toggle(setSelected, b.id)} />
                    {b.title}
                    <span className="muted">（{b.questions.length} 題）</span>
                    {!b.builtin && (
                      <>
                        <span className="tag">匯入</span>
                        <button
                          className="link-btn"
                          title="移除這份匯入的題庫"
                          onClick={(e) => {
                            e.preventDefault()
                            onRemoveImported(b.id)
                          }}
                        >
                          ✕
                        </button>
                      </>
                    )}
                  </label>
                ))}
              </div>
            </div>
          )
        })}
      </section>

      {domains.length > 1 && (
        <section className="panel">
          <h2>2. 領域（可點掉不想練的）</h2>
          <div className="domain-list">
            {domains.map((d) => (
              <button
                key={d.key}
                className={`domain-chip ${excludedDomains.has(d.key) ? 'off' : 'on'}`}
                onClick={() => toggle(setExcludedDomains, d.key)}
                title={d.subject}
              >
                {d.domain} <span className="muted">{d.count}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      <section className="panel">
        <h2>{domains.length > 1 ? '3' : '2'}. 設定</h2>
        <div className="settings">
          <label>
            <input type="checkbox" checked={shuffleQuestions} onChange={(e) => setShuffleQuestions(e.target.checked)} />
            題目隨機順序
          </label>
          <label>
            <input type="checkbox" checked={shuffleOptions} onChange={(e) => setShuffleOptions(e.target.checked)} />
            選項打亂（避免背答案位置）
          </label>
          <div className="limit">
            這一輪題數：
            {LIMITS.map((l) => (
              <label key={l.value} className={`pill ${limit === l.value ? 'on' : ''}`}>
                <input type="radio" name="limit" checked={limit === l.value} onChange={() => setLimit(l.value)} />
                {l.label}
              </label>
            ))}
          </div>
        </div>
        <button
          className="primary big"
          disabled={!questions.length}
          onClick={() => onStart(questions, { shuffleQuestions, shuffleOptions, limit })}
        >
          開始刷題（{limit > 0 ? Math.min(limit, questions.length) : questions.length} 題）
        </button>
      </section>

      <section className="panel">
        <h2>匯入題庫</h2>
        <p className="muted">
          選擇 JSON 題庫檔（可多選）。匯入的題庫只存在這次開啟的網頁裡，關掉就會消失。
        </p>
        <div className="import-row">
          <input ref={fileRef} type="file" accept=".json,application/json" multiple onChange={(e) => handleFiles([...e.target.files])} />
          <button onClick={downloadSample}>下載題庫範例格式</button>
        </div>
        {messages.length > 0 && (
          <ul className="messages">
            {messages.map((m, i) => (
              <li key={i} className={m.ok ? 'ok' : 'err'}>
                {m.text}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="panel help">
        <h2>怎麼刷</h2>
        <ul>
          <li>選好答案後，按「確定」或「不確定」送出。</li>
          <li>答錯、或答對但按「不確定」的題目，過幾題後會再出現，直到你「確定且答對」為止。</li>
          <li>
            鍵盤：<kbd>1</kbd>～<kbd>4</kbd> 選答案，<kbd>Enter</kbd> 確定，<kbd>U</kbd> 不確定，答完按 <kbd>Enter</kbd> 下一題。
          </li>
        </ul>
      </section>
    </div>
  )
}
