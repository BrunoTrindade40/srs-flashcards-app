import { expect, test } from "@playwright/test";
import { loginAsTestStudent, setupMockBackend } from "./helpers/mock-backend";

test.describe("Sprint 2 — Estatísticas, Consistência, Janela de Foco e Microcopy (RF06 / RN11 / RN12 / UI06)", () => {
  test("deve exibir multiplicador e Janela de Foco no Dashboard e renderizar os 4 gráficos em /stats respeitando UI01/UI02 em desktop e mobile", async ({
    page,
  }) => {
    await setupMockBackend(page);
    await loginAsTestStudent(page);

    // Dashboard mantém resumo enxuto de consistência (RN11) e Janela de Foco (RN12)
    await expect(page.getByTestId("consistency-multiplier-badge")).toHaveText(
      /1\.75x consistência/i,
    );
    await expect(page.getByTestId("focus-window-badge")).toHaveText(
      /Janela: Manhã · Agora/i,
    );

    // Navega pelo atalho no Header para /stats (exact: true evita ambiguidade com "Ver Estatísticas")
    await page.getByRole("link", { name: "Estatísticas", exact: true }).click();
    await page.waitForURL("**/stats");

    await expect(
      page.getByRole("heading", { name: "Estatísticas e Retenção" }),
    ).toBeVisible();
    await expect(page.getByTestId("retention-chart")).toBeVisible();
    await expect(page.getByTestId("forecast-chart")).toBeVisible();
    await expect(page.getByTestId("consistency-chart")).toBeVisible();
    await expect(page.getByTestId("focus-window-chart")).toBeVisible();

    // UI02: Header branco estático
    const headerBg = await page
      .locator("header")
      .first()
      .evaluate((el) => window.getComputedStyle(el).backgroundColor);
    expect(headerBg).toBe("rgb(255, 255, 255)");

    // UI01: Zero CSS Grid em desktop
    const desktopGridCount = await page.evaluate(() => {
      return Array.from(document.querySelectorAll("*")).filter((el) => {
        const display = window.getComputedStyle(el).display;
        return display === "grid" || display === "inline-grid";
      }).length;
    });
    expect(desktopGridCount).toBe(0);

    // Responsivo mobile (375x812): atalho Estatísticas visível e zero CSS Grid
    await page.setViewportSize({ width: 375, height: 812 });
    await expect(
      page.getByRole("link", { name: "Estatísticas" }),
    ).toBeVisible();
    const mobileGridCount = await page.evaluate(() => {
      return Array.from(document.querySelectorAll("*")).filter((el) => {
        const display = window.getComputedStyle(el).display;
        return display === "grid" || display === "inline-grid";
      }).length;
    });
    expect(mobileGridCount).toBe(0);
  });

  test("deve exibir microcopy afetivo de sobrecarga (>100%) pós-sessão (UI06) e alerta anti-cramming (RN11) no Dashboard", async ({
    page,
  }) => {
    await setupMockBackend(page, {
      analyticsOverrides: {
        reviewedTodayInitial: 100,
        maxDailyReviews: 100,
      },
    });
    await loginAsTestStudent(page);

    // Inicia sessão no baralho com 2 cartões (NEW + REVIEW)
    await page.getByRole("button", { name: "Iniciar Estudo (2)" }).click();
    await page.waitForURL("**/study/**");

    // Aguarda o chunk lazy + useSuspenseQuery terminarem de montar antes de enviar atalhos de teclado
    await expect(page.getByText(/Restam\s+2/i)).toBeVisible();

    // 1º cartão (NEW) -> Space + 4 (Fácil)
    await page.keyboard.press("Space");
    await expect(page.getByRole("button", { name: /Fácil/i })).toBeVisible();
    await page.keyboard.press("4");

    // Aguarda avanço para o 2º cartão (REVIEW) -> Space + 4 (Fácil)
    await expect(page.getByText(/Restam\s+1/i)).toBeVisible();
    await page.keyboard.press("Space");
    await expect(page.getByRole("button", { name: /Fácil/i })).toBeVisible();
    await page.keyboard.press("4");

    await expect(
      page.getByRole("heading", { name: "Você está em dia!" }),
    ).toBeVisible();

    const feedback = page.getByTestId("post-session-feedback");
    await expect(feedback).toBeVisible();
    await expect(feedback).toContainText(/hipocampo/i);
    await expect(feedback).toContainText(/102 de 100 revisões hoje/i);

    // Escape retorna ao Dashboard, que passa a exibir o alerta suave anti-cramming (RN11)
    await page.keyboard.press("Escape");
    await page.waitForURL("**/dashboard");

    await expect(page.getByTestId("cramming-alert-banner")).toBeVisible();
    await expect(page.getByTestId("consistency-multiplier-badge")).toHaveText(
      /1x \(freio anti-cramming\)/i,
    );
  });
});
