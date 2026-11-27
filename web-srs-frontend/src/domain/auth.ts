export type AuthMode = "LOGIN" | "SIGNUP" | "FORGOT_PASSWORD" | "RESET_PASSWORD";

/**
 * Identifica na URL (hash implícito `#...type=recovery` ou query string PKCE `?type=recovery`)
 * se o estudante acabou de retornar de um link de recuperação de senha do Supabase Auth (RF16).
 */
export function isRecoveryUrl(hash: string, search: string): boolean {
  const hashParams = new URLSearchParams(hash.replace(/^#/, ""));
  const searchParams = new URLSearchParams(search);

  return (
    hashParams.get("type") === "recovery" ||
    searchParams.get("type") === "recovery"
  );
}
