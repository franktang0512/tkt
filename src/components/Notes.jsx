import { useEffect, useMemo } from 'react'
import { marked } from 'marked'
import { PRACTICE_LIMIT, SUBJECTS, getChapter } from '../notes/index.js'

/** 讀本首頁：科目與章節目錄 */
export function NotesIndex({ countFor }) {
  return (
    <div className="notes-index">
      <section className="panel">
        <h2>讀本</h2>
        <p className="muted">
          每個科目依領域分章，先讀一章，再按章末的「練習這章的題目」刷題。作答時，詳解旁的「讀本」按鈕也會帶你回到對應章節。
        </p>
      </section>
      {SUBJECTS.map((s) => (
        <section key={s.slug} className="panel">
          <h2>{s.subject}</h2>
          <p className="muted">{s.intro}</p>
          <ol className="chapter-list">
            {s.chapters.map((c) => {
              const n = c.domain ? countFor(s.subject, c.domain) : 0
              return (
                <li key={c.slug}>
                  <a href={`#/notes/${s.slug}/${c.slug}`}>{c.title}</a>
                  {n > 0 && <span className="muted">（{n} 題）</span>}
                </li>
              )
            })}
          </ol>
        </section>
      ))}
    </div>
  )
}

/** 一章的內容。compact = 在刷題畫面的彈出視窗裡顯示（不顯示導覽和練習按鈕） */
export function Chapter({ subjectSlug, chapterSlug, countFor, onPractice, compact = false }) {
  const data = getChapter(subjectSlug, chapterSlug)
  const html = useMemo(() => (data ? marked.parse(data.content) : ''), [data?.content])

  useEffect(() => {
    if (!compact) window.scrollTo(0, 0)
  }, [subjectSlug, chapterSlug, compact])

  if (!data) {
    return (
      <section className="panel">
        <p>找不到這一章。</p>
        <a href="#/notes">回讀本目錄</a>
      </section>
    )
  }

  const { subject, chapter, prev, next } = data
  const count = chapter.domain ? countFor(subject.subject, chapter.domain) : 0

  return (
    <article className={compact ? 'chapter compact' : 'chapter panel'}>
      {!compact && (
        <nav className="crumbs">
          <a href="#/notes">讀本</a> › <span>{subject.subject}</span>
        </nav>
      )}
      <h1>{chapter.title}</h1>
      {/* 內容是本專案自己寫的 Markdown，不是使用者輸入 */}
      <div className="prose" dangerouslySetInnerHTML={{ __html: html }} />

      {!compact && (
        <>
          <div className="chapter-practice">
            {count > 0 ? (
              <button className="primary" onClick={() => onPractice(subject.subject, chapter.domain)}>
                練習這章的題目（{count > PRACTICE_LIMIT ? `從 ${count} 題隨機抽 ${PRACTICE_LIMIT} 題` : `${count} 題`}）
              </button>
            ) : (
              <span className="muted">題庫裡還沒有這章的選擇題。</span>
            )}
          </div>
          <nav className="chapter-nav">
            {prev ? <a href={`#/notes/${subject.slug}/${prev.slug}`}>← {prev.title}</a> : <span />}
            {next ? <a href={`#/notes/${subject.slug}/${next.slug}`}>{next.title} →</a> : <span />}
          </nav>
        </>
      )}
    </article>
  )
}
