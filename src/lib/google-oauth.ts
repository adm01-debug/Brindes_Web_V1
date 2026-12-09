import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";

export type GoogleOauthMode = "supabase" | "lovable";

export type GoogleSignInResult = { redirected: boolean; error?: Error };

type AuthSettings = { external?: Record<string, boolean> };

/**
 * Decide quem conduz o OAuth do Google. O Supabase só assume quando o provider
 * está de fato habilitado no projeto (`external.google = true`); enquanto não
 * estiver, o Lovable continua sendo o caminho que funciona hoje.
 */
export function pickGoogleOauthMode(settings: AuthSettings | null): GoogleOauthMode {
  return settings?.external?.google === true ? "supabase" : "lovable";
}

let probe: Promise<GoogleOauthMode> | undefined;

/** Lido do endpoint público `/auth/v1/settings`; uma vez por sessão. */
export function googleOauthMode(): Promise<GoogleOauthMode> {
  if (!probe) {
    const url = import.meta.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
    const key =
      import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;
    probe = (async () => {
      if (!url || !key) return "lovable";
      try {
        const res = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } });
        if (!res.ok) return "lovable";
        return pickGoogleOauthMode((await res.json()) as AuthSettings);
      } catch {
        return "lovable";
      }
    })();
  }
  return probe;
}

export async function signInWithGoogle(redirectUri: string): Promise<GoogleSignInResult> {
  if ((await googleOauthMode()) === "supabase") {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: redirectUri, queryParams: { prompt: "select_account" } },
    });
    return error ? { redirected: false, error } : { redirected: true };
  }

  const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: redirectUri });
  if (result.error) {
    return {
      redirected: false,
      error: result.error instanceof Error ? result.error : new Error(String(result.error)),
    };
  }
  return { redirected: Boolean(result.redirected) };
}
