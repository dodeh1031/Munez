#!/usr/bin/env node
// ship-pr 도우미 (저장소 루트에서 실행)
//   node pr.js open <브랜치> "<제목>" <설명파일> [--dry-run]
//   node pr.js status <브랜치|PR번호> [설명파일] ["<제목>"]
// gh에 로그인돼 있으면 PR 생성·조회·실패 로그에 gh를 쓰고, 아니면 공개 GitHub API로 조회한다.
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync, spawnSync } = require("child_process");

// 출력을 head 등으로 잘라 받으면 생기는 EPIPE는 오류가 아니므로 조용히 끝낸다
process.stdout.on("error", (e) => { if (e.code === "EPIPE") process.exit(0); throw e; });

const git = (...a) => execFileSync("git", a, { encoding: "utf8" }).trim();
const remote = git("remote", "get-url", "origin");
const rm = remote.match(/github\.com[:/]([^/]+)\/(.+?)(?:\.git)?$/);
if (!rm) { console.error("origin이 GitHub 저장소가 아니에요: " + remote); process.exit(1); }
const owner = rm[1], repo = rm[2];
const norm = (s) => (s || "").trim().replace(/\r\n/g, "\n");

function findGh() {          // 시작할 때 한 번만 확인해서 GH 에 담아 둔다
  // `gh auth status`는 토큰이 정상이어도 실패할 수 있어(클라우드 세션), 이 저장소를 실제로 읽어 보는 것으로 확인한다
  for (const c of ["gh", "C:\\Program Files\\GitHub CLI\\gh.exe"]) {
    const r = spawnSync(c, ["api", `repos/${owner}/${repo}`, "--jq", ".default_branch"], { encoding: "utf8" });
    if (!r.error && r.status === 0) return { cmd: c, defaultBranch: r.stdout.trim() };
  }
  return null;
}
const GHINFO = findGh();
const GH = GHINFO && GHINFO.cmd;

