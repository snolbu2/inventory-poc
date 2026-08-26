/**
 * Architecture Check — 재고 변경이 applyMovement() 를 거치는지 검사한다.
 *
 * 원본: docs/06-architecture.md
 *   §2  "재고 수량을 바꾸는 코드는 lib/stock.ts 의 applyMovement() 한 곳에만 존재한다"
 *   §4.1 "반드시 prisma.$transaction() 안에서 호출한다"
 *        "화면·액션 코드는 절대 lot.update 를 직접 하지 않는다"
 *
 * 타입으로는 막을 수 없어서 이 검사가 필요하다.
 * applyMovement(tx: Prisma.TransactionClient) 인데 PrismaClient 가 구조적으로
 * TransactionClient 에 할당 가능하므로, applyMovement(db, …) 가 tsc 를 통과한다.
 *
 * 위반이 있으면 exit 1.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '../..')

/** 재고 증감의 유일한 통로 */
const STOCK = 'src/lib/stock.ts'

/** 트랜잭션 클라이언트로 인정하는 인자 이름 */
const TX_ARGS = ['tx', 't']

const MUTATIONS = 'update|updateMany|upsert|create|createMany|delete|deleteMany'

type Violation = { file: string; line: number; text: string }
type Rule = {
  title: string
  doc: string
  /** 검사 대상 */
  scope: string[]
  /** 이 규칙에서 면제되는 파일 */
  exempt: string[]
  hint: string
  find: (src: string) => { index: number; text: string }[]
}

// ─────────────────────────── 파일 수집

function walk(rel: string): string[] {
  const abs = path.join(ROOT, rel)
  if (!statSync(abs).isDirectory()) return [rel]
  return readdirSync(abs).flatMap((name) => {
    const child = path.join(rel, name)
    // 생성물은 우리 코드가 아니다
    if (child === path.join('src', 'generated')) return []
    return walk(child)
  })
}

function sources(scope: string[]): string[] {
  return scope
    .flatMap(walk)
    .filter((f) => f.endsWith('.ts') || f.endsWith('.tsx'))
    .sort()
}

/**
 * 주석을 같은 길이의 공백으로 바꾼다.
 * 문자 위치가 보존되므로 줄 번호 계산이 어긋나지 않는다.
 * (문서가 규칙을 설명하며 lot.update 를 언급하는 것을 위반으로 잡지 않기 위함)
 */
function stripComments(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, (m) => m.replace(/[^\n]/g, ' '))
}

const lineOf = (src: string, index: number) => src.slice(0, index).split('\n').length

function scan(src: string, re: RegExp, keep?: (m: RegExpExecArray) => boolean) {
  const out: { index: number; text: string }[] = []
  for (const m of src.matchAll(re)) {
    if (keep && !keep(m as RegExpExecArray)) continue
    out.push({ index: m.index, text: m[0].replace(/\s+/g, ' ') })
  }
  return out
}

// ─────────────────────────── 규칙

const RULES: Rule[] = [
  {
    title: 'Lot 수량 변경은 applyMovement() 안에만 존재한다',
    doc: 'docs/06-architecture.md §2 · §4.1',
    scope: ['src'],
    exempt: [STOCK],
    hint: `재고를 바꾸려면 ${STOCK} 의 applyMovement() 를 부른다. lot 을 직접 쓰지 않는다.`,
    find: (src) => scan(src, new RegExp(String.raw`\.lot\.(?:${MUTATIONS})\b`, 'g')),
  },
  {
    title: 'Movement 기록도 applyMovement() 안에만 존재한다',
    doc: 'docs/06-architecture.md §4.1',
    scope: ['src'],
    exempt: [STOCK],
    hint: '원장만 따로 쓰면 Lot 과 어긋난다. applyMovement() 가 둘을 함께 기록한다.',
    find: (src) => scan(src, new RegExp(String.raw`\.movement\.(?:${MUTATIONS})\b`, 'g')),
  },
  {
    title: 'applyMovement() 는 트랜잭션 클라이언트로 호출한다',
    doc: 'docs/06-architecture.md §4.1',
    scope: ['src', 'prisma/seed.ts'],
    exempt: [STOCK],
    hint: `Lot 갱신과 Movement 기록이 원자적이어야 한다. db.$transaction((${TX_ARGS[0]}) => …) 안에서 부른다.`,
    find: (src) =>
      scan(
        src,
        /\b(?:applyMovement|reverseMovement)\s*\(\s*([A-Za-z_$][\w$]*)/g,
        (m) => !TX_ARGS.includes(m[1])
      ),
  },
]

// ─────────────────────────── 실행

let failed = 0
console.log('Architecture Check — 재고 변경 경로\n')

for (const rule of RULES) {
  const violations: Violation[] = []

  for (const file of sources(rule.scope)) {
    if (rule.exempt.includes(file)) continue
    const src = stripComments(readFileSync(path.join(ROOT, file), 'utf-8'))
    for (const hit of rule.find(src)) {
      violations.push({ file, line: lineOf(src, hit.index), text: hit.text })
    }
  }

  if (violations.length === 0) {
    console.log(`  ✅ ${rule.title}`)
    continue
  }

  failed += violations.length
  console.log(`  ❌ ${rule.title}`)
  console.log(`     ${rule.doc}`)
  for (const v of violations) console.log(`     ${v.file}:${v.line}  ${v.text}`)
  console.log(`     → ${rule.hint}`)
}

if (failed > 0) {
  console.log(`\n위반 ${failed}건. 원본은 docs/06-architecture.md 다.`)
  process.exit(1)
}

console.log('\n재고 변경은 전부 applyMovement() 를 거친다.')
