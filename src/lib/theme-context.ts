import { createContext, useContext } from "react";

export type Theme = "light" | "dark" | "system";
export type Resolved = "light" | "dark";

export interface ThemeContextValue {
  theme: Theme;
  resolved: Resolved;
  setTheme: (t: Theme) => void;
}

export const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

/**
 * Fallback usado quando o contexto não está disponível (ex.: durante o SSR,
 * onde o módulo do provider pode ser instanciado em outro chunk). Lançar erro
 * aqui derrubava toda a árvore no servidor e forçava client-rendering da
 * página inteira — o que zerava o HTML indexável. Degradar para tema claro é
 * seguro: o tema real é aplicado no cliente pelo ThemeProvider.
 */
const SSR_THEME_FALLBACK: ThemeContextValue = {
  theme: "system",
  resolved: "light",
  setTheme: () => {},
};

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  return ctx ?? SSR_THEME_FALLBACK;
}
