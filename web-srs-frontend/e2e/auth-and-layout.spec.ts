import { expect, test } from "@playwright/test";
import { loginAsTestStudent, setupMockBackend } from "./helpers/mock-backend";

test.describe("Autenticação, Redirecionamento e Invariantes Visuais (RF01 / RF16 / UI01 / UI02)", () => {
  test("deve redirecionar rota protegida, autenticar no Dashboard e validar Flexbox (UI01) + Header claro (UI02)", async ({
    page,
  }) => {
    await setupMockBackend(page);

    // 1. Usuário não autenticado acessando `/dashboard` deve ser redirecionado a `/login`
    await page.goto("/dashboard");
    await page.waitForURL("**/login");
    await expect(
      page.getByRole("heading", { name: "Bem-vindo de volta" }),
    ).toBeVisible();

    // 2. Realiza login pelo formulário real e valida carregamento completo do Dashboard
    await loginAsTestStudent(page);
    await expect(page.getByText("9", { exact: true }).first()).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "FSRS & Ciência Cognitiva" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Iniciar Estudo (2)" }),
    ).toBeVisible();
    await expect(page.getByText(/Baralhos Arquivados \(1\)/i)).toBeVisible();
    await expect(page.getByText("Baralho Arquivado E2E")).toBeVisible();

    // 3. Auditoria DOM em navegador real — UI01: proibido qualquer CSS Grid
    const gridCount = await page.evaluate(() => {
      const elements = Array.from(document.querySelectorAll("*"));
      return elements.filter((el) => {
        const display = window.getComputedStyle(el).display;
        return display === "grid" || display === "inline-grid";
      }).length;
    });
    expect(gridCount).toBe(0);

    // 4. Auditoria DOM em navegador real — UI02: Header estático claro (#FFFFFF)
    const headerBg = await page
      .locator("header")
      .first()
      .evaluate((el) => window.getComputedStyle(el).backgroundColor);
    expect(headerBg).toBe("rgb(255, 255, 255)");
  });

  test("deve executar recuperação de senha e detectar link PASSWORD_RECOVERY via URL (RF16)", async ({
    page,
  }) => {
    const state = await setupMockBackend(page);

    await page.goto("/login");
    await page.getByRole("button", { name: "Esqueci minha senha" }).click();
    await expect(
      page.getByRole("heading", { name: "Recuperar Senha" }),
    ).toBeVisible();

    await page.locator("#email").fill("recuperacao@uvv.br");
    await page.getByRole("button", { name: "Enviar Link" }).click();

    await expect(
      page.getByText("Instruções de recuperação enviadas para o seu e-mail."),
    ).toBeVisible();
    expect(state.recoverEmails).toContain("recuperacao@uvv.br");

    // Simula abertura pelo link de recuperação emitido pelo Supabase Auth
    await page.goto("/login?type=recovery");
    await expect(
      page.getByRole("heading", { name: "Redefinir Senha" }),
    ).toBeVisible();
    await expect(page.getByLabel("Nova Senha", { exact: true })).toBeVisible();
    await expect(
      page.getByLabel("Confirmar Nova Senha", { exact: true }),
    ).toBeVisible();
  });
});
