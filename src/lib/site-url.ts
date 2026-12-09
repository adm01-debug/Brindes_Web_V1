/**
 * Origem pública do site — fonte única.
 *
 * Enquanto o app só existia no Lovable, a origem era uma constante repetida em
 * cada rota. Com a produção no Vercel esse literal virou URL morta (HTTP 500)
 * em três lugares que o Google lê: `canonical`, `<loc>` do sitemap e `og:image`.
 * `VITE_SITE_URL` permite apontar domínio próprio sem tocar em código; sem ela,
 * vale a produção atual.
 */
const ORIGEM_PADRAO = "https://brindes-web-v1.vercel.app";

const env = import.meta.env as unknown as { VITE_SITE_URL?: string };

/** Sem barra no fim, para concatenar caminho com `/...` sem duplicar. */
export const SITE_URL = (env.VITE_SITE_URL?.trim() || ORIGEM_PADRAO).replace(/\/+$/, "");
