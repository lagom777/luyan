// README.md, its pictures and GRAMMAR.md are made here. The texts come from the templates next to this file, so their Luyan
// examples are composed from the word tables instead of typed by hand:
//   {{sa 나 di 먹다}}   → the sentence (grammar words by letters, roots by meaning)
//   {{>sa 나 di 먹다}}  → the sentence with a line of glosses under it
//   {{~sa 나 di 먹다}}  → the sentence in letters (sa mel di meng)
//   {{^자연}}           → the head of a class of words
//   {{#뜻말}}           → a number measured in src/measure.ts
// Run `node tools/doc.ts` after changing the vocabulary; a test checks the files are in step.

import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { HEADS, ROOT, compose } from '../src/words.ts'
import { toHangul, toRoman } from '../src/phonology.ts'
import { parse } from '../src/parser.ts'
import { interlinear } from '../src/render.ts'
import { numbers } from '../src/measure.ts'
import { letterPicture, sentencePicture } from '../src/picture.ts'

export const DOCS = ['README.md', 'GRAMMAR.md']

export function renderDoc(name: string): string {
  const template = readFileSync(join(ROOT, 'tools', name.replace(/\.md$/, '.tpl.md')), 'utf8')
  return template.replace(/\{\{([>~#^]?)([^}]+)\}\}/g, (_, form, spec) => {
    if (form === '#') {
      const n = numbers()[spec]
      if (n === undefined) throw new Error(`${spec}: 재지 않은 수`)
      return n
    }
    if (form === '^') return toHangul(HEADS[spec])
    const text = compose(spec.trim())
    if (form === '~') return toRoman(text)
    if (!form) return text
    const p = parse(text)
    if (p.problems.length) throw new Error(`${text}: ${p.problems[0].message}`)
    return interlinear(p.toks)
  })
}

export const PICTURES: Record<string, () => string> = {
  '그림/문장.svg': () => sentencePicture([
    [compose('ka 너 ta 믿다 ya 정보 we 그AI di 보여_주다'), 'AI가 보여 준 정보를 믿어?'],
    [compose('sa 나 ta 믿다 pu 나 di 확인하다 ya 이것'), '(직접 알아서 하는 말) 내가 확인했으니까 믿어.'],
  ]),
  '그림/글자.svg': letterPicture,
}

if (process.argv[1]?.endsWith('doc.ts')) {
  for (const name of DOCS) writeFileSync(join(ROOT, name), renderDoc(name))
  for (const [name, make] of Object.entries(PICTURES)) writeFileSync(join(ROOT, name), make())
}
