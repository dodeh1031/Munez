// 새 버전 알림: GitHub에 더 최근 커밋이 있으면 (ZIP으로 받은 경우) 위쪽에 안내 · '나중에'로 그 버전은 숨김
export const title = "새 버전 알림";

export default async function run(t) {
  const version = (fresh) => fetch(`${t.base}/api/version${fresh ? "?fresh=1" : ""}`).then((r) => r.json());
  const setGithubDate = (iso) => fetch(`${t.fake.url}/__github-date?date=${encodeURIComponent(iso)}`);

  t.step("1. GitHub 커밋이 준비 시각보다 오래됨 → 알림 없음");
  await setGithubDate("2020-01-01T00:00:00Z");
  let v = await version(true);
  t.ok(v.install === "zip" && v.updateAvailable === false && v.latest?.sha, "no update when GitHub is older than the build");

  t.step("2. 더 최근 커밋 → 알림");
  await setGithubDate(new Date(Date.now() + 24 * 3600e3).toISOString());
  v = await version(true);
  t.ok(v.updateAvailable === true, "update available");
  const { page, errors, visible } = await t.open();
  await page.goto(`${t.base}/`);
  const notice = visible('[role=status]:has-text("새 버전이 있어요")');
  await notice.waitFor();
  t.ok((await notice.innerText()).includes("업데이트.bat"), "notice tells to run 업데이트.bat");
  await page.locator('[role=status]:has-text("새 버전이 있어요")').screenshot({ path: t.shot("update-notice.png") });

  t.step("3. '나중에' → 그 버전은 다시 안 뜸");
  await notice.locator('button:has-text("나중에")').click();
  t.ok((await visible('[role=status]:has-text("새 버전이 있어요")').count()) === 0, "hidden after dismiss");
  await page.reload();
  await page.waitForTimeout(1500);
  t.ok((await visible('[role=status]:has-text("새 버전이 있어요")').count()) === 0, "still hidden after reload (same version)");

  // 다른 점검에 영향이 없도록 되돌림
  await setGithubDate("2020-01-01T00:00:00Z");
  await version(true);
  t.ok(errors.length === 0, `no page errors ${JSON.stringify(errors)}`);
}
