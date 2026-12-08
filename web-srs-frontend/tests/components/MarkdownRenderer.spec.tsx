import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const markdownMockState = vi.hoisted(() => ({
  shouldThrow: false,
}));

// Intercepta ReactMarkdown apenas quando o teste quiser validar o MarkdownErrorBoundary
vi.mock("react-markdown", async () => {
  const actual =
    await vi.importActual<typeof import("react-markdown")>("react-markdown");
  const ActualMarkdown = actual.default;

  const MockedReactMarkdown = (
    props: React.ComponentProps<typeof ActualMarkdown>,
  ) => {
    if (markdownMockState.shouldThrow) {
      throw new Error("AST corrompida no teste");
    }
    return <ActualMarkdown {...props} />;
  };

  return {
    ...actual,
    default: MockedReactMarkdown,
  };
});

import { MarkdownRenderer } from "../../src/components/MarkdownRenderer";

describe("Componente: MarkdownRenderer (GFM, KaTeX e ErrorBoundary)", () => {
  it("deve renderizar Markdown GFM, equação LaTeX com KaTeX e aplicar className customizada", () => {
    const markdown = [
      "Conceito **FSRS-6** com fórmula inline $R(t) = e^{-t/S}$.",
      "",
      "| Métrica | Papel |",
      "| --- | --- |",
      "| S | Estabilidade |",
    ].join("\n");

    const { container } = render(
      <MarkdownRenderer content={markdown} className="text-base custom-card" />,
    );

    const rootDiv = container.firstElementChild;
    expect(rootDiv).toHaveClass("custom-card", "text-base");

    const boldElement = screen.getByText("FSRS-6");
    expect(boldElement.tagName).toBe("STRONG");

    expect(container.querySelector("table")).not.toBeNull();
    expect(container.querySelector(".katex")).not.toBeNull();
  });

  it("deve distinguir código inline, bloco com badge de linguagem e bloco multilinha sem linguagem", () => {
    // 1. Código inline
    const inlineRender = render(
      <MarkdownRenderer content="Use `const x = 1` aqui" />,
    );
    const inlineCode = screen.getByText("const x = 1");
    expect(inlineCode.tagName).toBe("CODE");
    expect(inlineCode).toHaveClass("bg-amber-500/10");
    expect(inlineRender.container.querySelector("pre")).toBeNull();
    inlineRender.unmount();

    // 2. Bloco com linguagem (deve exibir badge e manter classe language-ts)
    const langBlockMarkdown = ["```ts", "const score = 42;", "```"].join("\n");
    const langRender = render(<MarkdownRenderer content={langBlockMarkdown} />);
    const langPre = langRender.container.querySelector("pre");
    expect(langPre).not.toBeNull();
    expect(screen.getByText("ts")).toBeInTheDocument();
    const langCode = langPre?.querySelector("code");
    expect(langCode).toHaveClass("language-ts");
    langRender.unmount();

    // 3. Bloco multilinha sem linguagem (deve usar <pre>, sem badge de linguagem)
    const plainBlockMarkdown = ["```", "linha 1", "linha 2", "```"].join("\n");
    const plainRender = render(
      <MarkdownRenderer content={plainBlockMarkdown} />,
    );
    const plainPre = plainRender.container.querySelector("pre");
    expect(plainPre).not.toBeNull();
    expect(plainPre?.querySelector("span")).toBeNull();
    const plainCode = plainPre?.querySelector("code");
    expect(plainCode).not.toBeNull();
    expect(plainCode).not.toHaveClass("bg-amber-500/10");
  });

  it("deve capturar falhas sintáticas no MarkdownErrorBoundary e exibir cartão de fallback seguro", () => {
    const consoleErrorSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);

    markdownMockState.shouldThrow = true;
    try {
      render(<MarkdownRenderer content="Conteúdo inválido" />);

      expect(
        screen.getByText("Falha de Renderização Visual"),
      ).toBeInTheDocument();
      expect(screen.getByText("AST corrompida no teste")).toBeInTheDocument();
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        "Falha ao renderizar Markdown/LaTeX:",
        "AST corrompida no teste",
        expect.objectContaining({
          componentStack: expect.any(String),
        }),
      );
    } finally {
      markdownMockState.shouldThrow = false;
      consoleErrorSpy.mockRestore();
    }
  });
});
