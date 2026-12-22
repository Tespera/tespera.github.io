const origin = 'https://are.ink'
const maxQuery = 160

export function readIndex(html) {
  const body = html.match(/<script id="agent-index" type="application\/x-ndjson">([\s\S]*?)<\/script>/)?.[1]
  return parseRecords(body)
}

export function parseRecords(body) {
  if (!body?.trim()) throw Error('找不到公开索引')
  return body.trim().split(/\n+/).map(line => {
    const entry = JSON.parse(line)
    const link = new URL(entry.link, origin)
    if (link.origin !== origin || !/^\/(post\/[^/]+|memos)\/$/.test(link.pathname) ||
        link.username || link.password || link.search || link.hash ||
        !entry.title || typeof entry.content !== 'string') throw Error('索引记录不完整')
    return { ...entry, link: link.href.replaceAll('(', '%28').replaceAll(')', '%29'),
      content: entry.content.replace(/&(?:amp|lt|gt|quot|#39|#34|nbsp|hellip|lsquo|rsquo);/g, entity =>
        ({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&#34;':'"','&#39;':"'",'&nbsp;':' ','&hellip;':'…','&lsquo;':'‘','&rsquo;':'’'})[entity])
        .replace(/\s+/g, ' ').trim() }
  })
}

// 连续汉字取相邻双字，英文以完整单词匹配，避免 AI 命中 mail。
function tokens(query) {
  const terms = new Set()
  for (const word of query.toLowerCase().match(/\p{Script=Han}+|[a-z0-9]+/gu) || []) {
    if (!/\p{Script=Han}/u.test(word) || word.length === 1) terms.add(word)
    else for (let i = 1; i < word.length; i++) terms.add(word.slice(i-1, i+1))
  }
  return [...terms].slice(0, 40)
}

export function search(docs, query, limit = 5) {
  const terms = tokens(query)
  if (!terms.length) return []
  const phrase = query.toLowerCase()
  const matches = []
  const ascii = /^[a-z0-9]/
  const isWord = c => !!c && /[a-z0-9]/.test(c)
  function find(text, term) {
    let i = text.indexOf(term)
    if (!ascii.test(term) && !isWord(term.at(-1))) return i
    while (i >= 0 && ((isWord(term[0]) && isWord(text[i-1])) || (isWord(term.at(-1)) && isWord(text[i+term.length])))) i = text.indexOf(term, i+1)
    return i
  }
  for (const doc of docs) {
    const title = doc.title.toLowerCase()
    const tags = String(doc.tags || '').toLowerCase()
    const body = doc.content.toLowerCase()
    let score = 0, hits = 0, start = -1
    for (const term of terms) {
      const pos = find(body, term)
      const weight = (find(title, term) >= 0 ? 6 : 0) + (find(tags, term) >= 0 ? 3 : 0) + (pos >= 0 ? 1 : 0)
      if (!weight) continue
      if (start < 0 && pos >= 0) start = pos
      hits++
      score += weight
    }
    if (!hits || hits < terms.length * 0.25) continue
    const exact = find(body, phrase)
    if (exact >= 0) { score += 5; start = exact }
    if (find(title, phrase) >= 0) score += 12
    let offset = Math.max(0, start - 150)
    if (offset > 0) {
      const boundary = doc.content.slice(offset, start).search(/[。！？] /)
      if (boundary >= 0) offset += boundary + 2
    }
    const excerpt = (offset ? '…' : '') + doc.content.slice(offset, offset + 580) + (body.length > offset + 580 ? '…' : '')
    matches.push({ ...doc, score: score * hits / terms.length, excerpt })
  }
  return matches.sort((a,b) => b.score - a.score || b.date.localeCompare(a.date)).slice(0, limit)
}

const escape = s => s.replace(/[\\[\]*_`<>#|~]/g, '\\$&')
export function format(results) {
  if (!results.length) return '# 述尔\n\n没有匹配的内容。请尝试其他关键词，或浏览[文章归档](https://are.ink/archives/)。\n'
  const rows = results.map(({title, date, link, excerpt}, i) =>
    '## ' + (i+1) + '. [' + escape(title) + '](' + link + ')\n\n' + escape(date) + '\n\n> ' + escape(excerpt))
  return '# 述尔 · 关键词检索\n\n以下为原文摘录。引用请注明作者 Eliauk，并附原文链接。\n\n' + rows.join('\n\n') + '\n'
}


export function parameters(url) {
  const q = (url.searchParams.get('q') || '').trim().replace(/\s+/g,' ')
  const limit = url.searchParams.get('limit') ?? '5'
  if (!q || q.length > maxQuery || !tokens(q).length || !/^([1-9]|10)$/.test(limit)) return null
  return {q, limit: Number(limit)}
}
