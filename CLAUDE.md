# 단계 안내 (Munez)

특수교육용 앱. 학생이 활동(예: 손 씻기)을 한 단계씩 그림(이모지)·짧은 글·음성으로 안내받으며 따라 한다. 교사는 "교사" 버튼(활동 중에는 길게 누르기)으로 활동·보기·소리 설정을 바꾼다. 인터넷 없이 동작하고, 데이터는 기기 안(localStorage)에만 저장한다.

## 개발 중단 (2026-12-01)
- **이 앱은 더 개발하지 않는다.** 학생용 활동 안내 앱(`C:\Users\Do\StudioProjects\samsung-glasses-starter`, GitHub `dodeh1031/samsung-glasses-starter`)이 이 앱의 기능(단계 음성 안내, 고대비, 큰 글자, 말하기 속도, 타이머, 칭찬, 내보내기·가져오기 등)을 모두 포함한 상위 앱이라, 앞으로는 그 앱과 교사용 IEP 기록 앱(`iep-observation-app`)만 진행한다.
- 이 저장소에는 다른 작업 브랜치(`claude/sleepy-carson-xnqt4y` imyong-coach, `claude/wizardly-darwin-b1i95e` 임용 자료 PDF)가 있어 보관(archive)하지 않는다.
- 임용 2차 AI 코치(imyong-coach)는 2026-12-05에 독립 저장소 `dodeh1031/imyong-coach`(공개, 기본 브랜치 `main`)로 옮겼다. 앞으로 코치는 거기서 고친다. 예전 `claude/sleepy-carson-xnqt4y` 브랜치에는 새 주소를 쓰는 판(`cafba3f`)을 마지막으로 올려, 예전 주소에서 ZIP으로 받은 폴더가 `업데이트.bat` 한 번으로 새 주소로 넘어가게 했다. **이 브랜치는 지우거나 이름을 바꾸지 않고, 이 저장소도 비공개로 바꾸지 않는다**(아직 넘어가지 않은 예전 폴더가 이 주소로 새 버전을 확인한다).
- Dependabot은 껐다(`.github/dependabot.yml` 삭제). CI와 Claude 훅은 그대로 둔다.
- 아래 내용은 중단 전 기록이다.

## 현재 방향 (2026-12-01 결정)
- **배포하지 않고 사용자 혼자 쓴다.** 쓰면서 점차 범위를 넓힌다.
- 폰 설치는 **이 PC의 Android Studio에서 USB로 Run** 하는 방식 하나로만 한다. GitHub CI의 디버그 APK는 서명 키가 달라 덮어 설치가 안 되고, 지우고 다시 깔면 앱 안의 활동이 사라진다.
- 활동 백업은 교사 설정의 **내보내기**(`단계안내-활동.json`)로 한다.

