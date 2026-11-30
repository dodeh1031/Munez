---
name: webview-check
description: 단계 안내 앱의 index.html, sw.js, MainActivity.kt를 고치거나 기능을 추가한 뒤, 안드로이드 WebView·터치·음성에서도 그대로 동작하는지 점검한다. 브라우저에서는 되는데 앱에서 안 되는 문제를 미리 잡는다. 화면, 버튼, 대화상자, 제스처, 음성, 오프라인 동작을 바꿨다면 사용자가 따로 말하지 않아도 마무리 전에 이 점검을 한다.
---

# WebView 호환 점검

이 앱은 두 곳에서 돈다: 브라우저(PWA)와 안드로이드 WebView 앱(`kr.special.stepguide`, `WebViewAssetLoader`로 `assets/web`의 같은 파일을 불러옴). 지금까지 고친 문제 대부분이 "브라우저에선 되는데 WebView에선 안 되는" 것이었다. 확인·알림 창, 뒤로 가기, 밀기·길게 누르기 제스처, 음성 겹침이 모두 그랬다. 학생은 앱으로 쓰니, 브라우저에서 확인한 것만으로 끝내지 않는다.

## 1. 바뀐 코드에서 먼저 찾을 것

이번에 바뀐 부분(`git diff`)을 기준으로 아래를 확인한다.

- **`confirm(`, `alert(`, `prompt(`**: WebView에서는 아무것도 뜨지 않는다. 앱 자체 대화상자 `showDialog()`를 쓴다.
- **음성 출력**: `speak()`에는 `window.NativeTTS`가 있으면 기기 TTS 브리지(`NativeTTS.speak`/`stop`)를 쓰는 분기가 있다. 새로 소리를 내는 코드가 `speechSynthesis`를 직접 부르면 이 분기를 건너뛴다. `speak()`나 `stopSpeech()`를 거치게 한다.
- **음성 인식(`SpeechRecognition`)**: `AndroidManifest.xml`에 `RECORD_AUDIO` 권한이 없고, `MainActivity`에도 `onPermissionRequest` 처리가 없다. 그래서 앱에서는 음성 인식이 동작하지 않는다고 보고, 음성 인식이 실패해도 화면이 막히지 않는지 확인한다.
- **터치와 제스처**: 지금은 pointer 이벤트(`pointerdown`/`pointerup`, `setPointerCapture`)와 `touch-action: none`으로 처리한다. 새 제스처가 `mouse*`, `click`만, 또는 hover에 기대면 터치에서 다르게 동작한다. 길게 누르기는 `contextmenu`나 텍스트 선택이 끼어들지 않는지 본다.
- **뒤로 가기**: `MainActivity.handleOnBackPressed`는 앱을 바로 종료한다. 활동과 설정이 입력할 때마다 저장된다는 전제가 깔려 있다. 새 화면이나 입력 칸이 "저장 버튼을 눌러야 저장"되는 방식이면, 뒤로 가기에 입력한 내용이 사라진다.
- **오프라인**: 새 파일(이미지, 소리, 스크립트)을 추가했다면 `sw.js`의 `SHELL` 목록에 넣을지 판단한다. 네트워크 우선 방식이라 한 번은 온라인에서 받아야 캐시에 들어간다.
  서비스 워커는 웹에서만 등록된다(앱 주소 `appassets.androidplatform.net`에서는 건너뜀). 앱은 파일을 기기 안에서 읽어서 원래 오프라인으로 동작한다.
- **외부 주소**: 앱은 `https://appassets.androidplatform.net/web/`에서 열린다. 절대 경로(`/icon.svg`)나 외부 CDN을 쓰면 WebView에서 못 찾을 수 있다. 상대 경로를 쓴다.

## 2. 실제로 확인

연결된 도구만 쓰고, 없는 도구는 "확인 못 함"으로 적는다.

- **`chrome-devtools` MCP**: 정적 서버(예: `python -m http.server 5173`)로 띄운 뒤 `emulate`로 휴대폰 화면(`viewport` + `mobile,touch`)과 `Offline`을 차례로 걸어 본다. 콘솔 오류를 확인하고, `lighthouse_audit`(device: mobile)로 접근성 점수와 문제 요소를 본다.
- **`a11y-accessibility` MCP**: 색을 바꿨으면 `check_color_contrast`로 기본 테마와 고대비(`html[data-contrast="high"]`)를 둘 다 검사한다. 마크업을 바꿨으면 `test_html_string`에 `tags: ["wcag2a", "wcag2aa"]`를 함께 넣는다. AA 태그만 넣으면 빈 버튼, 대체 텍스트 같은 A 등급 규칙이 빠진다.
- **안드로이드 코드를 고쳤다면**: 턴이 끝날 때 프로젝트 훅이 Kotlin 컴파일과 Android Lint를 돌린다. 그 결과도 보고에 넣는다.

## 3. 보고 형식

| 항목 | 결과 | 근거 |
|---|---|---|
| 확인·알림 창 | 문제없음 / 고쳐야 함 / 확인 못 함 | `index.html:줄` 또는 도구 결과 |

표 아래에 고쳐야 할 것을 중요한 순서로 적는다. 바로 고칠 수 있는 것은 사용자에게 고칠지 묻는다.
