import { expect, test } from "@playwright/test";
import { loginAsTestStudent, setupMockBackend } from "./helpers/mock-backend";

test.describe("Sprint 1 — Modo Chaos e Modulação Cognitiva (RF09 / RN05 / RN09 / RN10 / UI01 / UI02)", () => {
  test("deve exibir Modo Caos no mobile e desktop com contagem real, concluir sessão e registrar studyMode=CHAOS", async ({
    page,
  }) => {
    const state = await setupMockBackend(page);
    await loginAsTestStudent(page);

    // RF09: valida visibilidade do botão e badge de contagem também em viewport mobile (375x812)
    await page.setViewportSize({ width: 375, height: 812 });
    const chaosButton = page.getByRole("button", { name: "Modo Caos (1)" });
    await expect(chaosButton).toBeVisible();
    await expect(chaosButton).toBeEnabled();
    await expect(page.getByTestId("chaos-due-badge")).toHaveText("1");

    // Retorna para desktop e inicia a sessão imersiva do Modo Caos
    await page.setViewportSize({ width: 1280, height: 800 });
    await chaosButton.click();
    await page.waitForURL("**/study/chaos");

    // Aguarda o chunk lazy + useSuspenseQuery montarem a rota antes de inspecionar o StudyHeader
    await expect(page.getByText("Modo Caos", { exact: true })).toBeVisible();
    await expect(page.getByText(/Restam\s+1/i)).toBeVisible();

    // UI02: StudyHeader branco estático e selo Modo Caos
    await expect(page.locator("header").first()).toHaveCSS(
      "background-color",
      "rgb(255, 255, 255)",
    );

    // UI01: zero CSS Grid dentro da rota /study/chaos
    const gridCount = await page.evaluate(() => {
      const elements = Array.from(document.querySelectorAll("*"));
      return elements.filter((el) => {
        const display = window.getComputedStyle(el).display;
        return display === "grid" || display === "inline-grid";
      }).length;
    });
    expect(gridCount).toBe(0);

    // Fluxo Active Recall + atalhos de teclado (Space -> 4 Fácil)
    await expect(page.getByText(/Active Recall/i)).toBeVisible();
    await page.keyboard.press("Space");
    await expect(page.getByRole("button", { name: /Fácil/i })).toBeVisible();
    await page.keyboard.press("4");

    await expect(
      page.getByRole("heading", { name: "Modo Caos concluído!" }),
    ).toBeVisible();
    // Aguarda a mutation assíncrona pós-Optimistic UI alcançar o mock do backend
    await expect.poll(() => state.submittedReviews.length).toBe(1);
    expect(state.submittedReviews[0]?.studyMode).toBe("CHAOS");

    // Escape no Empty State devolve ao Dashboard e botão Modo Caos passa a 0 (desabilitado)
    await page.keyboard.press("Escape");
    await page.waitForURL("**/dashboard");

    const depletedChaosButton = page.getByRole("button", {
      name: "Modo Caos (0)",
    });
    await expect(depletedChaosButton).toBeVisible();
    await expect(depletedChaosButton).toBeDisabled();
  });

  test("deve exibir banners RN09/RN10 no Dashboard e DeckDetails e pausar cartões NEW em dueCardsCount (Caminho 1)", async ({
    page,
  }) => {
    await setupMockBackend(page, {
      policyOverrides: {
        isConsolidationDay: true,
        fatiguedYesterday: true,
        yesterdayReviewCount: 14,
        yesterdayFatiguedCount: 3,
        yesterdayErrorRatePercent: 43,
        suspensionReason: "BOTH",
      },
    });
    await loginAsTestStudent(page);

    await expect(
      page.getByRole("heading", {
        name: "Dia de Consolidação e Proteção contra Sobrecarga",
      }),
    ).toBeVisible();
    await expect(page.getByText("RN09 + RN10", { exact: true })).toBeVisible();
    await expect(page.getByText(/Cota de novos hoje: 0 de 20/i)).toBeVisible();

    // Caminho 1: dos 2 cartões do baralho (1 NEW + 1 REVIEW), apenas o REVIEW permanece elegível
    await expect(
      page.getByRole("button", { name: "Iniciar Estudo (1)" }),
    ).toBeVisible();

    // Abre detalhes do baralho e confirma consistência do banner e do botão
    const targetCard = page.locator("div.rounded-2xl").filter({
      has: page.getByRole("heading", {
        name: "FSRS & Ciência Cognitiva",
        exact: true,
      }),
    });
    await targetCard.getByRole("button", { name: "Ver Detalhes" }).click();
    await page.waitForURL("**/deck/deck-e2e-1");

    await expect(
      page.getByRole("heading", {
        name: "Dia de Consolidação e Proteção contra Sobrecarga",
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Iniciar Estudo (1)" }),
    ).toBeVisible();
  });
});
