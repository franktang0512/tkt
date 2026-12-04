// 讀本目錄：每個科目分成幾章，每章對應題庫裡的一個「領域」(domain)
// 章節內容是同資料夾的 Markdown：notes/<科目 slug>/<章節 slug>.md

const files = import.meta.glob('./**/*.md', { query: '?raw', import: 'default', eager: true })

export const SUBJECTS = [
  {
    slug: 'chinese',
    subject: '國語文能力測驗',
    intro: '全類科共同科目。100 分鐘：選擇題 25 題（50 分）、綜合題 4 題（20 分）、寫作 1 題（30 分）。選擇題幾乎都是閱讀題組。',
    chapters: [
      { slug: 'reading', title: '閱讀理解', domain: '閱讀理解' },
      { slug: 'characters', title: '字音、字形、字義與成語', domain: '字音字形字義' },
      { slug: 'rhetoric', title: '修辭', domain: '修辭' },
      { slug: 'culture', title: '文化常識與應用文', domain: '文化常識與應用文' },
      { slug: 'writing', title: '綜合題與寫作', domain: null },
    ],
  },
  {
    slug: 'philosophy',
    subject: '教育理念與實務',
    intro: '80 分鐘：選擇題 25 題（50 分）、非選擇題與綜合題（50 分）。範圍是教育哲學、教育社會學、教育法規政策與學校行政。',
    chapters: [
      { slug: 'philosophy', title: '教育哲學與中西教育思想', domain: '教育哲學' },
      { slug: 'sociology', title: '教育社會學', domain: '教育社會學' },
      { slug: 'law', title: '教育法規與政策', domain: '教育法規與政策' },
      { slug: 'admin', title: '學校行政與領導', domain: '學校行政與領導' },
    ],
  },
  {
    slug: 'development',
    subject: '學習者發展與適性輔導',
    intro: '80 分鐘：選擇題 25 題（50 分）、非選擇題與綜合題（50 分）。範圍是發展心理學、教育心理學、輔導、班級經營與特殊教育，以情境題為主。',
    chapters: [
      { slug: 'development', title: '發展心理學', domain: '發展心理學' },
      { slug: 'psychology', title: '教育心理學：學習與動機', domain: '教育心理學' },
      { slug: 'counseling', title: '輔導原理與技術', domain: '輔導原理與技術' },
      { slug: 'classroom', title: '班級經營', domain: '班級經營' },
      { slug: 'special', title: '特殊教育', domain: '特殊教育' },
      { slug: 'law', title: '輔導法規與制度', domain: '輔導法規與制度' },
    ],
  },
  {
    slug: 'curriculum',
    subject: '課程教學與評量',
    intro: '80 分鐘：選擇題 25 題（50 分）、非選擇題與綜合題（50 分）。範圍是課程理論、教學方法、學習評量與 108 課綱。',
    chapters: [
      { slug: 'curriculum', title: '課程理論與設計', domain: '課程理論與設計' },
      { slug: 'teaching', title: '教學原理與方法', domain: '教學原理與方法' },
      { slug: 'assessment', title: '學習評量', domain: '學習評量' },
      { slug: 'policy', title: '108 課綱與教育政策', domain: '課綱與教育政策' },
    ],
  },
]

export function getSubject(slug) {
  return SUBJECTS.find((s) => s.slug === slug) || null
}

export function getChapter(subjectSlug, chapterSlug) {
  const subject = getSubject(subjectSlug)
  if (!subject) return null
  const index = subject.chapters.findIndex((c) => c.slug === chapterSlug)
  if (index < 0) return null
  return {
    subject,
    chapter: subject.chapters[index],
    prev: subject.chapters[index - 1] || null,
    next: subject.chapters[index + 1] || null,
    content: files[`./${subject.slug}/${chapterSlug}.md`] || '',
  }
}

/** 依題目的科目與領域找到對應章節（找不到回傳 null） */
/** 從讀本按「練習這章的題目」時，一輪抽幾題 */
export const PRACTICE_LIMIT = 20

export function findChapterFor(subjectName, domain) {
  const subject = SUBJECTS.find((s) => s.subject === subjectName)
  const chapter = subject?.chapters.find((c) => c.domain === domain)
  if (chapter) return getChapter(subject.slug, chapter.slug)
  // 舊制考卷會跨科出題，找不到就到其他科目找同名領域
  for (const s of SUBJECTS) {
    const c = s.chapters.find((c) => c.domain === domain)
    if (c) return getChapter(s.slug, c.slug)
  }
  return null
}
