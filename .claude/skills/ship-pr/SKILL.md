---
name: ship-pr
description: 바꾼 내용을 새 브랜치에 커밋·푸시하고 PR을 연다. check는 PR·CI 확인, cleanup은 병합 뒤 기본 브랜치로 돌아가 브랜치 정리. 이 저장소의 Windows·Git Bash 함정(실행 권한, 경로 변환, 추적 브랜치)을 피해서 처리한다.
disable-model-invocation: true
argument-hint: "[바꾼 내용 요약] | check | cleanup"
---

# PR 흐름: 올리기 → 확인 → 정리

요청: $ARGUMENTS

- 요약이 오거나 비어 있으면 **1. 올리기**, `check`면 **2. 확인**, `cleanup`이면 **3. 정리**.
- **병합은 하지 않는다.** 병합 버튼은 사용자가 CI ✅를 보고 직접 누른다.
- 도우미: `node .claude/skills/ship-pr/scripts/pr.js <명령>` (저장소 루트에서)

## 1. 올리기
1. `git status --short`로 바뀐 파일을 보고, 이번 PR에 넣을 파일을 사용자에게 확인한다. 상관없는 파일은 넣지 않는다.
2. 기본 브랜치는 `git symbolic-ref --short refs/remotes/origin/HEAD`에서 읽는다. 기본 브랜치에 있으면 `claude/<짧은-영문-이름>` 브랜치를 새로 만든다. 기본 브랜치에 직접 커밋·푸시하지 않는다.
   - 다른 원격 브랜치(예: Dependabot)에서 시작했으면 `git branch --unset-upstream`으로 추적을 풀어, 남의 브랜치로 푸시되지 않게 한다.
3. 커밋
   - 넣을 파일만 `git add` 한 뒤 **파일을 지정하지 않고** `git commit` 한다. 이 PC(`core.filemode=false`)에서 `git commit -- <파일>`로 커밋하면 `git update-index --chmod=+x`로 붙인 실행 권한이 사라진다.
   - 이미 스테이징된 다른 파일이 있으면 `git restore --staged`로 잠깐 빼고, 커밋 뒤 다시 add 한다. 전후 `git ls-files -s <파일>`이 같은지 확인한다.
   - 셸 스크립트(`.githooks/*`, `gradlew`)를 새로 넣으면 `git update-index --chmod=+x`.
   - 메시지는 영어(저장소 관례), 마지막에 Co-Authored-By 트레일러.
   - pre-commit이 막으면 고치고 다시 커밋한다. `--no-verify`는 쓰지 않는다.
4. `git push -u origin <브랜치>` 뒤 `git ls-remote`로 원격 커밋이 로컬과 같은지 확인한다.
5. PR 제목·설명은 한국어로: 요약 / 변경 / 확인한 것 / 참고, 마지막 줄 `🤖 Generated with [Claude Code](https://claude.com/claude-code)`. 설명은 임시 폴더의 파일로 저장한다.
6. `node .claude/skills/ship-pr/scripts/pr.js open <브랜치> "<제목>" <설명파일>`
   - gh에 로그인돼 있으면 바로 PR을 만들고, 아니면 미리 채운 PR 페이지를 기본 브라우저로 연다.
   - Git Bash에서는 `MSYS_NO_PATHCONV=1`을 앞에 붙여 실행한다. 제목이 `/`로 시작하면 Git Bash가 경로로 착각해 `C:/Program Files/Git/...`로 바꿔 버린다.
7. 사용자에게 CI ✅를 확인한 뒤 병합하라고 안내한다.

## 2. 확인 (`check`)
`node .claude/skills/ship-pr/scripts/pr.js status <브랜치 또는 PR 번호> [설명파일] ["<제목>"]`
- PR 상태, 제목·설명 일치 여부, CI 작업별 결과·시간, 병합 가능 여부, 올라간 파일(APK 등)을 보여 준다.
- CI가 진행 중이면 결과를 지어내지 않고 진행 중이라고 알린다. 반복 조회(폴링)하지 않고, 사용자가 다시 요청하면 한 번 더 본다.
- 실패하면 `status`가 보여 주는 실패 로그 끝부분(gh 로그인 시)으로 원인을 찾는다. 더 필요하면 `gh run view <실행 번호> --log-failed`로 전체를 보거나, 해당 브랜치를 `git worktree add`로 임시 폴더에 꺼내 같은 명령을 로컬에서 재현한다.

## 3. 정리 (`cleanup`)
1. `pr.js status`로 PR이 **병합됐는지** 확인한다. 병합 전이면 멈춘다.
2. `git fetch origin` 뒤, 추적 파일에 변경이 없고 PR 브랜치가 `origin/<기본>`에 포함됐는지 확인한다.
3. `git branch -f <기본> origin/<기본>` → `git switch <기본>` (빨리 감기라 파일은 바뀌지 않는다).
4. `git branch -d <브랜치>` (병합 안 된 브랜치는 git이 거부한다) → `git push origin --delete <브랜치>`.
5. 병합 커밋의 CI 결과를 보여 주고, PR 페이지의 Restore branch로 되살릴 수 있다고 알린다.
6. 이 PR과 상관없는 브랜치(다른 작업 브랜치, Dependabot 브랜치)는 지우지 않는다.

## Git Bash 주의
- `git show <rev>:<경로>`에서 경로가 `.`으로 시작하면 Git Bash가 경로로 오해해 바꾼다. `MSYS_NO_PATHCONV=1`을 붙인다.
- Node에서 `/tmp`는 `C:\tmp`로 해석된다. 임시 파일은 `os.tmpdir()`이나 Windows 경로를 쓴다.
- 줄바꿈 확인에 `grep -c $'\r'`을 쓰지 않는다(Git Bash에서는 모든 줄이 걸린다). `git ls-files --eol`을 쓴다.
