@echo off
chcp 65001 >nul
rem ============================================================
rem  임용 2차 AI 코치 업데이트 (ZIP으로 받은 폴더용)
rem  GitHub에서 최신 버전을 내려받아 이 폴더의 파일을 바꿉니다.
rem  API 키(.env.local), 설치된 프로그램(node_modules), 분석 기록(브라우저)은 그대로 둡니다.
rem  실행하면 임시 폴더로 자신을 복사해 거기서 실행합니다 (업데이트 중 이 파일을 덮어써도 안전하도록).
rem  주의: 첫 두 줄(echo off, chcp)보다 앞에 한글을 두지 마세요.
rem ============================================================
setlocal
if /i "%~1"=="--from-temp" goto :main
copy /y "%~f0" "%TEMP%\imyong-update.bat" >nul
"%TEMP%\imyong-update.bat" --from-temp "%~dp0"
exit /b 0

:main
set "APP=%~2"
if "%APP:~-1%"=="\" set "APP=%APP:~0,-1%"
cd /d "%APP%"
title 임용 2차 AI 코치 업데이트

echo.
echo  ==========================================
echo    임용 2차 AI 코치를 최신 버전으로 바꿉니다
echo  ==========================================
echo.

if not exist "package.json" goto :bad_folder

rem ── 프로그램이 켜져 있으면 먼저 끄기
where curl >nul 2>nul
if errorlevel 1 goto :check_git
curl -sf -o nul -m 2 http://127.0.0.1:3000/api/gemini/config
if errorlevel 1 goto :check_git
echo  [!] 프로그램이 켜져 있어요. 검은 창(시작하기.bat)을 먼저 닫은 뒤 이 파일을 다시 실행하세요.
pause
exit /b 1

:check_git
rem ── git으로 받은 폴더는 시작하기.bat이 실행할 때마다 자동으로 업데이트함
if exist "..\.git" goto :git_folder
if exist ".git" goto :git_folder

set "URL=https://github.com/dodeh1031/Munez/archive/refs/heads/claude/sleepy-carson-xnqt4y.zip"
set "WORK=%TEMP%\imyong-update"
if exist "%WORK%" rmdir /s /q "%WORK%"
mkdir "%WORK%"

echo  [1/3] 최신 버전을 내려받습니다...
where curl >nul 2>nul
if errorlevel 1 goto :ps_download
curl -fsSL -o "%WORK%\update.zip" "%URL%"
if not errorlevel 1 goto :extract

:ps_download
powershell -NoProfile -Command "[Net.ServicePointManager]::SecurityProtocol = 'Tls12'; Invoke-WebRequest -UseBasicParsing -Uri '%URL%' -OutFile '%WORK%\update.zip'"
if errorlevel 1 goto :download_failed

:extract
echo  [2/3] 압축을 풉니다...
powershell -NoProfile -Command "Expand-Archive -LiteralPath '%WORK%\update.zip' -DestinationPath '%WORK%\x' -Force"
if errorlevel 1 goto :extract_failed
set "SRC="
for /d %%D in ("%WORK%\x\*") do if exist "%%D\imyong-coach\package.json" set "SRC=%%D\imyong-coach"
if not defined SRC goto :extract_failed
if not exist "%SRC%\src\app" goto :extract_failed

echo  [3/3] 새 파일로 바꿉니다. API 키·설치된 프로그램·분석 기록은 그대로예요...
robocopy "%SRC%\src" "%APP%\src" /MIR /NFL /NDL /NJH /NJS /NP >nul
if errorlevel 8 goto :copy_failed
robocopy "%SRC%" "%APP%" /E /XD node_modules .next src /XF .env.local /NFL /NDL /NJH /NJS /NP >nul
if errorlevel 8 goto :copy_failed
rmdir /s /q "%WORK%" >nul 2>nul

echo.
echo  업데이트가 끝났어요. 이어서 프로그램을 켭니다.
echo  (처음 켤 때는 새 버전을 준비하느라 1~2분 더 걸려요)
echo.
"%APP%\시작하기.bat"
exit /b 0

:git_folder
echo  이 폴더는 git으로 받은 폴더라 시작하기.bat을 실행할 때마다 자동으로 최신 버전을 받아요.
echo  이어서 프로그램을 켭니다.
echo.
"%APP%\시작하기.bat"
exit /b 0

:bad_folder
echo  [!] 프로그램 폴더를 찾지 못했어요. imyong-coach 폴더 안의 업데이트.bat을 실행하세요.
pause
exit /b 1

:download_failed
echo  [!] 내려받지 못했어요. 인터넷 연결을 확인하거나, GitHub에서 ZIP을 직접 받아 주세요.
echo      %URL%
pause
exit /b 1

:extract_failed
echo  [!] 내려받은 파일을 풀지 못했어요. 잠시 후 다시 시도하거나, GitHub에서 ZIP을 직접 받아 주세요.
pause
exit /b 1

:copy_failed
echo  [!] 파일을 바꾸지 못했어요. 프로그램 창이나 이 폴더를 연 탐색기를 닫고 다시 시도하세요.
pause
exit /b 1
