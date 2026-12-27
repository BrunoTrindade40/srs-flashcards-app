import { MockedProvider } from "@apollo/client/testing/react";
import type { User } from "@supabase/supabase-js";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { Header } from "../../src/components/Header";
import {
  AuthContext,
  type AuthContextData,
} from "../../src/context/AuthContext";
import { ToastProvider } from "../../src/context/ToastProvider";
import { GET_DAILY_STUDY_POLICY } from "../../src/lib/graphql/study";

const mockAuthUser: User = {
  id: "auth-user-1",
  app_metadata: {},
  user_metadata: {},
  aud: "authenticated",
  created_at: "2026-10-01T00:00:00.000Z",
};

const makeAuthContext = (user: User | null): AuthContextData => ({
  session: null,
  user,
  loading: false,
  logout: vi.fn().mockResolvedValue(undefined),
});

const makePolicyMock = (chaosDueCount: number) => ({
  request: { query: GET_DAILY_STUDY_POLICY },
  result: {
    data: {
      dailyStudyPolicy: {
        __typename: "DailyStudyPolicy" as const,
        baseNewCardLimit: 20,
        effectiveNewCardLimit: 20,
        newCardsSuspended: false,
        isConsolidationDay: false,
        fatiguedYesterday: false,
        yesterdayReviewCount: 0,
        yesterdayFatiguedCount: 0,
        yesterdayErrorRatePercent: 0,
        suspensionReason: "NONE" as const,
        chaosDueCount,
      },
    },
  },
});

describe("Componente: Header (RF09 — Modo Caos visível no mobile e desktop com contagem)", () => {
  it("deve exibir botão Modo Caos visível também em mobile com badge de contagem e navegar para /study/chaos", async () => {
    const user = userEvent.setup();

    render(
      <MockedProvider
        mocks={[makePolicyMock(3)]}
        mockLinkDefaultOptions={{ delay: 0 }}
      >
        <AuthContext value={makeAuthContext(mockAuthUser)}>
          <ToastProvider>
            <MemoryRouter initialEntries={["/dashboard"]}>
              <Routes>
                <Route path="/dashboard" element={<Header />} />
                <Route
                  path="/study/chaos"
                  element={<div data-testid="chaos-route">Rota Modo Caos</div>}
                />
                <Route
                  path="/stats"
                  element={
                    <div data-testid="stats-route">Rota Estatísticas</div>
                  }
                />
              </Routes>
            </MemoryRouter>
          </ToastProvider>
        </AuthContext>
      </MockedProvider>,
    );

    const statsLink = screen.getByRole("link", { name: "Estatísticas" });
    expect(statsLink).toBeVisible();
    expect(statsLink.className).not.toMatch(/(^|\s)hidden(\s|$)/);

    const chaosButton = await screen.findByRole("button", {
      name: "Modo Caos (3)",
    });

    await waitFor(() => {
      expect(chaosButton).toBeEnabled();
    });
    expect(chaosButton.className).not.toMatch(/(^|\s)hidden(\s|$)/);
    expect(screen.getByTestId("chaos-due-badge")).toHaveTextContent("3");

    await user.click(chaosButton);
    expect(await screen.findByTestId("chaos-route")).toBeInTheDocument();
  });

  it("deve navegar para /stats ao clicar no atalho Estatísticas no Header", async () => {
    const user = userEvent.setup();

    render(
      <MockedProvider
        mocks={[makePolicyMock(0)]}
        mockLinkDefaultOptions={{ delay: 0 }}
      >
        <AuthContext value={makeAuthContext(mockAuthUser)}>
          <ToastProvider>
            <MemoryRouter initialEntries={["/dashboard"]}>
              <Routes>
                <Route path="/dashboard" element={<Header />} />
                <Route
                  path="/stats"
                  element={
                    <div data-testid="stats-route">Rota Estatísticas</div>
                  }
                />
              </Routes>
            </MemoryRouter>
          </ToastProvider>
        </AuthContext>
      </MockedProvider>,
    );

    await user.click(screen.getByRole("link", { name: "Estatísticas" }));
    expect(await screen.findByTestId("stats-route")).toBeInTheDocument();
  });

  it("deve manter o botão Modo Caos visível e desabilitado quando chaosDueCount for 0", async () => {
    render(
      <MockedProvider
        mocks={[makePolicyMock(0)]}
        mockLinkDefaultOptions={{ delay: 0 }}
      >
        <AuthContext value={makeAuthContext(mockAuthUser)}>
          <ToastProvider>
            <MemoryRouter initialEntries={["/dashboard"]}>
              <Header />
            </MemoryRouter>
          </ToastProvider>
        </AuthContext>
      </MockedProvider>,
    );

    const chaosButton = await screen.findByRole("button", {
      name: "Modo Caos (0)",
    });
    expect(chaosButton).toBeDisabled();
    expect(screen.getByTestId("chaos-due-badge")).toHaveTextContent("0");
  });

  it("não deve exibir controles privados ou Modo Caos quando não houver usuário autenticado", () => {
    render(
      <MockedProvider mocks={[]} mockLinkDefaultOptions={{ delay: 0 }}>
        <AuthContext value={makeAuthContext(null)}>
          <ToastProvider>
            <MemoryRouter initialEntries={["/login"]}>
              <Header />
            </MemoryRouter>
          </ToastProvider>
        </AuthContext>
      </MockedProvider>,
    );

    expect(
      screen.queryByRole("button", { name: /Modo Caos/i }),
    ).not.toBeInTheDocument();
  });
});