// 기본 브랜치: origin/HEAD가 있으면 그것, 없으면(새로 받은 클론·클라우드 세션) GitHub가 알려 주는 값
function findBase() {
  try {
    return execFileSync("git", ["symbolic-ref", "--short", "refs/remotes/origin/HEAD"],
      { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim().replace(/^origin\//, "");
  } catch (e) {
    if (GHINFO && GHINFO.defaultBranch) return GHINFO.defaultBranch;
    console.error("기본 브랜치를 알 수 없어요. `git remote set-head origin <브랜치>` 를 실행하거나 gh 로그인을 확인하세요.");
    process.exit(1);
  }
}
const base = findBase();

async function api(p) {
  // gh에 로그인돼 있으면 gh api로 조회한다 (한도가 넉넉하고 캐시가 없다). 실패하면 공개 API로 넘어간다
  if (GH) {
    const r = spawnSync(GH, ["api", `repos/${owner}/${repo}${p}`], { encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
    if (r.status === 0) return JSON.parse(r.stdout);
  }
  // GitHub API는 응답을 60초 캐시한다. 방금 만든 PR·막 끝난 CI를 놓치지 않도록 매번 다른 주소로 요청한다
  const bust = `${p.includes("?") ? "&" : "?"}_=${Date.now()}`;
  const res = await fetch(`https://api.github.com/repos/${owner}/${repo}${p}${bust}`, {
    headers: { "User-Agent": "ship-pr", Accept: "application/vnd.github+json" }
  });
  if (!res.ok) throw new Error(`GitHub API ${res.status} (${p}). 비공개 저장소라면 gh auth login 이 필요해요`);
  return res.json();
}

function openInBrowser(url) {
  if (process.platform === "win32") {
    // & 가 든 긴 URL을 셸이 깨뜨리지 않도록 파일로 넘긴다
    const f = path.join(os.tmpdir(), `ship-pr-${Date.now()}.url`);
    fs.writeFileSync(f, url);
    spawnSync("powershell", ["-NoProfile", "-Command", `Start-Process (Get-Content -Raw -Encoding UTF8 '${f}').Trim()`], { stdio: "inherit" });
  } else {
    spawnSync(process.platform === "darwin" ? "open" : "xdg-open", [url], { stdio: "inherit" });
  }
}

async function open(branch, title, bodyFile, dryRun) {
  const body = fs.readFileSync(bodyFile, "utf8").trim();
  const gh = GH;
  if (gh && !dryRun) {
    // `gh pr create`(GraphQL)는 클라우드 세션에서 막혀 있어 REST로 만든다
    const r = spawnSync(gh, ["api", "-X", "POST", `repos/${owner}/${repo}/pulls`, "-f", `title=${title}`,
      "-f", `head=${branch}`, "-f", `base=${base}`, "-F", `body=@${bodyFile}`, "--jq", ".html_url"], { encoding: "utf8" });
    process.stdout.write(r.stdout || ""); process.stderr.write(r.stderr || "");
    process.exit(r.status || 0);
  }
  const url = `https://github.com/${owner}/${repo}/compare/${base}...${branch}?expand=1` +
    `&title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
  console.log(`${gh ? "gh 로그인됨" : "gh 로그인 없음"} → 제목·설명을 미리 채운 PR 페이지${dryRun ? " (dry-run: 열지 않음)" : "를 엽니다"} · URL ${url.length}자`);
  console.log(`  base=${base} ← head=${branch}`);
  if (!dryRun) openInBrowser(url);
}

const secs = (c) => (c.started_at && c.completed_at ? Math.round((new Date(c.completed_at) - new Date(c.started_at)) / 1000) + "초" : "");
const mark = (c) => (c.status !== "completed" ? `⏳ ${c.status}` : c.conclusion === "success" ? "✅ 성공" : `❌ ${c.conclusion}`);

async function status(ref, bodyFile, title) {
  let num = ref;
  if (!/^\d+$/.test(ref)) {
    const list = await api(`/pulls?head=${owner}:${encodeURIComponent(ref)}&state=all`);
    if (!list.length) { console.log(`브랜치 ${ref}의 PR이 아직 없어요`); return; }
    num = list[0].number;
  }
  const pr = await api(`/pulls/${num}`);
  console.log(`PR #${pr.number} [${pr.merged ? "병합됨" : pr.state}] ${pr.html_url}  (조회: ${GH ? "gh" : "공개 API"})`);
  console.log(`  ${pr.base.ref} ← ${pr.head.ref} (${pr.head.sha.slice(0, 7)}), 커밋 ${pr.commits}개, 파일 ${pr.changed_files}개`);
  if (title) console.log(`  제목: ${pr.title === title ? "일치" : "다름 → " + JSON.stringify(pr.title)}`);
  else console.log(`  제목: ${pr.title}`);
  if (bodyFile) {
    const b = norm(pr.body), e = norm(fs.readFileSync(bodyFile, "utf8"));
    console.log(`  설명: ${b === e ? "준비한 설명과 일치" : b ? "다름" : "비어 있음"}`);
  }
  if (pr.merged) console.log(`  병합 커밋: ${pr.merge_commit_sha.slice(0, 7)} (${pr.merged_at})`);
  else console.log(`  병합 가능: ${pr.mergeable} (${pr.mergeable_state})`);

  const targets = [["PR 커밋", pr.head.sha]];
  if (pr.merged) targets.push(["병합 커밋", pr.merge_commit_sha]);
  for (const [label, sha] of targets) {
    const runs = (await api(`/commits/${sha}/check-runs`)).check_runs || [];
    console.log(`  CI (${label} ${sha.slice(0, 7)}): ${runs.length ? "" : "아직 시작 안 함"}`);
    for (const c of runs) console.log(`    - ${c.name}: ${mark(c)} ${secs(c)}`);
  }
  const wr = (await api(`/actions/runs?head_sha=${pr.head.sha}`)).workflow_runs || [];
  if (wr[0]) {
    for (const a of (await api(`/actions/runs/${wr[0].id}/artifacts`)).artifacts || [])
      console.log(`  올라간 파일: ${a.name} ${(a.size_in_bytes / 1048576).toFixed(2)}MB (만료 ${a.expires_at.slice(0, 10)})`);
    console.log(`  실행 화면: ${wr[0].html_url}`);
    // 실패한 작업이 있고 gh에 로그인돼 있으면, 실패 로그에서 오류 부분을 바로 보여 준다.
    // 로그 끝에는 정리 단계가 길게 붙으므로, 마지막 "##[error]" 줄과 그 앞 24줄(도구가 낸 오류 내용)을 고른다.
    const failed = wr.some((r) => r.conclusion === "failure");
    if (failed && GH) {
      const lg = spawnSync(GH, ["run", "view", String(wr[0].id), "--repo", `${owner}/${repo}`, "--log-failed"],
        { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
      // 각 줄 앞의 "작업이름<TAB>단계<TAB>시각 " 을 떼어 읽기 쉽게 한다
      const lines = (lg.stdout || "").split(/\r?\n/)
        .map((l) => l.split("\t").slice(2).join("\t").replace(/^\d{4}-\d\d-\d\dT[\d:.]+Z ?/, ""));
      let end = -1;
      for (let i = lines.length - 1; i >= 0; i--) if (/^##\[error\]/.test(lines[i])) { end = i; break; }
      const pick = (end >= 0 ? lines.slice(Math.max(0, end - 24), end + 1) : lines.slice(-30))
        .filter((l, i, a) => !(l.trim() === "" && (a[i - 1] || "").trim() === ""));
      if (pick.some((l) => l.trim())) console.log("  실패 로그 (오류 부분):\n" + pick.map((l) => "    " + l).join("\n"));
    }
  }
}

(async () => {
  const [cmd, ...args] = process.argv.slice(2);
  const dry = args.includes("--dry-run");
  const rest = args.filter((a) => a !== "--dry-run");
  if (cmd === "open" && rest.length >= 3) await open(rest[0], rest[1], rest[2], dry);
  else if (cmd === "status" && rest.length >= 1) await status(rest[0], rest[1], rest[2]);
  else { console.error('사용법: pr.js open <브랜치> "<제목>" <설명파일> [--dry-run] | pr.js status <브랜치|PR번호> [설명파일] ["<제목>"]'); process.exit(1); }
})().catch((e) => { console.error(e.message); process.exit(1); });
