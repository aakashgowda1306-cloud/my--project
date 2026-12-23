// End-to-end test of the Forensics, Network and Incident Response labs in a real browser.
// Requires: API on :8000 (seeded, migrations up to 0004) and web app on :3000.
// Run from the repo root:  node tests/e2e/labs-smoke.cjs
const { chromium, devices } = require("playwright");
const path = require("node:path");
const fs = require("node:fs");

const BASE = process.env.WEB_URL || "http://localhost:3000";
const SHOTS = path.join(__dirname, "screenshots");
fs.mkdirSync(SHOTS, { recursive: true });
const results = [];
const check = (name, ok, detail = "") => {
  results.push({ name, ok });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
};

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const page = await ctx.newPage();
  const problems = [];
  page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
  page.on("pageerror", (e) => problems.push(String(e)));
  page.on("response", (r) => r.status() >= 400 && problems.push(`${r.status()} ${new URL(r.url()).pathname}`));
  const shot = (n) => page.screenshot({ path: path.join(SHOTS, `${n}.png`), fullPage: true });
  const tab = (name) => page.getByRole("tab", { name, exact: true }).click();

  // Sign up and finish onboarding
  await page.goto(`${BASE}/register`);
  await page.fill("#display_name", "Lab Tester");
  await page.fill("#email", `labs-${Date.now()}@example.com`);
  await page.fill("#password", "a-long-e2e-password");
  await page.fill("#confirm", "a-long-e2e-password");
  await page.click("button[type=submit]");
  await page.waitForURL("**/onboarding");
  await page.getByRole("button", { name: "Go to my dashboard" }).click();
  await page.waitForURL("**/dashboard");

  // ---------------- Digital Forensics
  await page.getByRole("link", { name: "Forensics Lab" }).click();
  await page.waitForURL("**/forensics");
  await page.getByRole("button", { name: "Hash this file in my browser" }).click();
  await page.getByText("Match: the file is unchanged since it was acquired.").waitFor();
  check("evidence hash computed in the browser matches the record", true);
  check("file contents and chain of custody are shown",
        (await page.getByText("File contents (read-only)").isVisible()) && (await page.getByText("Chain of custody").isVisible()));
  await page.getByRole("button", { name: /Open case file/ }).click();
  await page.fill("#case-note", "Six failed VPN logins from 203.0.113.45 before a success: password likely guessed.");
  await page.selectOption("#note-evidence", { label: "vpn_gateway_export.csv" });
  await page.getByRole("button", { name: "Save note" }).click();
  await page.getByText("Note saved.").waitFor();
  check("case note linked to an evidence item is saved", await page.getByText("about vpn_gateway_export.csv").isVisible());
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download case report" }).click()]);
  const report = fs.readFileSync(await dl.path(), "utf8");
  check("case report downloads with hashes, timeline and notes",
        dl.suggestedFilename() === "CASE-SIM-001-report.md" && report.includes("SHA-256") && report.includes("audit log was cleared")
        && report.includes("password likely guessed"));
  await shot("10-forensics-evidence");
  await tab("Timeline");
  await page.getByText("The audit log was cleared. Subject: m.okafor").waitFor();
  check("timeline reconstruction lists the log clearing for m.okafor", true);
  await tab("Hashing");
  await page.fill("#hash-input", "abc");
  await page.getByText("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad").waitFor();
  check("browser SHA-256 of 'abc' equals the standard test vector", true);
  await tab("Exercises");
  const logLab = page.locator("section", { hasText: "Timeline: when were the logs cleared?" });
  await logLab.getByLabel("Time (HH:MM, UTC)").fill("03:25");
  await logLab.getByRole("button", { name: "Check my answer" }).click();
  await logLab.getByText(/^Correct\./).waitFor();
  check("forensics timeline exercise graded correct", true);

  // ---------------- Network Security
  await page.getByRole("link", { name: "Network Lab" }).click();
  await page.waitForURL("**/network");
  await page.getByRole("button", { name: /^ws-hr-01, workstation/ }).click();
  check("selecting a topology node shows its details", await page.getByText("Outbound traffic in the dataset").isVisible());
  await shot("11-network-topology");
  await tab("Packets");
  for (let i = 0; i < 3; i++) await page.getByRole("button", { name: "Next" }).click();
  check("packet walkthrough reaches the HTTP request", await page.getByRole("heading", { name: "Packet 4: HTTP GET" }).isVisible());
  await tab("Traffic");
  await page.locator(".main-svg").first().waitFor({ timeout: 15000 });
  const beacon = page.locator("section", { hasText: "Find the beaconing host" });
  await beacon.getByLabel("Origin host").fill("ws-fin-02.corp.example");
  await beacon.getByLabel("Destination port").fill("4444");
  await beacon.getByRole("button", { name: "Check my answer" }).click();
  await beacon.getByText(/^Correct\./).waitFor();
  check("beacon-hunt exercise solved from the traffic view", true);
  await shot("12-network-traffic");
  await tab("Firewall rules");
  await page.getByRole("button", { name: "default deny" }).click();
  check("default-deny policy blocks the unusual ports", (await page.getByText(/^Blocked by rule 4/).count()) === 2);
  await tab("Subnetting");
  await page.fill("#cidr", "172.16.8.130/26");
  await page.getByRole("button", { name: "Calculate" }).click();
  await page.getByText("172.16.8.191").first().waitFor();
  check("subnet calculator returns the /26 broadcast address", true);

  // ---------------- Incident Response
  await page.getByRole("link", { name: "Incident Response" }).click();
  await page.waitForURL("**/incidents");
  await page.getByRole("link", { name: /Compromised VPN account/ }).click();
  await page.getByRole("heading", { name: /Compromised VPN account/ }).waitFor();
  check("incident detail shows a response recommendation from its alert", await page.getByText("Response recommendation").isVisible());
  const move = (stage) => page.getByRole("button", { name: `Move to ${stage}` }).click();
  await page.fill("#transition-note", "Confirmed: VPN success after six failures.");
  for (const s of ["Triage", "Investigation", "Evidence collection", "Impact assessment"]) {
    await move(s);
    await page.getByText(`Moved to ${s}.`).waitFor();
  }
  check("containment is blocked until the impact assessment is saved",
        await page.getByRole("button", { name: "Move to Containment planning" }).isDisabled());
  await page.fill("#doc-impact_assessment", "Domain admin rights obtained by m.okafor; srv-dc-01 and ws-fin-02 affected.");
  await page.getByRole("button", { name: "Save impact assessment" }).click();
  await page.getByText("Impact assessment saved.").waitFor();
  await move("Containment planning");
  await page.getByText("Moved to Containment planning.").waitFor();
  check("workflow advances once the documentation exists", true);
  await page.selectOption("#attach", { label: "CASE-SIM-001 · vpn_gateway_export.csv" });
  await page.getByRole("button", { name: "Attach" }).click();
  await page.getByText("Evidence attached.").waitFor();
  await page.selectOption("#analyst", "A. Rivera (Tier 2, simulated)");
  await page.getByText("Analyst assigned.").waitFor();
  await page.fill("#comment", "Escalated to IR lead.");
  await page.getByRole("button", { name: "Post" }).click();
  await page.getByText("Comment added.").waitFor();
  check("evidence attached, analyst assigned and comment posted", await page.getByText("Escalated to IR lead.").isVisible());
  await page.getByRole("button", { name: "Generate report" }).click();
  await page.getByRole("heading", { name: /Post-incident report — INC-SIM-001/ }).waitFor();
  const [rep] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download" }).click()]);
  const repText = fs.readFileSync(await rep.path(), "utf8");
  check("post-incident report includes impact, evidence and timeline",
        repText.includes("Domain admin rights obtained") && repText.includes("vpn_gateway_export.csv") && repText.includes("Containment planning"));
  await shot("13-incident-detail");

  check("no console errors or failed requests", problems.length === 0, problems.slice(0, 4).join(" | "));

  // ---------------- Mobile
  const mobile = await browser.newContext({ ...devices["Pixel 7"] });
  await mobile.addCookies((await ctx.cookies()).filter((c) => c.name === "csa_session"));
  const m = await mobile.newPage();
  for (const p of ["/forensics", "/network", "/incidents"]) {
    await m.goto(`${BASE}${p}`);
    await m.getByRole("heading", { level: 1 }).waitFor();
    await m.waitForTimeout(500);
    const overflow = await m.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(`mobile ${p} has no page-level horizontal overflow`, overflow <= 1, `${overflow}px`);
  }
  await m.screenshot({ path: path.join(SHOTS, "14-mobile-incidents.png") });

  await browser.close();
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failed}/${results.length} checks passed`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
