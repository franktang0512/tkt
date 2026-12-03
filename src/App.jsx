import { useEffect, useMemo, useState } from 'react'
import { loadBuiltinBanks, sortBanks } from './lib/banks.js'
import { createSession } from './lib/drill.js'
import Setup from './components/Setup.jsx'
import Drill from './components/Drill.jsx'
import Summary from './components/Summary.jsx'
import { Chapter, NotesIndex } from './components/Notes.jsx'

// 網址 hash：#/ = 刷題，#/notes = 讀本目錄，#/notes/<科目>/<章節> = 某一章
function parseHash() {
  const parts = window.location.hash.replace(/^#\/?/, '').split('/').filter(Boolean)
  if (parts[0] === 'notes') return { page: 'notes', subject: parts[1], chapter: parts[2] }
  return { page: 'practice' }
}

export default function App() {
  const builtin = useMemo(() => loadBuiltinBanks(), [])
  const [imported, setImported] = useState([])
  const banks = useMemo(() => sortBanks([...builtin, ...imported]), [builtin, imported])

  const [route, setRoute] = useState(parseHash)
  const [screen, setScreen] = useState('setup') // setup | drill | summary
  const [session, setSession] = useState(null)

  useEffect(() => {
    const onHash = () => setRoute(parseHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  // 每個「科目｜領域」有幾題
  const domainCounts = useMemo(() => {
    const m = new Map()
    for (const b of banks) {
      for (const q of b.questions) {
        const key = `${q.subject}｜${q.domain}`
        m.set(key, (m.get(key) || 0) + 1)
      }
    }
    return m
  }, [banks])
  const countFor = (subject, domain) => domainCounts.get(`${subject}｜${domain}`) || 0

  function start(questions, settings) {
    setSession(createSession(questions, settings))
    setScreen('drill')
    window.location.hash = '#/'
  }

  function restart(questions) {
    start(questions, session.settings)
  }

  function practiceDomain(subject, domain) {
    const questions = banks.flatMap((b) => b.questions).filter((q) => q.subject === subject && q.domain === domain)
    start(questions, { shuffleQuestions: true, shuffleOptions: true, limit: 0 })
  }

  function addImported(bank) {
    setImported((list) => {
      // 同 id 的題庫重新匯入就覆蓋
      const rest = list.filter((b) => b.id !== bank.id)
      return [...rest, bank]
    })
  }

  const inNotes = route.page === 'notes'

  return (
    <div className="app">
      <header className="topbar">
        <button
          className="brand"
          onClick={() => {
            setScreen('setup')
            window.location.hash = '#/'
          }}
          title="回到首頁"
        >
          教檢刷題
        </button>
        <nav className="tabs">
          <a href="#/" className={inNotes ? '' : 'active'}>
            刷題{session && screen === 'drill' ? '（進行中）' : ''}
          </a>
          <a href="#/notes" className={inNotes ? 'active' : ''}>
            讀本
          </a>
        </nav>
      </header>

      <main>
        {inNotes && !route.chapter && <NotesIndex countFor={countFor} />}
        {inNotes && route.chapter && (
          <Chapter subjectSlug={route.subject} chapterSlug={route.chapter} countFor={countFor} onPractice={practiceDomain} />
        )}

        {!inNotes && screen === 'setup' && (
          <Setup
            banks={banks}
            onImport={addImported}
            onRemoveImported={(id) => setImported((l) => l.filter((b) => b.id !== id))}
            onStart={start}
          />
        )}
        {!inNotes && screen === 'drill' && session && (
          <Drill session={session} setSession={setSession} onFinish={() => setScreen('summary')} />
        )}
        {!inNotes && screen === 'summary' && session && (
          <Summary session={session} onRestart={restart} onHome={() => setScreen('setup')} />
        )}
      </main>
    </div>
  )
}
