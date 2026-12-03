// 刷題流程（純函式，不碰畫面）
//
// 規則：
// - 一題一題出。
// - 答對而且按「確定」→ 這題掌握了，不再出現。
// - 答錯 → 隔 2～4 題後再出現。
// - 答對但按「不確定」→ 隔 5～8 題後再出現。
// - 佇列清空 = 全部掌握，結束。

export function shuffle(arr) {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// 選項裡有「以上皆是」之類的就不打亂，不然會怪怪的
function canShuffleOptions(q) {
  return !q.fixedOrder && !q.options.some((o) => /以上|皆是|皆非|皆正確|皆錯誤/.test(o))
}

function makeTurn(session, uid) {
  const q = session.byId[uid]
  const idx = q.options.map((_, i) => i)
  return {
    uid,
    order: session.settings.shuffleOptions && canShuffleOptions(q) ? shuffle(idx) : idx,
    seenBefore: session.stats[uid].attempts,
  }
}

/** settings: { shuffleQuestions, shuffleOptions, limit } */
export function createSession(questions, settings) {
  let list = settings.shuffleQuestions ? shuffle(questions) : questions.slice()
  if (settings.limit > 0) list = list.slice(0, settings.limit)

  const session = {
    settings,
    byId: Object.fromEntries(list.map((q) => [q.uid, q])),
    order: list.map((q) => q.uid),
    stats: Object.fromEntries(
      list.map((q) => [q.uid, { attempts: 0, wrong: 0, unsure: 0, mastered: false, firstResult: null }]),
    ),
    queue: list.slice(1).map((q) => q.uid),
    current: null,
    answered: null,
    finished: list.length === 0,
  }
  if (list.length) session.current = makeTurn(session, list[0].uid)
  return session
}

/** chosen：原始選項索引；confident：是否按「確定」 */
export function submitAnswer(session, chosen, confident) {
  if (!session.current || session.answered) return session
  const { uid } = session.current
  const q = session.byId[uid]
  const correct = q.answers.includes(chosen)
  const result = !correct ? 'wrong' : confident ? 'mastered' : 'unsure'

  const prev = session.stats[uid]
  const st = {
    ...prev,
    attempts: prev.attempts + 1,
    wrong: prev.wrong + (result === 'wrong' ? 1 : 0),
    unsure: prev.unsure + (result === 'unsure' ? 1 : 0),
    mastered: result === 'mastered',
    firstResult: prev.firstResult ?? result,
  }
  return {
    ...session,
    stats: { ...session.stats, [uid]: st },
    answered: { chosen, confident, correct, result },
  }
}

export function nextQuestion(session) {
  if (!session.answered) return session
  const queue = session.queue.slice()
  const { uid } = session.current

  if (session.answered.result !== 'mastered') {
    const [lo, hi] = session.answered.result === 'wrong' ? [2, 4] : [5, 8]
    const gap = lo + Math.floor(Math.random() * (hi - lo + 1))
    queue.splice(Math.min(gap, queue.length), 0, uid)
  }

  const nextUid = queue.shift()
  const next = { ...session, queue, answered: null, current: null, finished: !nextUid }
  if (nextUid) next.current = makeTurn(next, nextUid)
  return next
}

export function progress(session) {
  const total = session.order.length
  const mastered = session.order.filter((uid) => session.stats[uid].mastered).length
  return { total, mastered, remaining: total - mastered }
}

/** 結算：依「科目 › 領域」統計，並列出卡關的題目 */
export function summarize(session) {
  const groups = new Map()
  const struggled = []
  let attempts = 0
  let firstTry = 0
  let answeredQuestions = 0

  for (const uid of session.order) {
    const q = session.byId[uid]
    const st = session.stats[uid]
    attempts += st.attempts
    if (st.attempts > 0) answeredQuestions++
    if (st.firstResult === 'mastered') firstTry++
    if (st.wrong > 0 || st.unsure > 0) struggled.push({ q, st })

    const key = `${q.subject}｜${q.domain}`
    if (!groups.has(key)) {
      groups.set(key, { subject: q.subject, domain: q.domain, total: 0, firstTry: 0, wrong: 0, unsure: 0 })
    }
    const g = groups.get(key)
    if (st.attempts > 0) {
      g.total++
      if (st.firstResult === 'mastered') g.firstTry++
      g.wrong += st.wrong
      g.unsure += st.unsure
    }
  }

  struggled.sort((a, b) => b.st.wrong - a.st.wrong || b.st.unsure - a.st.unsure)
  const domains = [...groups.values()]
    .filter((g) => g.total > 0)
    .map((g) => ({ ...g, rate: g.firstTry / g.total }))
    .sort((a, b) => a.rate - b.rate || b.wrong - a.wrong)

  return { attempts, firstTry, answeredQuestions, struggled, domains }
}