## 범위를 넓힐 때 할 일 (4번 외에는 아직 하지 않음)
1. **다른 사람에게 처음 주기 전에 서명 키(키스토어)를 만든다.** 이후 모든 업데이트에 같은 키가 필요하다. 키 파일·비밀번호는 git에 올리지 않는다(`keystore.properties` 등을 .gitignore에).
2. 학교 기기 몇 대: 서명된 릴리스 APK (`/release-apk`).
3. Play 스토어: `targetSdk` 36 이상 필수(2026-08-31부터, 지금은 35), AAB(`bundleRelease`), 개발자 계정, 개인정보처리방침, 데이터 보안 양식, 아동 대상이면 가족 정책.
4. ✅ 완료(2026-12-03, [PR #18](https://github.com/dodeh1031/Munez/pull/18)) — Lint 경고 정리: `allowBackup` → `dataExtractionRules`(백업 안 함 유지), `mipmap-anydpi-v26` → `mipmap-anydpi`, 적응형 아이콘에 `<monochrome>` 추가.
5. 웹 공개(예: GitHub Pages)는 저장소가 공개라 주소를 아는 누구나 열 수 있다는 점을 먼저 확인한다.

## 구조
- `index.html`: 앱 전체(HTML·CSS·JS 한 파일, 즉시 실행 함수 안). 활동 데이터 형식은 `DEFAULT_ACTIVITY`, 내보내기 형식은 `{ app: "voice-steps", version: 1, activities }`.
- `sw.js`, `manifest.webmanifest`, 아이콘: 웹(PWA)용. 서비스 워커는 네트워크 우선.
- `android/`: Kotlin WebView 앱(`kr.special.stepguide`, AGP 9.5 / Gradle 9.9 / Kotlin 2.4). `WebViewAssetLoader`로 `https://appassets.androidplatform.net/web/index.html`을 연다. 음성은 `NativeTTS` 브리지(기기 TTS). 웹 파일은 빌드 때 `SyncWebAssets` 작업이 assets/web으로 복사한다(`sw.js`는 복사하지 않음).
- 앱 안에서만 다른 동작: `IN_APP`(주소가 `appassets.androidplatform.net`)이면 서비스 워커 등록과 음성 명령을 건너뛴다(마이크 권한 없음).

## 작업 흐름
- 변경은 `/ship-pr` 스킬로: 새 브랜치 → 커밋 → 푸시 → PR → `/ship-pr check` → 사용자가 직접 병합 → `/ship-pr cleanup`. 기본 브랜치(`origin/HEAD`, 지금은 `claude/admiring-keller-w58yk5`)에 직접 커밋·푸시하지 않는다. Claude는 병합하지 않는다.
- 사용자는 **바꿀 파일과 내용을 먼저 보고 승인한 뒤** 적용하기를 원한다. 응답은 한국어로.
- 자동 검사: Claude 훅(빌드 복사본 편집 차단, 문법, ESLint, 안드로이드 컴파일·Lint, 세션 시작 준비 확인), pre-commit(스테이징된 웹 파일 ESLint), GitHub Actions CI(웹 ESLint, 안드로이드 Lint·디버그 APK). Dependabot(npm·Gradle 매주, Actions 매달)은 개발 중단과 함께 껐다.
- 스킬: `/ship-pr`, `/new-activity`, `/release-apk`, `webview-check`. MCP: 교육과정(초·중등), Chrome DevTools, 접근성 검사(axe-core).
- GitHub의 `claude/sleepy-carson-xnqt4y`(예전 imyong-coach, 지금은 `dodeh1031/imyong-coach` — 위 '개발 중단' 참고), `claude/wizardly-darwin-b1i95e`(임용 자료 PDF)는 이 앱과 상관없는 작업 브랜치다. 지우지 않는다.

## 이 PC에서 알아 둘 것
- 안드로이드 빌드는 `android/.gradle/config.properties`의 `java.home`(JDK 21)을 `JAVA_HOME`으로 쓰고, `gradlew.bat`은 절대 경로로 부른다.
- Windows(`core.filemode=false`)에서 `git commit -- <파일>`로 커밋하면 실행 권한이 사라진다. 파일을 지정하지 않고 커밋한다(`gradlew`, `.githooks/pre-commit`은 755).
- Git Bash: `git show <rev>:.<경로>`에는 `MSYS_NO_PATHCONV=1`. Node에서 `/tmp`는 `C:\tmp`. CR 확인은 `git ls-files --eol`.
- `.mcp.json`의 npx 서버는 `cmd /c npx …`로 실행해야 한다. 접근성 MCP의 Chrome 경로는 이 PC 기준이다.
- WebView에서는 `confirm`/`alert`가 동작하지 않는다(`showDialog()` 사용).
- 앱 내장 브라우저 창은 서비스 워커 스크립트를 받지 않는다. 서비스 워커는 headless Chrome(`--no-proxy-server`)으로 시험한다.
- 에뮬레이터는 하이퍼바이저 드라이버가 없어 실행되지 않는다. 앱 화면 확인은 사용자의 폰으로 한다.
- `gh`로 GitHub에 로그인돼 있다(로그인이 풀리면 `gh auth login`). `/ship-pr`은 PR 만들기·조회·실패 로그에 gh를 쓰고, gh가 안 되면 로그인 없는 공개 API로 넘어간다(시간당 60회, 응답 60초 캐시).
