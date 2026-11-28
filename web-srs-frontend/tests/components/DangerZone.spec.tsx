import { MockedProvider } from "@apollo/client/testing/react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { DangerZone } from "../../src/components/settings/DangerZone";
import {
  AuthContext,
  type AuthContextData,
} from "../../src/context/AuthContext";
import { ToastProvider } from "../../src/context/ToastProvider";
import { ANONYMIZE_ME } from "../../src/lib/graphql/settings";

describe("Integração do Componente: DangerZone (RF15 / LGPD)", () => {
  it("deve executar anonymizeMe, delegar limpeza ao logout do AuthProvider, fechar o modal e redirecionar para '/'", async () => {
    const user = userEvent.setup();
    const mockLogout = vi.fn().mockResolvedValue(undefined);
    const mockOnClose = vi.fn();

    const authContextValue: AuthContextData = {
      session: null,
      user: null,
      loading: false,
      logout: mockLogout,
    };

    const mocks = [
      {
        request: { query: ANONYMIZE_ME },
        result: { data: { anonymizeMe: true } },
      },
    ];

    render(
      <MockedProvider mocks={mocks}>
        <AuthContext value={authContextValue}>
          <ToastProvider>
            <MemoryRouter initialEntries={["/dashboard"]}>
              <Routes>
                <Route
                  path="/dashboard"
                  element={<DangerZone onClose={mockOnClose} />}
                />
                <Route path="/" element={<div>Página Inicial</div>} />
              </Routes>
            </MemoryRouter>
          </ToastProvider>
        </AuthContext>
      </MockedProvider>,
    );

    await user.click(screen.getByRole("button", { name: "Excluir Conta" }));
    await user.click(
      screen.getByRole("button", { name: "Confirmar Exclusão" }),
    );

    await waitFor(() => {
      expect(mockLogout).toHaveBeenCalledTimes(1);
      expect(mockLogout).toHaveBeenCalledWith({ localOnly: true });
      expect(mockOnClose).toHaveBeenCalledTimes(1);
      expect(
        screen.getByText(/Direito ao esquecimento exercido/i),
      ).toBeInTheDocument();
      expect(screen.getByText("Página Inicial")).toBeInTheDocument();
    });
  });

  it("deve exibir toast de erro e preservar sessão/modal caso anonymizeMe falhe", async () => {
    const user = userEvent.setup();
    const mockLogout = vi.fn().mockResolvedValue(undefined);
    const mockOnClose = vi.fn();

    const authContextValue: AuthContextData = {
      session: null,
      user: null,
      loading: false,
      logout: mockLogout,
    };

    const mocks = [
      {
        request: { query: ANONYMIZE_ME },
        error: new Error("Falha de rede simulada"),
      },
    ];

    render(
      <MockedProvider mocks={mocks}>
        <AuthContext value={authContextValue}>
          <ToastProvider>
            <MemoryRouter initialEntries={["/dashboard"]}>
              <Routes>
                <Route
                  path="/dashboard"
                  element={<DangerZone onClose={mockOnClose} />}
                />
                <Route path="/" element={<div>Página Inicial</div>} />
              </Routes>
            </MemoryRouter>
          </ToastProvider>
        </AuthContext>
      </MockedProvider>,
    );

    await user.click(screen.getByRole("button", { name: "Excluir Conta" }));
    await user.click(
      screen.getByRole("button", { name: "Confirmar Exclusão" }),
    );

    await waitFor(() => {
      expect(
        screen.getByText(/Erro na deleção de conta: Falha de rede simulada/i),
      ).toBeInTheDocument();
    });

    expect(mockLogout).not.toHaveBeenCalled();
    expect(mockOnClose).not.toHaveBeenCalled();
  });
});
