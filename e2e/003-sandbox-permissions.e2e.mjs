// Idea 003 (ADR 0002) — permissions: a sandboxed extension declares what it needs; the user approves it in plain
// Portuguese; refusing leaves it off; a changed list asks again (stories 62–64).
import { test } from "node:test";
import assert from "node:assert/strict";
import { useApp } from "./lib.mjs";
import { vaultWith, openManager, extensionRow, statusOf, statusBar, boxShowing, decisionsFile, eventually } from "./extensions-lib.mjs";

const app = useApp();

const reader = (permissions) => `export const meta = { name: "Leitora" };
export const permissions = ${JSON.stringify(permissions)};
export default async function (host) {
  const readme = await host.workspace.read("README.md");
  host.views.add("status", { id: "leitora", mount(c) { c.textContent = "leu: " + readme.split("\\n")[0]; } });
}
`;

const approvalOf = (page) => page.getByRole("dialog", { name: "Permissões de Leitora" });

test("ligar em sandbox pede aprovação das permissões em português; Permitir libera", async () => {
  const { page, errors, close } = await app.open({ vault: vaultWith({ "leitora.js": reader({ workspace: "read", network: ["api.exemplo.com"] }) }), decided: false });
  try {
    await app.openWorkspace(page);
    await statusBar(page).getByRole("button", { name: "1 extensão nova" }).click();
    const dialog = page.getByRole("dialog", { name: "Extensões" });
    await extensionRow(dialog, "leitora").getByRole("button", { name: "Ligar em sandbox" }).click();

    const approval = approvalOf(page);
    await approval.getByText("Ler o workspace").waitFor();
    await approval.getByText("Acessar api.exemplo.com").waitFor();
    await approval.getByRole("button", { name: "Permitir" }).click();
    assert.ok(await boxShowing(page, "leu: # Meu vault"));

    const saved = await eventually(page, async () => JSON.parse(await app.readVaultFile(page, ".lumpy/extensions.json")).extensions.leitora?.granted);
    assert.deepEqual(saved, { workspace: "read", network: ["https://api.exemplo.com"] });
    assert.match(await statusOf(page, "Leitora"), /Permissões: Ler o workspace, Acessar api\.exemplo\.com/);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test("Recusar deixa a extensão desligada", async () => {
  const { page, errors, close } = await app.open({ vault: vaultWith({ "leitora.js": reader({ workspace: "read" }) }), decided: false });
  try {
    await app.openWorkspace(page);
    await statusBar(page).getByRole("button", { name: "1 extensão nova" }).click();
    const dialog = page.getByRole("dialog", { name: "Extensões" });
    await extensionRow(dialog, "leitora").getByRole("button", { name: "Ligar em sandbox" }).click();
    await approvalOf(page).getByRole("button", { name: "Recusar" }).click();
    await extensionRow(dialog, "Leitora").getByText("desligada", { exact: true }).waitFor();
    assert.equal(await boxShowing(page, "leu:", 1500), null);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test("se as permissões declaradas mudam, a extensão para e pede de novo", async () => {
  const vault = vaultWith({ "leitora.js": reader({ workspace: "read", note: "read" }) },
    decisionsFile({ leitora: "sandbox" }, { granted: { leitora: { workspace: "read" } } }));
  const { page, errors, close } = await app.open({ vault });
  try {
    await app.openWorkspace(page);
    await openManager(page);
    assert.match(await statusOf(page, "Leitora"), /aguardando aprovação/);
    assert.equal(await boxShowing(page, "leu:", 1000), null);
    const dialog = page.getByRole("dialog", { name: "Extensões" });
    await extensionRow(dialog, "Leitora").getByRole("button", { name: "Revisar permissões" }).click();
    await approvalOf(page).getByText("Ler a nota aberta").waitFor();
    await approvalOf(page).getByRole("button", { name: "Permitir" }).click();
    assert.ok(await boxShowing(page, "leu: # Meu vault"));
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test("sem a permissão, a chamada falha e a extensão mostra o erro", async () => {
  const vault = vaultWith({ "leitora.js": reader({}) }, decisionsFile({ leitora: "sandbox" }));
  const { page, errors, close } = await app.open({ vault });
  try {
    await app.openWorkspace(page);
    await openManager(page);
    assert.match(await eventually(page, () => statusOf(page, "Leitora").then(t => /erro/.test(t) && t)), /workspace\.read precisa da permissão workspace: "read"/);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
