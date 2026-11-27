import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "../../src/context/ToastProvider";
import { Login } from "../../src/pages/Login";

type AuthChangeCallback = (event: string, session: unknown) => void;

const {
  mockResetPasswordForEmail,
  mockUpdateUser,
  mockSignInWithPassword,
  mockSignUp,
  mockUnsubscribe,
  authListeners,
} = vi.hoisted(() => ({
  mockResetPasswordForEmail: vi.fn(),
  mockUpdateUser: vi.fn(),
  mockSignInWithPassword: vi.fn(),
  mockSignUp: vi.fn(),
  mockUnsubscribe: vi.fn(),
  authListeners: [] as AuthChangeCallback[],
}));

vi.mock("../../src/lib/supabaseClient", () => ({
  supabase: {
    auth: {
      resetPasswordForEmail: mockResetPasswordForEmail,
      updateUser: mockUpdateUser,
      signInWithPassword: mockSignInWithPassword,
      signUp: mockSignUp,
      onAuthStateChange: vi.fn((callback: AuthChangeCallback) => {
        authListeners.push(callback);
        return {
          data: {
            subscription: {
              unsubscribe: mockUnsubscribe,
            },
          },
        };
      }),
    },
  },
}));

describe("Integração da Rota: Login e Recuperação de Senha (RF16)", () => {
  const renderLogin = () =>
    render(
      <ToastProvider>
        <MemoryRouter initialEntries={["/login"]}>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/dashboard" element={<div>Dashboard Principal</div>} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>,
    );

  beforeEach(() => {
    vi.clearAllMocks();
    authListeners.length = 0;
    mockResetPasswordForEmail.mockResolvedValue({ data: {}, error: null });
    mockUpdateUser.mockResolvedValue({ data: { user: {} }, error: null });
  });

  afterEach(() => {
    window.history.replaceState(null, "", "/");
  });

  it("deve enviar link de recuperação apontando redirectTo para /login", async () => {
    const user = userEvent.setup();
    renderLogin();

    await user.click(
      screen.getByRole("button", { name: "Esqueci minha senha" }),
    );
    await user.type(screen.getByLabelText("E-mail"), "aluno@uvv.br");
    await user.click(screen.getByRole("button", { name: "Enviar Link" }));

    await waitFor(() => {
      expect(mockResetPasswordForEmail).toHaveBeenCalledWith("aluno@uvv.br", {
        redirectTo: `${window.location.origin}/login`,
      });
    });

    expect(
      screen.getByText(/Instruções de recuperação enviadas para o seu e-mail/i),
    ).toBeInTheDocument();
  });

  it("deve alternar para RESET_PASSWORD no evento PASSWORD_RECOVERY, validar confirmação e salvar nova senha", async () => {
    const user = userEvent.setup();
    renderLogin();

    expect(authListeners.length).toBeGreaterThan(0);

    act(() => {
      authListeners[0]("PASSWORD_RECOVERY", null);
    });

    expect(
      screen.getByRole("heading", { name: "Redefinir Senha" }),
    ).toBeInTheDocument();

    // Testa bloqueio local quando a confirmação diverge (sem acionar Supabase)
    await user.type(screen.getByLabelText("Nova Senha"), "novaSenha123");
    await user.type(
      screen.getByLabelText("Confirmar Nova Senha"),
      "outraSenha123",
    );
    await user.click(
      screen.getByRole("button", { name: "Salvar Nova Senha" }),
    );

    expect(
      screen.getByText("As senhas informadas não conferem."),
    ).toBeInTheDocument();
    expect(mockUpdateUser).not.toHaveBeenCalled();

    // Corrige confirmação e envia ao Supabase Auth
    const confirmInput = screen.getByLabelText("Confirmar Nova Senha");
    await user.clear(confirmInput);
    await user.type(confirmInput, "novaSenha123");
    await user.click(
      screen.getByRole("button", { name: "Salvar Nova Senha" }),
    );

    await waitFor(() => {
      expect(mockUpdateUser).toHaveBeenCalledWith({
        password: "novaSenha123",
      });
      expect(screen.getByText("Dashboard Principal")).toBeInTheDocument();
    });
  });

  it("deve iniciar diretamente no modo Redefinir Senha quando a URL contiver type=recovery", () => {
    window.history.replaceState(
      null,
      "",
      "/login#access_token=tok&type=recovery",
    );

    renderLogin();

    expect(
      screen.getByRole("heading", { name: "Redefinir Senha" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Nova Senha")).toBeInTheDocument();
    expect(screen.getByLabelText("Confirmar Nova Senha")).toBeInTheDocument();
  });
});
