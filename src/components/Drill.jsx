import { useEffect, useState } from 'react'
import { LETTERS } from '../lib/banks.js'
import { nextQuestion, progress, submitAnswer } from '../lib/drill.js'
import { findChapterFor } from '../notes/index.js'
import { Chapter } from './Notes.jsx'

const RESULT_TEXT = {
  mastered: { title: '答對了！', note: '這題已掌握，不會再出現。' },
  unsure: { title: '答對了，但你不確定', note: '過幾題會再考你一次，確定答對才算過關。' },
  wrong: { title: '答錯了', note: '先看詳解，過幾題會再出現。' },
}

export default function Drill({ session, setSession, onFinish }) {
  const [picked, setPicked] = useState(null) // 顯示位置（0 = 第一個選項）
  const [noteOpen, setNoteOpen] = useState(false)
  const { current, answered } = session
  const q = current ? session.byId[current.uid] : null
  const { total, mastered, remaining } = progress(session)

  // 換題時清掉選擇
  useEffect(() => {
    setPicked(null)
    setNoteOpen(false)
  }, [current])

  // 全部掌握 → 結算
  useEffect(() => {
    if (session.finished) onFinish()
  }, [session.finished, onFinish])

  function submit(confident) {
    if (picked === null || answered) return
    setSession((s) => submitAnswer(s, current.order[picked], confident))
  }

  function next() {
    setSession((s) => nextQuestion(s))
  }

  // 鍵盤操作
  useEffect(() => {
    function onKey(e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (!q) return
      const key = e.key.toLowerCase()
      if (noteOpen) {
        if (key === 'escape') setNoteOpen(false)
        return
      }
      if (answered) {
        if (key === 'enter' || key === 'n' || key === ' ') {
          e.preventDefault()
          next()
        }
        return
      }
      const num = Number(e.key)
      if (num >= 1 && num <= q.options.length) {
        setPicked(num - 1)
      } else if (key.length === 1 && LETTERS.toLowerCase().indexOf(key) >= 0 && LETTERS.toLowerCase().indexOf(key) < q.options.length) {
        setPicked(LETTERS.toLowerCase().indexOf(key))
      } else if (key === 'enter') {
        e.preventDefault()
        submit(!e.shiftKey)
      } else if (key === 'u') {
        submit(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (!q) return null

  const correctPositions = current.order
    .map((orig, pos) => (q.answers.includes(orig) ? pos : -1))
    .filter((p) => p >= 0)
  const chosenPos = answered ? current.order.indexOf(answered.chosen) : picked
  const result = answered && RESULT_TEXT[answered.result]
  const note = findChapterFor(q.subject, q.domain)

  return (
    <div className="drill">
      <div className="progress-row">
        <div className="progress-bar" aria-label={`已掌握 ${mastered} / ${total}`}>
          <div className="progress-fill" style={{ width: `${(mastered / total) * 100}%` }} />
        </div>
        <span className="progress-text">
          已掌握 <strong>{mastered}</strong> / {total}
          <span className="muted">　剩 {remaining} 題</span>
        </span>
        <button className="ghost" onClick={onFinish}>
          結束
        </button>
      </div>

      <article className={`card ${answered ? `result-${answered.result}` : ''}`}>
        <div className="meta">
          <span className="tag subject">{q.subject}</span>
          <span className="muted">
            {q.bankTitle} 第 {q.no} 題
          </span>
          {current.seenBefore > 0 && <span className="tag again">第 {current.seenBefore + 1} 次</span>}
        </div>

        {q.passage && (
          <details className="passage" open>
            <summary>閱讀文章</summary>
            {q.passage.split('\n').map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </details>
        )}

        <p className="stem">{q.stem}</p>

        <ol className="options">
          {current.order.map((orig, pos) => {
            let cls = 'option'
            if (answered) {
              if (correctPositions.includes(pos)) cls += ' correct'
              else if (pos === chosenPos) cls += ' wrong'
            } else if (pos === picked) {
              cls += ' picked'
            }
            return (
              <li key={orig}>
                <button className={cls} onClick={() => !answered && setPicked(pos)} disabled={Boolean(answered)}>
                  <span className="letter">({LETTERS[pos]})</span>
                  <span className="option-text">{q.options[orig]}</span>
                </button>
              </li>
            )
          })}
        </ol>

        {!answered ? (
          <div className="actions">
            <button className="primary" disabled={picked === null} onClick={() => submit(true)}>
              確定 <kbd>Enter</kbd>
            </button>
            <button className="secondary" disabled={picked === null} onClick={() => submit(false)}>
              不確定 <kbd>U</kbd>
            </button>
          </div>
        ) : (
          <div className="feedback">
            <h3>
              {answered.result === 'wrong' ? '✗ ' : '✓ '}
              {result.title}
            </h3>
            <p className="muted">
              {result.note} 正確答案：
              {correctPositions.map((p) => `(${LETTERS[p]})`).join('、')}
            </p>
            <div className="explain">
              <div className="explain-tags">
                <span className="tag subject">{q.subject}</span>
                <span className="tag domain">{q.domain}</span>
                {q.topic && <span className="tag topic">{q.topic}</span>}
              </div>
              {q.explanation ? <p>{q.explanation}</p> : <p className="muted">這題還沒有詳解。</p>}
              {note && (
                <button className="link-btn note-link" onClick={() => setNoteOpen(true)}>
                  📖 讀本：{note.chapter.title}
                </button>
              )}
            </div>
            <div className="actions">
              <button className="primary" onClick={next} autoFocus>
                下一題 <kbd>Enter</kbd>
              </button>
            </div>
          </div>
        )}
      </article>

      {noteOpen && note && (
        <div className="modal-backdrop" onClick={() => setNoteOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <div className="modal-head">
              <span className="muted">{note.subject.subject}</span>
              <button className="ghost" onClick={() => setNoteOpen(false)}>
                關閉 <kbd>Esc</kbd>
              </button>
            </div>
            <Chapter subjectSlug={note.subject.slug} chapterSlug={note.chapter.slug} compact />
          </div>
        </div>
      )}
    </div>
  )
}
