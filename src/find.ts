// The dictionary on the page. Both functions are written into it as they stand here (see page.ts), so
// they use nothing from outside, and there is no Hangul in them: the English page has none.

declare const document: any // the page's

// also: what else the word is looked up by, not shown. spelled: its reading in the other letters.
export type Word = [reading: string, means: string, group: number, also: string, spelled?: string]
// exact: the first word is the one asked for. near: there is no such word, and these come closest.
export type Found = { words: Word[]; exact: boolean; near: boolean } | null

// Best first: the word asked for, by its meaning or its reading; each word of what was typed, itself
// or the word it is a form of (고양이가, 먹었어, running; a number is its digits); the pairings that the
// word asked for is in; what begins with the query; what has it inside. Failing all of these, what the
// query is half of (식ㄷ is on its way to 식당), and at last a word that makes up most of its beginning.
//
// Hangul is compared by the keys it is typed with (ㄱ is r, ㅏ is k), which takes syllables apart.
// TURNS are the sounds a stem ends in and what they become in its forms: 예쁘 → 예뻐, 바쁘 → 바빠,
// 빠르 → 빨라, 하 → 해, 마시 → 마셔, 되 → 돼, 춥 → 추워, 돕 → 도와, 듣 → 들어, 짓 → 지어, 살 → 사는.
// Not forms: 사과 (apple) of 사 (four), 바지 (trousers) of 바다 (the sea), 도로 (road) of ~도 (also).
export function finder(words: Word[], after: string[]): (query: string) => Found {
  const CONSONANTS = 'r R rt s sw sg e E f fr fa fq ft fx fv fg a q Q qt t T d w W c z x v g'.split(' ')
  const VOWELS = 'k o i O j p u P h hk ho hl y n nj np nl b m ml l'.split(' ')
  const TURNS: Record<string, string[]> = { m: ['j', 'k', 'f'], k: ['o'], l: ['u', 'o'], q: ['dn', 'dh'], e: ['f'], t: ['d'], f: ['s'] }
  const SUFFIXES = [['s', ''], ['es', ''], ['ies', 'y'], ['d', ''], ['ed', ''], ['ied', 'y'], ['ing', 'e'], ['ing', ''], ['ly', ''], ['ness', ''], ['iness', 'y']]

  const letters = [...CONSONANTS, ...VOWELS]
  const first = CONSONANTS.filter((x) => x.length === 1)
  const last = ['', ...CONSONANTS.filter((x) => !'EQW'.includes(x))]
  const keys = (s: string) => [...s].map((c) => {
    const n = c.charCodeAt(0) - 0xac00
    return n >= 0 && n < 11172 ? first[Math.floor(n / 588)] + VOWELS[Math.floor((n % 588) / 28)] + last[n % 28] : letters[c.charCodeAt(0) - 0x3131] ?? c
  }).join('')
  const hangul = (s: string) => /[\u3131-\ud7a3]/.test(s)
  const norm = (s: string) => s.toLowerCase().replace(/[~?\u2026]/g, '').trim().replace(/^(to|be) /, '').replace(/\s+/g, hangul(s) ? '' : ' ')
  const [particle, ending] = after.map((s) => new RegExp(`^(${keys(s)})$`))

  const index = words.map((word) => {
    const [reading, means, , also, spelled = reading] = word
    const text = `${means}; ${also}`.toLowerCase()
    const names = text.replace(/\(.*?\)/g, '').split(/[;,/\u00b7\u2014]/).map((s) => s.trim()).filter((s) => norm(s))
    return {
      word, says: [reading, spelled], own: [reading, spelled].map(norm), parts: `${reading} ${spelled}`.split(' '),
      // what is written with ~ is found, but it has no forms
      names: names.map(norm), typed: names.map((s) => (s.startsWith('~') ? s : keys(norm(s)))),
      text: ` ${text.replace(/[^a-z0-9%\uac00-\ud7a3]+/g, ' ')} `,
    }
  })
  type Entry = (typeof index)[number]

  // The words x is a form of. When loose, failing that, those that make up most of its beginning.
  const forms = (x: string, loose = false): Entry[] => {
    const typed = keys(x)
    const base = SUFFIXES.filter(([end]) => x.endsWith(end)).map(([end, instead]) => x.slice(0, -end.length) + instead)
      .flatMap((b) => [b, b.replace(/(.)\1$/, '$1')]).find((b) => b.length > 2 && index.some((e) => e.names.includes(b)))
    const verb = (k: string) => {
      const stem = k.slice(0, -2)
      if (!k.endsWith('ek') || stem.length < 2 || k === 'qkek') return false // the sea only looks like a verb
      return [stem, ...(TURNS[stem.at(-1)!] ?? []).map((t) => stem.slice(0, -1) + t)].some((s) => typed.startsWith(s) && ending.test(typed.slice(s.length)))
    }
    const covered = (e: Entry, name: string, k: string) => {
      if (name === base || verb(k)) return typed.length
      // a number takes no particle
      if (k === name || !typed.startsWith(k) || /^\d/.test(e.names[0])) return 0
      return particle.test(typed.slice(k.length)) ? typed.length : loose && name.length > 1 && k.length > typed.length * 0.4 ? k.length : 0
    }
    const list = index.map((e) => ({ e, n: Math.max(0, ...e.names.map((name, i) => covered(e, name, e.typed[i]))) }))
    const most = Math.max(1, ...list.map((x) => x.n))
    return list.filter((x) => x.n === most).map((x) => x.e)
  }

  return (query) => {
    const q = norm(query)
    if (!q) return null
    const several = /^\d+$/.test(q) ? [...q] : query.toLowerCase().split(/['\u2019](?:s|m|re|ll|ve|d)\b|[\s.,!?"\u201c\u201d]+/).filter(Boolean)
    const luyan = several.filter((x) => index.some((e) => e.own.includes(x))).length * 2 > several.length
    const sentence = ` ${several.join(' ')} `
    const each = luyan ? [] : several.map((x) => {
      const same = index.filter((e) => e.names.some((name, i) => name === x && !e.typed[i].startsWith('~')))
      return same.length ? same : forms(x)
    })
    const turn = (e: Entry) => (luyan ? Math.max(...e.says.map((s) => sentence.indexOf(` ${s} `))) : each.findIndex((list) => list.includes(e)))
    const asked = [q, ...index.filter((e) => e.names.includes(q)).flatMap((e) => e.says)]
    const inside = (text: string) => (hangul(q) ? q.length > 1 && text.includes(q) : text.includes(` ${q} `))
    const rank = (e: Entry) => {
      const name = e.names.indexOf(q)
      if (name >= 0) return name / 1000
      if (e.own.includes(q)) return 0.5
      const at = turn(e)
      if (at >= 0) return 1 + at / 1e6
      if (e.parts.some((x) => asked.includes(x))) return 2
      if ([...e.own, ...e.names].some((s) => s.startsWith(q))) return 3
      return inside(e.text) ? 4 : 5
    }
    const ranked = index.map((e) => ({ word: e.word, rank: rank(e) })).filter((x) => x.rank < 5).sort((a, b) => a.rank - b.rank)
    if (ranked.length) return { words: ranked.map((x) => x.word), exact: ranked[0].rank < (several.length > 1 ? 1 : 2), near: false }

    const typed = keys(q)
    const half = index.filter((e) => e.typed.some((k) => k.startsWith(typed)))
    const near = half.length ? [] : forms(q, true)
    return { words: [...half, ...near].map((e) => e.word), exact: false, near: near.length > 0 }
  }
}

// The search box, the classes to look through, the cards, and sentences that use what was found.
export function browse(words: Word[], groups: string[], look: ReturnType<typeof finder>, say: { near: string; none: string; more: string }): void {
  const FEW = 18
  const [box, tabs, note, cards, more, usage, use] = ['input', '.tabs', '.note', '.found', '.more', 'h3', '.use'].map((s) => document.querySelector(`#dict ${s}`))
  const plain = (s: string) => ` ${s.toLowerCase().replace(/[\s.,!?"\u201c\u201d]+/g, ' ').trim()} `
  const sentences = [...document.querySelectorAll('.ex:not(.hero) .s')].map((s) => ({ s, text: ` ${[...s.querySelectorAll('.w b')].map((b) => b.textContent).join(' ')} `, means: plain(s.querySelector('p').textContent) }))
  const known = new Map(words.map((w) => [w[0], w]))
  const brief = (reading: string) => known.get(reading)![1].split(/[;,(\u2014]/)[0].trim()
  // Colored as elsewhere on the page: grammar words, and the head that names the class of a longer word.
  const script = (reading: string) => reading.split(' ').map((w) => (known.get(w)![2] === groups.length - 1 ? `<span class="g">${w}</span>` : w.replace(/^([\uac00-\ud7a3]|[bdgjn][aeu])(?=[\uac00-\ud7a3]|[^aeiou]+[aeiou])/, '<span class="h">$1</span>'))).join(' ')
  let group = 0
  const show = (limit = FEW) => {
    const found = look(box.value)
    const list = found ? found.words : words.filter((w) => w[2] === group)
    const card = ([reading, means, g]: Word) => {
      const small = reading.includes(' ') ? reading.split(' ').map(brief).join(' + ') : found ? groups[g] : ''
      return `<button type="button"><span class="ly" aria-hidden="true">${script(reading)}</span><b>${reading}</b><span>${means}</span><small>${small}</small></button>`
    }
    const q = plain(box.value)
    const said = found && q.length > 3 ? sentences.filter((x) => x.means.includes(/[a-z]/.test(q) ? q : q.trim())) : []
    const uses = [...new Set([...said, ...(found?.exact || found?.near ? sentences.filter((x) => x.text.includes(` ${list[0][0]} `)) : [])])].slice(0, 2)
    ;[...tabs.children].forEach((tab, i) => tab.setAttribute('aria-pressed', String(!found && i === group)))
    note.textContent = found?.near ? say.near : list.length || uses.length ? '' : say.none
    cards.innerHTML = list.slice(0, limit).map(card).join('')
    more.hidden = list.length <= limit
    more.textContent = say.more.replace('#', String(list.length - limit))
    use.replaceChildren(...uses.map((x) => x.s.cloneNode(true)))
    usage.hidden = !uses.length
  }
  box.addEventListener('input', () => show())
  more.addEventListener('click', () => show(Infinity))
  tabs.addEventListener('click', (e: any) => {
    if (e.target === tabs) return
    group = [...tabs.children].indexOf(e.target)
    box.value = ''
    show()
  })
  cards.addEventListener('click', (e: any) => {
    const chosen = e.target.closest('button')
    if (!chosen) return
    box.value = chosen.querySelector('b').textContent
    show()
    box.scrollIntoView({ block: 'nearest' })
  })
  show()
}
