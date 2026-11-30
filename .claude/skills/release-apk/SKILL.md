---
name: release-apk
description: 단계 안내 앱을 배포할 새 버전으로 올린다. versionCode·versionName·서비스 워커 캐시 이름을 함께 바꾸고, Android Studio와 같은 JDK로 Lint와 릴리스 APK 빌드까지 돌린다. 배포, 릴리스, 새 버전, APK 만들기를 요청할 때 쓴다.
disable-model-invocation: true
argument-hint: "<새 버전, 예: 0.2.0>"
---

# 배포 준비: 버전 올리기와 APK 빌드

새 버전: $ARGUMENTS

새 버전이 비어 있으면 지금 `versionName`의 마지막 자리를 1 올린 값(예: `0.1.0` → `0.1.1`)을 제안하고 확인받은 뒤 진행한다.

## 1. 시작 전 확인

- `git status`로 추적 중인 파일에 커밋하지 않은 변경이 있는지 본다. 있으면 멈추고 사용자에게 묻는다. 배포와 상관없는 변경이 섞이면 어떤 버전에 무엇이 들어갔는지 나중에 알 수 없다.
- 지금 값을 읽는다: `android/app/build.gradle.kts`의 `versionCode`·`versionName`, `sw.js`의 `CACHE`.

## 2. 세 곳을 함께 바꾼다

| 파일 | 값 | 규칙과 이유 |
|---|---|---|
| `android/app/build.gradle.kts` | `versionName` | 새 버전 |
| `android/app/build.gradle.kts` | `versionCode` | 지금 값 + 1. Play 스토어는 이전과 같거나 낮은 번호를 거부한다 |
| `sw.js` | `CACHE` | `voice-steps-v<숫자>`의 숫자 + 1. 이름이 바뀌어야 서비스 워커의 `activate`에서 옛 오프라인 캐시가 지워진다 |

세 곳 중 하나라도 빠지면 스토어 업로드가 거부되거나, 오프라인에서 옛 화면이 남는다. 그래서 하나만 바꾸고 끝내지 않는다.

## 3. 빌드

- **JDK**: `android/.gradle/config.properties`의 `java.home`을 `JAVA_HOME`으로 쓴다. Android Studio의 이 프로젝트 Gradle JDK 설정과 같은 값이고, 지금은 JDK 21이다. CI도 JDK 21로 빌드하므로, 같은 JDK를 써야 로컬·Android Studio·CI의 결과가 같다. Android Studio에 들어 있는 JBR(버전이 다를 수 있음)을 대신 쓰지 않는다.
- **gradlew.bat은 절대 경로로** 부른다. 이 PC의 셸 환경은 현재 폴더의 실행 파일을 찾지 않아서 `gradlew.bat`만 쓰면 "찾을 수 없음"이 난다.
- **순서**: `:app:lintDebug`를 먼저 돌리고, Lint 오류가 0개일 때만 `:app:assembleRelease`로 넘어간다. 경고는 막지 않는다.

PowerShell (저장소 루트에서, 이 PC에서 실행 확인함):

```powershell
$env:JAVA_HOME = (Select-String -Path android\.gradle\config.properties -Pattern '^java\.home=(.+)$').Matches[0].Groups[1].Value -replace '\\(.)','$1'
& "$PWD\android\gradlew.bat" -p android :app:lintDebug --console=plain
& "$PWD\android\gradlew.bat" -p android :app:assembleRelease --console=plain
```

- 오류 메시지의 한글이 깨져 보이면 Windows 기본 인코딩(CP949) 때문이다. 내용은 영어 부분과 리포트로 판단한다. Lint 리포트: `android/app/build/reports/lint-results-debug.html`
- **서명**: `build.gradle.kts`에 `signingConfig`가 없으면 서명되지 않은 `app-release-unsigned.apk`가 나온다. 그대로 알려 주고, 키스토어 파일이나 비밀번호는 묻지도 저장하지도 않는다. 서명은 사용자가 Android Studio에서 직접 하거나, 원하면 설정 방법만 안내한다.
- 결과 APK 위치: `android/app/build/outputs/apk/release/`

## 4. 마무리

- 바뀐 세 줄을 diff로 보여 주고, APK 파일 이름과 크기를 알려 준다.
- 커밋, 태그, 푸시는 사용자가 원할 때만 한다. 커밋 메시지 예: `Release 0.2.0 (versionCode 2)`
