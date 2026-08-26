/**
 * Protected — SSOT 보호 경로가 승인 없이 바뀌었는지 검사한다.
 *
 * 원본: docs/harness/00-ssot.md §보호 경로와 승인
 *
 * 보호 경로의 현재 해시를 잠금 파일과 비교한다.
 *   - 다르면 실패한다. 승인되지 않은 변경이다.
 *   - 잠금 파일이 최신이면 통과한다. 사람이 승인한 상태다.
 *
 * 잠금 파일이 저장소에 커밋되므로 로컬과 CI 가 같은 기준으로 판단한다.
 * base 브랜치나 git 이력 깊이에 의존하지 않는다.
 *
 * 승인은 사람만 한다.
 *   npm run approve -- "<사유>"
 * CI 에서는 승인을 거부한다. CI 는 검사만 하고 스스로 승인하지 않는다.
 */
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '../..')
const LOCK = 'docs/harness/protected.lock'
const POLICY = 'docs/harness/00-ssot.md §보호 경로와 승인'

/** 보호 경로 — docs/harness/00-ssot.md 의 SSOT 지정 표에서 온다 */
const PROTECTED: { path: string; why: string }[] = [
  { path: 'docs/01-requirements.md', why: '재고 도메인 SSOT' },
  { path: 'docs/06-architecture.md', why: '아키텍처 SSOT' },
  { path: 'docs/harness/00-ssot.md', why: 'SSOT 지정과 정책' },
  { path: 'docs/harness/02-verification.md', why: '검증 규칙 SSOT' },
  // 규칙의 원본은 문서지만, 구현체를 몰래 지우면 게이트가 사라지므로 함께 잠근다
  { path: 'scripts/verify/', why: '검증 규칙 구현체' },
]

// ─────────────────────────── 해시

function expand(rel: string): string[] {
  const abs = path.join(ROOT, rel)
  if (!existsSync(abs)) return []
  if (!statSync(abs).isDirectory()) return [rel]
  return readdirSync(abs)
    .flatMap((name) => expand(path.join(rel, name)))
    .sort()
}

/** 보호 경로 → 파일별 해시. 디렉터리는 파일 추가·삭제까지 잡힌다 */
function fingerprint(): Map<string, string> {
  const out = new Map<string, string>()
  for (const entry of PROTECTED) {
    for (const file of expand(entry.path)) {
      const body = readFileSync(path.join(ROOT, file))
      out.set(file, createHash('sha256').update(body).digest('hex'))
    }
  }
  return out
}

const whyProtected = (file: string) =>
  PROTECTED.find((p) => file === p.path || file.startsWith(p.path))?.why ?? '보호 경로'

// ─────────────────────────── 잠금 파일

function readLock(): Map<string, string> | null {
  const abs = path.join(ROOT, LOCK)
  if (!existsSync(abs)) return null
  const out = new Map<string, string>()
  for (const line of readFileSync(abs, 'utf-8').split('\n')) {
    const t = line.trim()
    if (!t || t.startsWith('#')) continue
    const [hash, file] = t.split(/\s+/)
    if (hash && file) out.set(file, hash)
  }
  return out
}

function gitConfig(key: string): string {
  try {
    return execFileSync('git', ['config', key], { encoding: 'utf-8' }).trim()
  } catch {
    return ''
  }
}

function writeLock(current: Map<string, string>, reason: string) {
  const name = gitConfig('user.name') || '(unknown)'
  const email = gitConfig('user.email') || '(unknown)'
  const body = [
    '# SSOT 보호 경로 잠금 파일',
    '#',
    '# 이 파일을 직접 편집하지 않는다. 승인은 아래 명령으로만 한다.',
    '#   npm run approve -- "<사유>"',
    `# 정책: ${POLICY}`,
    '#',
    `# 승인자: ${name} <${email}>`,
    `# 승인 시각: ${new Date().toISOString()}`,
    `# 사유: ${reason}`,
    '',
    ...[...current.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([f, h]) => `${h}  ${f}`),
    '',
  ].join('\n')
  writeFileSync(path.join(ROOT, LOCK), body, 'utf-8')
}

// ─────────────────────────── 비교

type Diff = { changed: string[]; added: string[]; removed: string[] }

function compare(current: Map<string, string>, lock: Map<string, string>): Diff {
  const changed: string[] = []
  const added: string[] = []
  for (const [file, hash] of current) {
    const known = lock.get(file)
    if (known === undefined) added.push(file)
    else if (known !== hash) changed.push(file)
  }
  const removed = [...lock.keys()].filter((f) => !current.has(f))
  return { changed: changed.sort(), added: added.sort(), removed: removed.sort() }
}

const isClean = (d: Diff) => d.changed.length + d.added.length + d.removed.length === 0

// ─────────────────────────── 실행

const args = process.argv.slice(2)
const approving = args.includes('--approve')
const reason = args.filter((a) => a !== '--approve').join(' ').trim()
const current = fingerprint()
const lock = readLock()

if (approving) {
  // CI 는 검사만 한다. 스스로 승인하면 게이트가 아니게 된다.
  if (process.env.CI) {
    console.error('Protected: CI 에서는 승인할 수 없다. 승인은 사람이 로컬에서 한다.')
    process.exit(1)
  }
  if (!reason) {
    console.error('Protected: 승인 사유가 필요하다.\n  npm run approve -- "무엇을 왜 바꿨는지"')
    process.exit(1)
  }

  const diff = lock ? compare(current, lock) : null
  writeLock(current, reason)

  console.log(`Protected: 보호 경로 ${current.size}개를 승인했다. → ${LOCK}`)
  if (diff && !isClean(diff)) {
    for (const f of diff.changed) console.log(`  변경  ${f}`)
    for (const f of diff.added) console.log(`  추가  ${f}`)
    for (const f of diff.removed) console.log(`  삭제  ${f}`)
  } else if (diff) {
    console.log('  (해시 변화 없음 — 승인 기록만 갱신했다)')
  }
  console.log(`\n${LOCK} 을 이번 변경과 함께 커밋한다. 그래야 CI 도 같은 기준으로 본다.`)
  process.exit(0)
}

console.log('Protected — SSOT 보호 경로\n')

if (!lock) {
  console.log(`  ❌ 잠금 파일이 없다: ${LOCK}`)
  console.log(`     → npm run approve -- "최초 승인"`)
  process.exit(1)
}

const diff = compare(current, lock)

if (isClean(diff)) {
  for (const entry of PROTECTED) {
    const n = expand(entry.path).length
    console.log(`  ✅ ${entry.path.padEnd(33)} ${entry.why} (${n}개 파일)`)
  }
  console.log('\n보호 경로는 승인된 상태와 같다.')
  process.exit(0)
}

console.log('  ❌ 승인되지 않은 보호 경로 변경')
console.log(`     ${POLICY}\n`)
for (const f of diff.changed) console.log(`     변경  ${f}  — ${whyProtected(f)}`)
for (const f of diff.added) console.log(`     추가  ${f}  — ${whyProtected(f)}`)
for (const f of diff.removed) console.log(`     삭제  ${f}  — ${whyProtected(f)}`)
console.log(`
이 경로는 SSOT 다. 바꾸려면 사람의 승인이 필요하다.

  의도한 변경이면   npm run approve -- "무엇을 왜 바꿨는지"
                    그리고 ${LOCK} 을 함께 커밋한다
  의도하지 않았으면 git restore <파일> 로 되돌린다

AI 는 승인하지 않는다. 승인이 필요하면 멈추고 사람에게 요청한다 (NEEDS_HUMAN).`)
process.exit(1)
