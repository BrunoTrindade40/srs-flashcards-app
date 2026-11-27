import type { Session, User } from "@supabase/supabase-js";
import { createContext } from "react";

export interface LogoutOptions {
  /**
   * Quando true, limpa apenas a sessão local (`scope: "local"`) sem disparar
   * `POST /auth/v1/logout?scope=global` no servidor Supabase — ideal logo após
   * o Hard Delete LGPD da conta, quando o usuário já não existe no Supabase Auth.
   */
  localOnly?: boolean;
}

export interface AuthContextData {
  session: Session | null;
  user: User | null;
  loading: boolean;
  // 🔴 CRÍTICO CORRIGIDO: Assinatura estrita do método adicionada ao contrato.
  logout: (options?: LogoutOptions) => Promise<void>;
}

// React 19 Strict: Inicializado com null, sem hacks de type assertion.
export const AuthContext = createContext<AuthContextData | null>(null);