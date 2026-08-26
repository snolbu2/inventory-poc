<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

---

# 이 저장소에서 일하는 방법

## 읽는 방식

**작업 시작 시 문서를 전부 읽지 않는다.** 아래 라우팅 표에서 지금 질문에 해당하는 줄을 찾아
그 문서의 **해당 절만** 읽는다.

- 라우팅된 절로 판단이 되면 **거기서 멈춘다.** 확인 삼아 다른 문서를 더 읽지 않는다.
- 판단이 안 될 때만 아래 `탐색 넓히기`를 한 단계씩 따른다.
- 절만 읽으려면 먼저 제목을 뽑는다: `grep -nE '^#{1,3} ' <파일>`

## 라우팅

| 질문의 종류 | 읽을 것 |
| --- | --- |
| 이 작업의 범위·완료 조건은 무엇인가 | 해당 **GitHub Issue** |
| 재고를 무엇으로 세나 · 거점 · 기능 F1~F11 · **사유 코드** · 비기능 · 범위 제외 · 완료 기준 | `docs/01-requirements.md` 해당 절 |
| 스택·설치 버전 · 폴더 구조 · 데이터 모델 · **재고 변경 경로** · FEFO/LEFO · 정산 역산 · 취소 · 인증 · 시드 · 동시성 | `docs/06-architecture.md` 해당 절 |
| 왜 이렇게 동작해야 하나 (설계 원칙 P1~P12) | `docs/03-scenarios.md` §6 |
| 할 일 카드 판정 기준 · 소진율 계산식 | `docs/04-engagement.md` E2 / E3 |
| 화면 · 컴포넌트 · 색상 토큰 · 인터랙션 · 접근성 | `docs/05-design.md` |
| 무엇을 통과하면 끝인가 · 검사 목록 · 단계 · 새 검사 추가 · 실패 시 볼 곳 | `docs/harness/02-verification.md` 해당 절 — `scripts/verify/` 는 그 구현체다 |
| 어떻게 실행·시드·리셋하나 | `README.md` §명령어 |
| Next.js 16 / Prisma 7 API가 왜 다른가 | `node_modules/next/dist/docs/` · `docs/HANDOVER.md` §4 알아둘 함정 |
| 지금 어디까지 구현됐나 | `docs/HANDOVER.md` §1 — **일부 낡음.** 참고만 하고 판단 근거로 쓰지 않는다 |

어느 줄에도 해당하지 않으면 `docs/harness/00-ssot.md`를 읽는다. 원본 지정과 충돌 규칙이 거기 있다.

## 탐색 넓히기

라우팅된 절에 답이 **없을 때만**, 이 순서로 한 단계씩 넓힌다. 한 단계에서 답이 나오면 멈춘다.

1. 같은 문서의 다른 절 — 제목만 훑어 관련 절을 고른다
2. `docs/harness/00-ssot.md` — `임시 예외` 표에 그 주제가 있는지 확인한다
3. 라우팅 표의 다른 줄 중 인접한 것
4. 코드 (`src/`, `prisma/`) — **구현 확인용이다. 판단 근거로 쓰지 않는다**
5. 여기까지 없으면 **미정**이다. 추측해서 채우지 않고, 무엇을 정해야 하는지 보고한다

## 지켜야 할 것

- **코드는 SSOT의 구현체다.** 원본과 다르면 코드를 고친다.
  예외 하나 — `docs/06-architecture.md` §1 `실제 설치 버전` 표는 `package.json`이 우선한다.
- **작업 범위는 Issue가 정한다.** 범위가 늘면 Issue를 고치거나 새로 만든다. PR 설명에 몰아넣지 않는다.
- **원본을 고치는 변경은 커밋 메시지에 명시한다.**
- **보호 경로는 승인 없이 바꿀 수 없다.** `docs/01-requirements.md` · `docs/06-architecture.md`
  · `docs/harness/00-ssot.md` · `docs/harness/02-verification.md` · `scripts/verify/` 가 대상이다. 바꿔야 하는 작업을 만나면
  직접 승인하지 않고 멈춰 `NEEDS_HUMAN` 을 선언한다. 승인은 사람이 `npm run approve` 로 한다.
  절차는 `docs/harness/00-ssot.md` §보호 경로와 승인
- **충돌이 나면 자신의 판단대로 행동하지 않는다.**
  - 참고 문서·구현 ↔ SSOT → SSOT를 따르고 반대쪽을 고친다
  - Issue ↔ SSOT, SSOT ↔ SSOT → **`NEEDS_HUMAN`을 선언하고 멈춘다.** 추정·절충·우회하지 않는다
  - 자세한 절차는 `docs/harness/00-ssot.md` §충돌 처리
- **이 파일은 SSOT가 아니다.** 라우팅 표일 뿐이므로 도메인·아키텍처 규칙을 여기에 적지 않는다.
  규칙이 바뀌면 원본 문서를 고치고, 이 파일은 가리키는 곳만 고친다.
