import { expect, test } from "@playwright/test";
import { loginAsTestStudent, setupMockBackend } from "./helpers/mock-backend";

test.describe("Gestão de Baralhos, Configurações e LGPD (RF02 / RN01 / RN06 / RF15 / RNF08)", () => {
  test("deve criar baralho e alternar ciclo de arquivamento e desarquivamento (RF02)", async ({
    page,
  }) => {
    await setupMockBackend(page);
    await loginAsTestStudent(page);

    // 1. Cria novo baralho via modal com role="dialog" e aria-modal="true"
    await page.getByRole("button", { name: "+ Criar Baralho" }).click();
    const createDialog = page.getByRole("dialog");
    await expect(createDialog).toBeVisible();
    await expect(createDialog).toHaveAttribute("aria-modal", "true");

    await createDialog.locator("#deck-title").fill("Baralho E2E Playwright");
    await createDialog
      .locator("#deck-desc")
      .fill("Baralho criado pelo fluxo completo E2E no Chromium.");
    await createDialog.getByRole("button", { name: "Criar Baralho" }).click();

    await expect(createDialog).toBeHidden();
    await expect(
      page.getByRole("heading", { name: "Baralho E2E Playwright" }),
    ).toBeVisible();

    // 2. Navega para detalhes do baralho e testa ciclo completo de Arquivar / Desarquivar (RF02)
    const targetCard = page.locator("div.rounded-2xl").filter({
      has: page.getByRole("heading", {
        name: "FSRS & Ciência Cognitiva",
        exact: true,
      }),
    });
    await targetCard.getByRole("button", { name: "Ver Detalhes" }).click();
    await page.waitForURL("**/deck/deck-e2e-1");

    await page.getByRole("button", { name: "Arquivar", exact: true }).click();
    await expect(page.getByText("Arquivado", { exact: true })).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Desarquivar", exact: true }),
    ).toBeVisible();

    await page
      .getByRole("button", { name: "Desarquivar", exact: true })
      .click();
    await expect(page.getByText("Arquivado", { exact: true })).toBeHidden();
    await expect(
      page.getByRole("button", { name: "Arquivar", exact: true }),
    ).toBeVisible();
  });

  test("deve fechar Ajustes com Escape (useFocusTrap), salvar rollover/metas (RN01/RN06) e anonimizar conta LGPD (RF15)", async ({
    page,
  }) => {
    const state = await setupMockBackend(page);
    const apolloRefetchWarnings: string[] = [];
    page.on("console", (msg) => {
      if (
        msg.type() === "warning" &&
        msg.text().includes("Unknown query named")
      ) {
        apolloRefetchWarnings.push(msg.text());
      }
    });
    await loginAsTestStudent(page);

    // 1. Testa abertura do modal Ajustes e fechamento por Escape (useFocusTrap)
    await page.getByRole("button", { name: /Ajustes/i }).click();
    const settingsDialog = page.getByRole("dialog");
    await expect(settingsDialog).toBeVisible();
    await expect(settingsDialog).toHaveAttribute("aria-modal", "true");
    await expect(
      settingsDialog.getByRole("heading", { name: "Ajustes", exact: true }),
    ).toBeVisible();

    // Aguarda o carregamento da query GetMe liberar os inputs e ativar o useFocusTrap
    await expect(
      settingsDialog.locator('input[name="dailyRolloverTime"]'),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(settingsDialog).toBeHidden();

    // 2. Reabre Ajustes, atualiza limite diário (RN01) e rollover (RN06)
    await page.getByRole("button", { name: /Ajustes/i }).click();
    await expect(
      settingsDialog.locator('input[name="dailyRolloverTime"]'),
    ).toBeVisible();

    await settingsDialog.locator('input[name="dailyNewCardLimit"]').fill("15");
    await settingsDialog
      .locator('input[name="dailyRolloverTime"]')
      .fill("03:30");
    await settingsDialog
      .getByRole("button", { name: "Salvar Alterações" })
      .click();

    await expect(page.getByText("Configurações atualizadas!")).toBeVisible();
    await expect
      .poll(() => state.updatedSettings)
      .toContainEqual(
        expect.objectContaining({
          dailyNewCardLimit: 15,
          dailyRolloverTime: "03:30",
        }),
      );
    expect(apolloRefetchWarnings).toEqual([]);

    // 3. Reabre Ajustes e aciona Zona de Perigo (RF15 / RNF08 — Anonimização Irreversível)
    await page.getByRole("button", { name: /Ajustes/i }).click();
    await expect(
      settingsDialog.getByRole("button", { name: "Excluir Conta" }),
    ).toBeVisible();

    await settingsDialog.getByRole("button", { name: "Excluir Conta" }).click();
    await settingsDialog
      .getByRole("button", { name: "Confirmar Exclusão" })
      .click();

    await page.waitForURL("**/login");
    expect(state.anonymized).toBe(true);
    // Verifica que nenhuma chamada de logout global (que causaria 403) foi disparada após Hard Delete
    expect(state.logoutScopes).not.toContain("global");
    expect(state.logoutScopes).not.toContain(null);
    await expect(
      page.getByText(
        "Direito ao esquecimento exercido. Seus dados foram anonimizados irreversivelmente.",
      ),
    ).toBeVisible();
  });
});
