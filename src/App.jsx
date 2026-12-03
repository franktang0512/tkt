import { useMemo, useState } from 'react'
import { loadBuiltinBanks, sortBanks } from './lib/banks.js'
import { createSession } from './lib/drill.js'
import Setup from './components/Setup.jsx'
import Drill from './components/Drill.jsx'
import Summary from './components/Summary.jsx'

export default function App() {
  const builtin = useMemo(() => loadBuiltinBanks(), [])
  const [imported, setImported] = useState([])
  const banks = useMemo(() => sortBanks([...builtin, ...imported]), [builtin, imported])

  const [screen, setScreen] = useState('setup') // setup | drill | summary
  const [session, setSession] = useState(null)

  function start(questions, settings) {
    setSession(createSession(questions, settings))
    setScreen('drill')
  }

  function restart(questions) {
    start(questions, session.settings)
  }

  function addImported(bank) {
    setImported((list) => {
      // 同 id 的題庫重新匯入就覆蓋
      const rest = list.filter((b) => b.id !== bank.id)
      return [...rest, bank]
    })
  }

  return (
    <div className="app">
      <header className="topbar">
        <button className="brand" onClick={() => setScreen('setup')} title="回到首頁">
          教檢刷題
        </button>
        <span className="topbar-note">中等學校教師資格考試 · 選擇題</span>
      </header>

      <main>
        {screen === 'setup' && (
          <Setup
            banks={banks}
            onImport={addImported}
            onRemoveImported={(id) => setImported((l) => l.filter((b) => b.id !== id))}
            onStart={start}
          />
        )}
        {screen === 'drill' && session && (
          <Drill session={session} setSession={setSession} onFinish={() => setScreen('summary')} />
        )}
        {screen === 'summary' && session && (
          <Summary session={session} onRestart={restart} onHome={() => setScreen('setup')} />
        )}
      </main>
    </div>
  )
}
