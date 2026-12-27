import React, { useState, useCallback } from "react";
import { useQuery } from "@apollo/client/react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { GET_DAILY_STUDY_POLICY } from "../lib/graphql/study";
import { SettingsModal } from "./SettingsModal";

// SRP ESTRITO: O Header atua como Ancoragem Visual global (UI02) e atalho do Modo Chaos (RF09).
export const Header: React.FC = () => {
  const { user, logout } = useAuth();
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const navigate = useNavigate();
  const location = useLocation();
  const isStatsActive = location.pathname === "/stats";

  // Deduplicada no InMemoryCache com o Dashboard/DeckDetails; skip evita chamada antes do login.
  const { data: policyData } = useQuery(GET_DAILY_STUDY_POLICY, {
    skip: user === null,
    fetchPolicy: "cache-and-network",
  });

  const chaosDueCount = policyData?.dailyStudyPolicy?.chaosDueCount ?? 0;
  const hasChaosCards = chaosDueCount > 0;

  // Inversão de Controle: UI apenas emite intenções e roteia mediante sucesso
  const handleLogout = async () => {
    try {
      await logout();
      navigate("/"); // Redirecionamento blindado pela garantia da camada lógica
    } catch (error: unknown) {
      if (error instanceof Error) {
        console.error(
          "Falha visual ao despachar a intenção de logout:",
          error.message,
        );
      }
    }
  };

  const handleOpenChaosMode = useCallback(() => {
    if (!hasChaosCards) return;
    navigate("/study/chaos");
  }, [hasChaosCards, navigate]);

  // Estabilização Referencial (O(1)) combatendo Thrashing de DOM no modal filho
  const closeSettings = useCallback(() => setIsSettingsOpen(false), []);

  return (
    <header className="w-full bg-white border-b border-slate-200 px-4 py-3 shadow-sm sticky top-0 z-40">
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/dashboard"
          className="flex items-center gap-2 group transition-all"
        >
          <span className="text-2xl">🧠</span>
          <span className="font-extrabold text-slate-900 text-lg group-hover:text-amber-600 transition-colors">
            FlashCards{" "}
            <span className="text-amber-600 text-xs font-mono font-normal">
              FSRS
            </span>
          </span>
        </Link>

        {/* Padrão Booleano Absoluto contra vazamento numérico no React 19 */}
        {user !== null && (
          <div className="flex items-center gap-2 sm:gap-3">
            {/* RF06: Atalho de Estatísticas visível em desktop e mobile */}
            <Link
              to="/stats"
              aria-label="Estatísticas"
              title="Painel de Estatísticas, Retenção e Janela de Foco"
              className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg border text-xs font-bold transition-colors ${
                isStatsActive
                  ? "bg-sky-50 text-sky-700 border-sky-300"
                  : "bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-slate-900 border-slate-200"
              }`}
            >
              <span aria-hidden="true">📊</span>
              <span className="hidden sm:inline">Estatísticas</span>
            </Link>

            {/* RF09: Visível tanto em desktop quanto em mobile, com contagem real SSOT */}
            <button
              type="button"
              onClick={handleOpenChaosMode}
              disabled={!hasChaosCards}
              aria-label={`Modo Caos (${chaosDueCount})`}
              title={
                hasChaosCards
                  ? `Iniciar Modo Caos com ${chaosDueCount} ${chaosDueCount === 1 ? "cartão pendente" : "cartões pendentes"}`
                  : "Nenhum cartão pendente em revisão para o Modo Caos"
              }
              className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg border text-xs font-bold transition-colors ${
                hasChaosCards
                  ? "bg-violet-50 hover:bg-violet-100 text-violet-700 border-violet-200 cursor-pointer"
                  : "bg-slate-50 text-slate-400 border-slate-200 cursor-not-allowed opacity-75"
              }`}
            >
              <span aria-hidden="true">🎲</span>
              <span className="hidden sm:inline">Modo Caos</span>
              <span
                data-testid="chaos-due-badge"
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono leading-none ${
                  hasChaosCards
                    ? "bg-violet-600 text-white"
                    : "bg-slate-200 text-slate-500"
                }`}
              >
                {chaosDueCount}
              </span>
            </button>

            <button
              onClick={() => setIsSettingsOpen(true)}
              className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900 rounded-lg border border-slate-200 transition-colors cursor-pointer text-xs font-semibold flex items-center gap-1.5"
              title="Ajustes da Conta e Limites Cognitivos"
            >
              <span>⚙️</span>
              <span className="hidden md:inline">Ajustes</span>
            </button>

            <button
              onClick={handleLogout}
              className="px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-600 hover:text-red-700 rounded-lg border border-red-200 transition-colors cursor-pointer text-xs font-bold"
            >
              Sair
            </button>
          </div>
        )}
      </div>

      {/* Montagem Condicional: Desmontagem estrita de Tear-Down na Memória RAM */}
      {isSettingsOpen && <SettingsModal onClose={closeSettings} />}
    </header>
  );
};
