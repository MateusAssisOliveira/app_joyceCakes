"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Loader2 } from "lucide-react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { cn } from "@/lib/utils";
import { SupabaseProvider, useSupabase } from "@/supabase";
import { InstallAppButton } from "@/components/pwa/install-app-button";

function LoginPageContent() {
  const router = useRouter();
  const { client, user, isLoading: isUserLoading } = useSupabase();
  const [error, setError] = useState<string | null>(null);
  const [errorDetails, setErrorDetails] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [mode, setMode] = useState<"login" | "signup" | "reset">("login");
  const [email, setEmail] = useState(process.env.NEXT_PUBLIC_DEFAULT_LOGIN_EMAIL || "");
  const [password, setPassword] = useState("");

  useEffect(() => {
    if (!isUserLoading && user) {
      router.replace("/admin/dashboard");
    }
  }, [user, isUserLoading, router]);

  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) {
      setError("Informe email e senha.");
      setErrorDetails(null);
      return;
    }

    setIsLoggingIn(true);
    setError(null);
    setErrorDetails(null);
    setInfo(null);

    try {
      const { error } = await client.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) throw error;
    } catch (err: any) {
      const msg = typeof err?.message === "string" ? err.message : "Falha no login.";
      const code = typeof err?.code === "string" ? err.code : null;
      const lowered = msg.toLowerCase();
      const isInvalidCredentials =
        code === "invalid_credentials" ||
        lowered.includes("invalid login credentials") ||
        lowered.includes("invalid credentials");

      setError(
        isInvalidCredentials
          ? "Email ou senha inválidos para esta conta."
          : `Erro de autenticação: ${msg}`
      );
      setErrorDetails(code ? `código: ${code}` : null);
      setIsLoggingIn(false);
    }
  };

  const handleSignUp = async () => {
    if (!email.trim() || !password.trim()) {
      setError("Informe email e senha.");
      setErrorDetails(null);
      return;
    }
    if (password.trim().length < 6) {
      setError("A senha precisa ter pelo menos 6 caracteres.");
      setErrorDetails(null);
      return;
    }

    setIsLoggingIn(true);
    setError(null);
    setErrorDetails(null);
    setInfo(null);

    try {
      const { data, error } = await client.auth.signUp({
        email: email.trim(),
        password,
      });
      if (error) throw error;

      if (!data.session) {
        setInfo("Conta criada! Verifique seu email para confirmar e depois faça login.");
        setMode("login");
        setIsLoggingIn(false);
      }
    } catch (err: any) {
      const msg = typeof err?.message === "string" ? err.message : "Falha ao criar conta.";
      setError(`Erro ao criar conta: ${msg}`);
      setErrorDetails(typeof err?.code === "string" ? `código: ${err.code}` : null);
      setIsLoggingIn(false);
    }
  };

  const handlePasswordReset = async () => {
    if (!email.trim()) {
      setError("Informe o email para recuperar a senha.");
      setErrorDetails(null);
      return;
    }

    setIsLoggingIn(true);
    setError(null);
    setErrorDetails(null);
    setInfo(null);

    try {
      const { error } = await client.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: typeof window !== "undefined" ? `${window.location.origin}/` : undefined,
      });
      if (error) throw error;
      setInfo("Enviamos as instruções de recuperação para o email informado.");
      setMode("login");
    } catch (err: any) {
      const msg = typeof err?.message === "string" ? err.message : "Falha ao solicitar recuperação.";
      setError(`Erro ao recuperar senha: ${msg}`);
      setErrorDetails(typeof err?.code === "string" ? `código: ${err.code}` : null);
    } finally {
      setIsLoggingIn(false);
    }
  };

  if (isUserLoading || user) {
    return (
      <div className="flex min-h-screen-dynamic w-full flex-col items-center justify-center gap-3 bg-background px-4">
        <Loader2 className="h-7 w-7 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground">Verificando sessão...</p>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen-dynamic w-full flex-col items-center justify-center gap-4 bg-background px-4 py-8">
      <div className="flex flex-col items-center gap-2 text-center mb-1">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-charcoal p-2 shadow-card ring-1 ring-champagne/35">
          <Image
            src="/assets/brand/doce-caixa-symbol.svg"
            alt="Doce Caixa"
            width={48}
            height={48}
            className="h-12 w-12"
            priority
            unoptimized
          />
        </div>
        <h1 className="font-headline text-3xl font-bold tracking-tight text-foreground">
          Doce Caixa
        </h1>
        <p className="text-sm text-muted-foreground max-w-xs">
          Vendas, encomendas, estoque e caixa da sua confeitaria em um só lugar.
        </p>
        <div className="mt-1 h-0.5 w-12 rounded-full bg-champagne" />
      </div>

      <Card className="w-full max-w-sm shadow-card">
        <CardHeader className="pb-4">
          <CardTitle className="font-sans text-base font-semibold">
            {mode === "login"
              ? "Acesse sua conta"
              : mode === "signup"
                ? "Crie sua conta"
                : "Recuperar senha"}
          </CardTitle>
          <CardDescription>
            {mode === "login"
              ? "Informe seu email e senha para continuar."
              : mode === "signup"
                ? "Comece a organizar sua produção em poucos minutos."
                : "Enviaremos um link para redefinir sua senha."}
          </CardDescription>
        </CardHeader>

        <CardContent className="grid gap-4">
          {mode !== "reset" && (
            <div className="grid grid-cols-2 rounded-lg bg-muted p-1">
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setError(null);
                  setErrorDetails(null);
                  setInfo(null);
                }}
                disabled={isLoggingIn}
                className={cn(
                  "rounded-md py-2 text-sm font-medium transition-all",
                  mode === "login"
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                Entrar
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("signup");
                  setError(null);
                  setErrorDetails(null);
                  setInfo(null);
                }}
                disabled={isLoggingIn}
                className={cn(
                  "rounded-md py-2 text-sm font-medium transition-all",
                  mode === "signup"
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                Criar conta
              </button>
            </div>
          )}

          <div className="grid gap-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              placeholder="voce@suaconfeitaria.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={isLoggingIn}
              autoComplete="email"
              className="tap-target"
            />
          </div>

          {mode !== "reset" && (
            <div className="grid gap-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Senha</Label>
                {mode === "login" && (
                  <button
                    type="button"
                    className="text-xs font-medium text-primary hover:underline"
                    onClick={() => {
                      setMode("reset");
                      setError(null);
                      setErrorDetails(null);
                      setInfo(null);
                    }}
                    disabled={isLoggingIn}
                  >
                    Esqueci minha senha
                  </button>
                )}
              </div>
              <Input
                id="password"
                name="password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isLoggingIn}
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                className="tap-target"
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    if (mode === "login") handleLogin();
                    else handleSignUp();
                  }
                }}
              />
            </div>
          )}

          {mode === "reset" && (
            <button
              type="button"
              className="justify-self-start text-xs font-medium text-primary hover:underline"
              onClick={() => {
                setMode("login");
                setError(null);
                setErrorDetails(null);
                setInfo(null);
              }}
              disabled={isLoggingIn}
            >
              Voltar para o login
            </button>
          )}

          {info && (
            <Alert className="border-success/30 bg-success/5 text-foreground py-2.5">
              <AlertDescription className="text-xs">{info}</AlertDescription>
            </Alert>
          )}

          {error && (
            <Alert variant="destructive" className="py-2.5">
              <AlertDescription className="text-xs">
                {error}
                {errorDetails && (
                  <span className="mt-1 block opacity-75">Detalhe: {errorDetails}</span>
                )}
              </AlertDescription>
            </Alert>
          )}
        </CardContent>

        <CardFooter>
          <Button
            className="w-full tap-target font-semibold"
            onClick={
              mode === "login"
                ? handleLogin
                : mode === "signup"
                  ? handleSignUp
                  : handlePasswordReset
            }
            disabled={isLoggingIn}
          >
            {isLoggingIn && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {mode === "login"
              ? "Entrar no painel"
              : mode === "signup"
                ? "Criar minha conta"
                : "Enviar link de recuperação"}
          </Button>
        </CardFooter>
      </Card>

      <InstallAppButton variant="login" />
    </div>
  );
}

export default function LoginPage() {
  return (
    <SupabaseProvider>
      <LoginPageContent />
    </SupabaseProvider>
  );
}
