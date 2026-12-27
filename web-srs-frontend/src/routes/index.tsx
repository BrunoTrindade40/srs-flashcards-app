import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { MainLayout } from "../components/MainLayout";
import { ProtectedRoute } from "../components/ProtectedRoute";
import { RequireDeckParam } from "../components/RequireDeckParam";
import { RootRedirect } from "../components/RootRedirect";

// Code-splitting por rota via React.lazy para reduzir o chunk inicial antes dos gráficos (RF06)
const Login = lazy(() =>
  import("../pages/Login").then((module) => ({ default: module.Login })),
);
const Dashboard = lazy(() =>
  import("../pages/Dashboard").then((module) => ({
    default: module.Dashboard,
  })),
);
const StatisticsPage = lazy(() =>
  import("../pages/StatisticsPage").then((module) => ({
    default: module.StatisticsPage,
  })),
);
const DeckDetails = lazy(() =>
  import("../pages/DeckDetails").then((module) => ({
    default: module.DeckDetails,
  })),
);
const ChaosStudyPage = lazy(() =>
  import("../pages/ChaosStudyPage").then((module) => ({
    default: module.ChaosStudyPage,
  })),
);
const StudySession = lazy(() =>
  import("../pages/StudySession").then((module) => ({
    default: module.StudySession,
  })),
);

const RouteSuspenseFallback: React.FC = () => (
  <div className="flex flex-col items-center justify-center min-h-screen w-full bg-slate-950 gap-4">
    <div className="text-amber-500 text-4xl animate-pulse">🧠</div>
    <div className="text-slate-400 font-medium text-sm animate-pulse tracking-wider uppercase">
      Carregando módulo cognitivo...
    </div>
  </div>
);

export const AppRoutes: React.FC = () => {
  return (
    <Suspense fallback={<RouteSuspenseFallback />}>
      <Routes>
        {/* 1. Tratamento da URL raiz */}
        <Route path="/" element={<RootRedirect />} />
        {/* 2. Rota Pública de Autenticação */}
        <Route path="/login" element={<Login />} />
        {/* 3. Bloco de Rotas Protegidas por Autenticação */}
        <Route element={<ProtectedRoute />}>
          {/* Sub-bloco com o Header de Navegação Global (Tema Claro) */}
          <Route element={<MainLayout />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/stats" element={<StatisticsPage />} />
            {/* Rota com Validação Declarativa de Parâmetro */}
            <Route element={<RequireDeckParam />}>
              <Route path="/deck/:deckId" element={<DeckDetails />} />
            </Route>
          </Route>
          {/* RF09: Rota estática `/study/chaos` deve preceder `/study/:deckId` para não colidir com `deckId="chaos"` */}
          <Route path="/study/chaos" element={<ChaosStudyPage />} />
          {/* Rota de Foco Profundo (Sem Header) com Validação de Parâmetro */}
          <Route element={<RequireDeckParam />}>
            <Route path="/study/:deckId" element={<StudySession />} />
          </Route>
        </Route>
        {/* 4. Fallback de Segurança para Rotas Inexistentes */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
};
