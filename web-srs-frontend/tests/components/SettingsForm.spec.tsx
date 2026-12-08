import { useQuery } from "@apollo/client/react";
import { MockedProvider } from "@apollo/client/testing/react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { SettingsForm } from "../../src/components/settings/SettingsForm";
import type { UserSettings } from "../../src/components/settings/SettingsForm.types";
import { ToastProvider } from "../../src/context/ToastProvider";
import { GET_MY_DECKS } from "../../src/lib/graphql/deck";
import { UPDATE_MY_SETTINGS } from "../../src/lib/graphql/settings";

const browserTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;

const baseSettings: UserSettings = {
  __typename: "User",
  id: "user-uuid-1",
  name: "Bruno",
  currentStreak: 5,
  dailyNewCardLimit: 20,
  maxDailyReviews: 100,
  timezone: browserTimezone,
  dailyRolloverTime: "04:00",
};

// Componente auxiliar local que mantém apenas GetMyDecks ativa (simulando o Dashboard),
// permitindo verificar se SettingsForm refaz apenas queries montadas sem emitir warning para GetDeckDetails.
const ActiveDecksSubscriber = () => {
  const { data } = useQuery(GET_MY_DECKS, {
    fetchPolicy: "cache-and-network",
  });
  const dueCount = data?.myDecks[0]?.dueCardsCount;

  return (
    <div data-testid="active-decks-observer">
      {dueCount !== undefined ? `Pendentes: ${dueCount}` : "Carregando fila"}
    </div>
  );
};

describe("Componente: SettingsForm (RN01 / RN06 / Apollo v4 Refetch)", () => {
  it("deve alertar divergência de fuso horário e oferecer a opção do navegador atual", () => {
    const divergentTimezone =
      browserTimezone === "UTC" ? "America/Sao_Paulo" : "UTC";

    render(
      <MockedProvider mocks={[]} mockLinkDefaultOptions={{ delay: 0 }}>
        <ToastProvider>
          <SettingsForm
            initialData={{ ...baseSettings, timezone: divergentTimezone }}
            onClose={vi.fn()}
          />
        </ToastProvider>
      </MockedProvider>,
    );

    expect(
      screen.getByText(/Você está em um fuso diferente/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("option", { name: `${browserTimezone} (Atual)` }),
    ).toBeInTheDocument();
  });

  it("deve bloquear metas inválidas via validateSettingsInput sem fechar o formulário", () => {
    const onClose = vi.fn();

    const { container } = render(
      <MockedProvider mocks={[]} mockLinkDefaultOptions={{ delay: 0 }}>
        <ToastProvider>
          <SettingsForm initialData={baseSettings} onClose={onClose} />
        </ToastProvider>
      </MockedProvider>,
    );

    const dailyNewInput = container.querySelector<HTMLInputElement>(
      'input[name="dailyNewCardLimit"]',
    );
    const form = container.querySelector("form");
    if (!dailyNewInput || !form) {
      throw new Error("Formulário ou campo de limite não encontrado.");
    }

    // Usa fireEvent.submit para contornar a validação nativa HTML5 max="500" e testar o Bouncer JS
    fireEvent.change(dailyNewInput, { target: { value: "999" } });
    fireEvent.submit(form);

    expect(
      screen.getByText("O limite de novos cartões deve estar entre 0 e 500."),
    ).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("deve salvar otimisticamente, refazer apenas queries ativas (GetMyDecks) e não emitir warning de query inativa", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const warnSpy = vi.spyOn(console, "warn");

    const buildDeckMock = (dueCardsCount: number) => ({
      request: { query: GET_MY_DECKS },
      result: {
        data: {
          myDecks: [
            {
              __typename: "Deck" as const,
              id: "deck-1",
              title: "Engenharia",
              description: null,
              sourceLanguage: "pt-BR",
              targetLanguage: null,
              isArchived: false,
              dueCardsCount,
              _count: {
                __typename: "DeckCount" as const,
                flashcards: 10,
              },
            },
          ],
        },
      },
    });

    const mocks = [
      buildDeckMock(5),
      {
        request: {
          query: UPDATE_MY_SETTINGS,
          variables: {
            data: {
              dailyNewCardLimit: 15,
              maxDailyReviews: 100,
              timezone: browserTimezone,
              dailyRolloverTime: "03:30",
            },
          },
        },
        result: {
          data: {
            updateMySettings: {
              __typename: "User" as const,
              id: "user-uuid-1",
              dailyNewCardLimit: 15,
              maxDailyReviews: 100,
              timezone: browserTimezone,
              dailyRolloverTime: "03:30",
            },
          },
        },
      },
      // Segundo mock consumido exclusivamente pelo refetch de GetMyDecks após UPDATE_MY_SETTINGS
      buildDeckMock(3),
    ];

    try {
      const { container } = render(
        <MockedProvider mocks={mocks} mockLinkDefaultOptions={{ delay: 0 }}>
          <ToastProvider>
            <ActiveDecksSubscriber />
            <SettingsForm initialData={baseSettings} onClose={onClose} />
          </ToastProvider>
        </MockedProvider>,
      );

      // Aguarda GetMyDecks registrar-se como ObservableQuery ativa antes de salvar Ajustes
      expect(await screen.findByText("Pendentes: 5")).toBeInTheDocument();

      const dailyNewInput = container.querySelector<HTMLInputElement>(
        'input[name="dailyNewCardLimit"]',
      );
      const rolloverInput = container.querySelector<HTMLInputElement>(
        'input[name="dailyRolloverTime"]',
      );
      if (!dailyNewInput || !rolloverInput) {
        throw new Error("Campos de configuração não encontrados.");
      }

      await user.clear(dailyNewInput);
      await user.paste("15");
      fireEvent.change(rolloverInput, { target: { value: "03:30" } });

      await user.click(
        screen.getByRole("button", { name: "Salvar Alterações" }),
      );

      expect(
        screen.getByText("Configurações atualizadas!"),
      ).toBeInTheDocument();
      expect(onClose).toHaveBeenCalledTimes(1);

      // Confirma que GetMyDecks foi reexecutada pelo refetchQueries filtrado
      expect(await screen.findByText("Pendentes: 3")).toBeInTheDocument();

      const unknownQueryWarnings = warnSpy.mock.calls.filter((args) =>
        args.some(
          (arg) =>
            typeof arg === "string" && arg.includes("Unknown query named"),
        ),
      );
      expect(unknownQueryWarnings).toEqual([]);
    } finally {
      warnSpy.mockRestore();
    }
  });

  it("deve notificar rollback otimista via toast de erro quando UPDATE_MY_SETTINGS falhar na rede", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    const mocks = [
      {
        request: {
          query: UPDATE_MY_SETTINGS,
          variables: {
            data: {
              dailyNewCardLimit: 20,
              maxDailyReviews: 100,
              timezone: browserTimezone,
              dailyRolloverTime: "04:00",
            },
          },
        },
        error: new Error("Falha no servidor"),
      },
    ];

    render(
      <MockedProvider mocks={mocks} mockLinkDefaultOptions={{ delay: 0 }}>
        <ToastProvider>
          <SettingsForm initialData={baseSettings} onClose={onClose} />
        </ToastProvider>
      </MockedProvider>,
    );

    await user.click(screen.getByRole("button", { name: "Salvar Alterações" }));

    await waitFor(() => {
      expect(
        screen.getByText(
          "Erro de rede. A ação foi revertida: Falha no servidor",
        ),
      ).toBeInTheDocument();
    });
  });
});
