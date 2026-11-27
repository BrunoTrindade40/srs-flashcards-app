import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "../../src/context/ToastProvider";
import { CredentialsForm } from "../../src/components/settings/CredentialsForm";

const { mockUpdateUser } = vi.hoisted(() => ({
  mockUpdateUser: vi.fn(),
}));

vi.mock("../../src/lib/supabaseClient", () => ({
  supabase: {
    auth: {
      updateUser: mockUpdateUser,
    },
  },
}));

describe("Componente: CredentialsForm (RF16)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUpdateUser.mockResolvedValue({ data: { user: {} }, error: null });
  });

  const renderForm = (onClose = vi.fn()) => ({
    onClose,
    ...render(
      <ToastProvider>
        <CredentialsForm onClose={onClose} />
      </ToastProvider>,
    ),
  });

  it("deve orientar confirmação por link ao alterar apenas o e-mail", async () => {
    const user = userEvent.setup();
    const { onClose } = renderForm();

    await user.type(
      screen.getByPlaceholderText("Alterar e-mail..."),
      "novo@uvv.br",
    );
    await user.click(
      screen.getByRole("button", { name: "Atualizar Credenciais" }),
    );

    await waitFor(() => {
      expect(mockUpdateUser).toHaveBeenCalledWith({ email: "novo@uvv.br" });
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    expect(
      screen.getByText(
        "Solicitação enviada! Confirme o link no seu e-mail para concluir a alteração.",
      ),
    ).toBeInTheDocument();
  });

  it("deve confirmar alteração direta ao atualizar apenas a senha", async () => {
    const user = userEvent.setup();
    const { onClose } = renderForm();

    await user.type(
      screen.getByPlaceholderText("Alterar senha..."),
      "novaSenha123",
    );
    await user.click(
      screen.getByRole("button", { name: "Atualizar Credenciais" }),
    );

    await waitFor(() => {
      expect(mockUpdateUser).toHaveBeenCalledWith({ password: "novaSenha123" });
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    expect(
      screen.getByText("Senha atualizada com sucesso!"),
    ).toBeInTheDocument();
  });

  it("deve exibir aviso combinado quando senha e e-mail forem alterados juntos", async () => {
    const user = userEvent.setup();
    const { onClose } = renderForm();

    await user.type(
      screen.getByPlaceholderText("Alterar e-mail..."),
      "novo@uvv.br",
    );
    await user.type(
      screen.getByPlaceholderText("Alterar senha..."),
      "novaSenha123",
    );
    await user.click(
      screen.getByRole("button", { name: "Atualizar Credenciais" }),
    );

    await waitFor(() => {
      expect(mockUpdateUser).toHaveBeenCalledWith({
        email: "novo@uvv.br",
        password: "novaSenha123",
      });
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    expect(
      screen.getByText(
        "Senha atualizada! Verifique sua caixa de entrada para confirmar a troca de e-mail.",
      ),
    ).toBeInTheDocument();
  });
});
