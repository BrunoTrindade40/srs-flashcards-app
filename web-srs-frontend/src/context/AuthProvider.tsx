import React, {
  useState,
  useEffect,
  useMemo,
  useCallback,
  type PropsWithChildren,
} from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "../lib/supabaseClient";
import { client } from "../lib/apollo"; // SSOT: Instância central do Apollo importada
import { AuthContext, type LogoutOptions } from "./AuthContext";

// SRP ESTRITO: O módulo exporta unicamente o Provedor lógico.
// A interface visual (Header) foi isolada fisicamente.
export const AuthProvider: React.FC<PropsWithChildren> = ({ children }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    // Avaliação Tardia (Lazy) e síncrona do estado
    supabase.auth.getSession().then(({ data: { session: activeSession } }) => {
      setSession(activeSession);
      setUser(activeSession?.user ?? null);
      setLoading(false);
    });

    // Inscrição reativa para mutações de autorização
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, activeSession) => {
      setSession(activeSession);
      setUser(activeSession?.user ?? null);
      setLoading(false);
    });

    // Tear-down estrito prevenindo Stale Closures (Regra 6)
    return () => {
      subscription.unsubscribe();
    };
  }, []);

  // Delegação Estrita de Destruição (Base Canônica §1 e §43):
  // Centraliza o encerramento no Supabase Auth e a limpeza da RAM do Apollo Client.
  const logout = useCallback(async (options?: LogoutOptions): Promise<void> => {
    try {
      if (options?.localOnly) {
        // Após o Hard Delete LGPD no backend, o usuário já foi removido do Supabase Auth;
        // encerrar diretamente com scope local evita a chamada HTTP 403 (`user_not_found`).
        await supabase.auth.signOut({ scope: "local" });
        return;
      }

      const { error } = await supabase.auth.signOut();

      // Fallback defensivo caso o token já esteja revogado/inexistente no servidor.
      if (error) {
        await supabase.auth.signOut({ scope: "local" });
      }
    } catch (error: unknown) {
      if (error instanceof Error) {
        console.error("Falha no colapso sistêmico da sessão:", error.message);
      }
      await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
    } finally {
      // Purga física e síncrona do cache GraphQL na memória RAM (Base Canônica §1 e §43):
      // O bloco `finally` garante que a RAM seja limpa incondicionalmente, mesmo que
      // ocorra erro de rede ou resposta 401/403 após a exclusão da conta.
      await client.clearStore();
    }
  }, []);

  // Memoização rigorosa para bloqueio de re-renders na árvore (Regra 42)
  const contextValue = useMemo(
    () => ({ session, user, loading, logout }),
    [session, user, loading, logout],
  );

  // Utilização nativa da API de Contexto do React 19
  return <AuthContext value={contextValue}>{children}</AuthContext>;
};
