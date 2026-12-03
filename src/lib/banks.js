// 題庫載入與驗證
// 內建題庫：src/banks/*.json（打包時一起放進網站）
// 匯入題庫：使用者在網頁上選的 JSON 檔（只存在記憶體，關掉就沒了）

const builtinModules = import.meta.glob('../banks/*.json', { eager: true, import: 'default' })

export const LETTERS = 'ABCDEF'

export function loadBuiltinBanks() {
  const banks = []
  for (const [path, raw] of Object.entries(builtinModules)) {
    const { bank, errors } = normalizeBank(raw, path.split('/').pop())
    if (errors.length) console.warn(`題庫 ${path} 有問題：`, errors)
    if (bank) banks.push({ ...bank, builtin: true })
  }
  return sortBanks(banks)
}

export function sortBanks(banks) {
  return banks.slice().sort((a, b) =>
    a.subject.localeCompare(b.subject, 'zh-Hant') || (b.year || 0) - (a.year || 0) || a.title.localeCompare(b.title, 'zh-Hant'))
}

/** 把答案（"B"、"AB"、"A,C"、["A","C"]）轉成選項索引陣列 */
export function parseAnswer(answer, optionCount) {
  const raw = Array.isArray(answer) ? answer.join('') : String(answer ?? '')
  const out = []
  for (const ch of raw.toUpperCase()) {
    const i = LETTERS.indexOf(ch)
    if (i >= 0 && i < optionCount && !out.includes(i)) out.push(i)
  }
  return out
}

/**
 * 驗證並整理一份題庫。接受兩種格式：
 * 1. 完整題庫物件 { title, subject, questions: [...] }
 * 2. 直接是題目陣列 [...]
 * 回傳 { bank, errors }；bank 為 null 代表整份不能用。
 */
export function normalizeBank(raw, fileName = '匯入題庫') {
  const errors = []
  if (Array.isArray(raw)) raw = { questions: raw }
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.questions)) {
    return { bank: null, errors: ['找不到 questions 陣列，請確認 JSON 格式'] }
  }

  const baseName = String(fileName).replace(/\.json$/i, '')
  const id = String(raw.id || baseName)
  const subject = String(raw.subject || '未分類科目')
  const title = String(raw.title || baseName)
  const passages = raw.passages && typeof raw.passages === 'object' ? raw.passages : {}

  const questions = []
  raw.questions.forEach((q, i) => {
    const label = `第 ${i + 1} 題`
    if (!q || typeof q !== 'object') return errors.push(`${label}：不是物件`)
    const stem = String(q.stem ?? q.question ?? '').trim()
    const options = Array.isArray(q.options) ? q.options.map((o) => String(o)) : []
    if (!stem) return errors.push(`${label}：缺少題目文字 stem`)
    if (options.length < 2 || options.length > LETTERS.length) {
      return errors.push(`${label}：選項 options 需要 2～${LETTERS.length} 個`)
    }
    const answers = parseAnswer(q.answer, options.length)
    if (!answers.length) return errors.push(`${label}：答案 answer 無效（應為 A、B、C… 這類字母）`)

    let passage = ''
    if (q.passage) passage = passages[q.passage] ?? String(q.passage)

    questions.push({
      uid: `${id}::${q.id ?? i + 1}`,
      bankId: id,
      bankTitle: title,
      subject: String(q.subject || subject),
      year: q.year ?? raw.year ?? null,
      no: q.no ?? i + 1,
      domain: String(q.domain || '未分類'),
      topic: String(q.topic || ''),
      passage,
      stem,
      options,
      answers,
      explanation: String(q.explanation || ''),
      fixedOrder: Boolean(q.fixedOrder),
    })
  })

  if (!questions.length) return { bank: null, errors: errors.length ? errors : ['題庫沒有任何題目'] }
  return {
    bank: { id, title, subject, year: raw.year ?? null, source: String(raw.source || ''), questions },
    errors,
  }
}

export const SAMPLE_BANK = {
  id: 'my-bank-01',
  title: '我的自訂題庫',
  subject: '教育理念與實務',
  year: 116,
  source: '自己出的題目',
  passages: {
    p1: '（可選）閱讀測驗的文章放這裡，多題可以共用同一篇。',
  },
  questions: [
    {
      id: '01',
      domain: '教育哲學',
      topic: '孟子四端',
      stem: '「惻隱之心」是孟子四端中哪一德的開端？',
      options: ['仁', '義', '禮', '智'],
      answer: 'A',
      explanation: '惻隱之心，仁之端也；羞惡之心，義之端也；辭讓之心，禮之端也；是非之心，智之端也。',
    },
    {
      id: '02',
      domain: '閱讀理解',
      topic: '文章主旨',
      passage: 'p1',
      stem: '這題會連同上面的文章一起顯示。',
      options: ['選項一', '選項二', '選項三', '選項四'],
      answer: 'C',
      explanation: '詳解寫這裡。',
    },
  ],
}
