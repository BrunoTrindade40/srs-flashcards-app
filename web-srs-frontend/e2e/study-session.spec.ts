import { expect, test } from "@playwright/test";
import { loginAsTestStudent, setupMockBackend } from "./helpers/mock-backend";

test.describe("Sessão de Estudo FSRS-6 no Navegador (RF04 / RF05 / RF10 / RN03 / UI02 / UI04)", () => {
  test("deve renderizar KaTeX, revelar com Espaço sem Scroll Jump, aplicar Learn Ahead (RN03) e voltar com Escape", async ({
    page,
  }) => {
    const state = await setupMockBackend(page);
    await loginAsTestStudent(page);

    await page.getByRole("button", { name: "Iniciar Estudo (2)" }).click();
    await page.waitForURL("**/study/**");

    // UI02: StudyHeader branco estático e contagem inicial
    const studyHeaderBg = await page
      .locator("header")
      .first()
      .evaluate((el) => window.getComputedStyle(el).backgroundColor);
    expect(studyHeaderBg).toBe("rgb(255, 255, 255)");
    await expect(page.getByText(/Restam\s+2/i)).toBeVisible();

    // UI01: zero CSS Grid dentro do modo imersivo de estudo
    const studyGridCount = await page.evaluate(() => {
      const elements = Array.from(document.querySelectorAll("*"));
      return elements.filter((el) => {
        const display = window.getComputedStyle(el).display;
        return display === "grid" || display === "inline-grid";
      }).length;
    });
    expect(studyGridCount).toBe(0);

    // RF10: fórmula LaTeX do primeiro cartão renderizada via KaTeX no DOM
    await expect(page.locator(".katex").first()).toBeVisible();
    await expect(page.getByText(/recuperabilidade/i)).toBeVisible();

    // UI04: tecla Espaço revela o verso sem provocar Scroll Jump
    await page.keyboard.press("Space");
    await expect(page.getByText("Resposta", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: /Errei/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Difícil/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Bom/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Fácil/i })).toBeVisible();

    const scrollYAfterSpace = await page.evaluate(() => window.scrollY);
    expect(scrollYAfterSpace).toBe(0);

    // RN03 (Learn Ahead): avaliar cartão NEW com 3 (Bom) avança para LEARNING e mantém na fila
    await page.keyboard.press("3");
    await expect(page.getByText(/Active Recall/i)).toBeVisible();
    await expect(page.getByText(/Restam\s+2/i)).toBeVisible();

    // Avalia o 2º cartão com Espaço -> 4 (Fácil): gradua para REVIEW e traz o 1º cartão de volta
    await page.keyboard.press("Space");
    await expect(page.getByRole("button", { name: /Fácil/i })).toBeVisible();
    await page.keyboard.press("4");

    // 1º cartão reaparece (Learn Ahead) com contador em 1
    await expect(page.getByText(/Restam\s+1/i)).toBeVisible();
    await expect(page.getByText(/recuperabilidade/i)).toBeVisible();

    // Conclui o 1º cartão com Espaço -> 4 (Fácil) e atinge o Empty State
    await page.keyboard.press("Space");
    await expect(page.getByRole("button", { name: /Fácil/i })).toBeVisible();
    await page.keyboard.press("4");

    await expect(
      page.getByRole("heading", { name: "Você está em dia!" }),
    ).toBeVisible();

    // RF05: garante registro das 3 revisões com latência grampeada entre 0 e 60000 ms
    expect(state.submittedReviews.length).toBeGreaterThanOrEqual(3);
    for (const review of state.submittedReviews) {
      expect(review.reviewDurationMs).toBeGreaterThanOrEqual(0);
      expect(review.reviewDurationMs).toBeLessThanOrEqual(60000);
    }

    // UI04: Escape permanece ativo mesmo no Empty State e devolve ao Dashboard
    await page.keyboard.press("Escape");
    await page.waitForURL("**/dashboard");
  });
});
