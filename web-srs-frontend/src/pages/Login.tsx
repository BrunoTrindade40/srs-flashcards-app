import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AuthForm } from "../components/AuthForm";
import { isRecoveryUrl, type AuthMode } from "../domain/auth";
// 1. Importação obrigatória da Fonte Única da Verdade (SSOT — Base Canônica §36)
import {
  validateCredentialsInput,
  validatePasswordResetInput,
} from "../domain/validators";
import { useToast } from "../hooks/useToast";
import { supabase } from "../lib/supabaseClient";

export const Login: React.FC = () => {
  const navigate = useNavigate();
  const { showToast } = useToast();

  // Lazy Init: se o estudante abriu a tela pelo link de recuperação do Supabase,
  // iniciamos diretamente no formulário de redefinição sem flash visual do login.
  const [mode, setMode] = useState<AuthMode>(() =>
    isRecoveryUrl(window.location.hash, window.location.search)
      ? "RESET_PASSWORD"
      : "LOGIN",
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const resetFeedback = () => {
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  // RF16: Ouve o evento PASSWORD_RECOVERY emitido pelo Supabase Auth após trocar o código
  // da URL (fluxo implícito ou PKCE) por uma sessão temporária de recuperação.
  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        setMode("RESET_PASSWORD");
        setErrorMsg(null);
        setSuccessMsg(null);
        setPassword("");
        setConfirmPassword("");
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const switchMode = (newMode: AuthMode) => {
    setMode(newMode);
    resetFeedback();
    setPassword("");
    setConfirmPassword("");
  };

  const handleSignIn = async (): Promise<boolean> => {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) throw error;
    return true;
  };

  const handleSignUp = async (): Promise<boolean> => {
    const { error } = await supabase.auth.signUp({ email, password });
    if (error) throw error;
    setSuccessMsg(
      "Conta criada com sucesso! Verifique seu e-mail para confirmação.",
    );
    return false;
  };

  const handleForgotPassword = async (): Promise<boolean> => {
    // RF16: Redireciona obrigatoriamente para `/login`, onde o listener
    // PASSWORD_RECOVERY exibirá o formulário de definição de nova senha.
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/login`,
    });

    if (error) throw error;
    setSuccessMsg("Instruções de recuperação enviadas para o seu e-mail.");
    return false;
  };

  const handleResetPassword = async (): Promise<boolean> => {
    const { error } = await supabase.auth.updateUser({
      password: password.trim(),
    });
    if (error) throw error;

    showToast("Senha redefinida com sucesso!", "success");
    return true;
  };

  const handleSubmit = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();

    // Padrão Bouncer: previne submissões duplicadas (Base Canônica §16)
    if (loading) return;

    resetFeedback();

    // Delegação Estrita de Domínio (Early-Fail — Base Canônica §36)
    const validationError =
      mode === "RESET_PASSWORD"
        ? validatePasswordResetInput(password, confirmPassword)
        : validateCredentialsInput(
            email,
            mode === "FORGOT_PASSWORD" ? "" : password,
          );

    // Aborta localmente sem onerar a rede se o input for inválido
    if (validationError) {
      setErrorMsg(validationError);
      return;
    }

    setLoading(true);

    try {
      let shouldNavigate = false;

      if (mode === "LOGIN") {
        shouldNavigate = await handleSignIn();
      } else if (mode === "SIGNUP") {
        shouldNavigate = await handleSignUp();
      } else if (mode === "FORGOT_PASSWORD") {
        shouldNavigate = await handleForgotPassword();
      } else if (mode === "RESET_PASSWORD") {
        shouldNavigate = await handleResetPassword();
      }

      if (shouldNavigate) {
        // Base Canônica §3: desativa flag de loading estritamente antes do roteamento
        setLoading(false);
        navigate("/dashboard", { replace: true });
      } else {
        setLoading(false);
      }
    } catch (err: unknown) {
      // Type Guard estrito + Anti-Silent Fail (Base Canônica §2 e §16)
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Erro inesperado ao processar autenticação.",
      );
      setLoading(false);
    }
  };

  return (
    <AuthForm
      mode={mode}
      email={email}
      password={password}
      confirmPassword={confirmPassword}
      loading={loading}
      errorMsg={errorMsg}
      successMsg={successMsg}
      onEmailChange={setEmail}
      onPasswordChange={setPassword}
      onConfirmPasswordChange={setConfirmPassword}
      onSubmit={handleSubmit}
      onSwitchMode={switchMode}
    />
  );
};
