import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { CompanyPlan } from "@/components/plan-badge";
import { PRODUCT_CARD_FIELDS, aplicarFiltroPublico } from "@/lib/product-queries";

/**
 * Consultas da home isoladas em queryOptions para que o loader da rota possa
 * pré-carregá-las no servidor (SSR) e o componente consumi-las com
 * useSuspenseQuery — eliminando skeletons no primeiro paint e tornando o
 * conteúdo indexável por crawlers que não executam JS.
 */

export type HomeCategory = {
  id: string;
  slug: string;
  name: string;
  icon: string | null;
};

export type HomeCompany = {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  city: string | null;
  state: string | null;
  logo_url: string | null;
  banner_url: string | null;
  plan: CompanyPlan | null;
  featured_until: string | null;
};

const COMPANY_FIELDS =
  "id, slug, name, tagline, city, state, logo_url, banner_url, plan, featured_until";

export const homeCategoriesQO = () =>
  queryOptions({
    queryKey: ["categories"],
    staleTime: 10 * 60 * 1000,
    queryFn: async (): Promise<HomeCategory[]> => {
      const { data, error } = await supabase
        .from("categories")
        .select("id, slug, name, icon")
        .is("parent_id", null)
        // `is_active` explícito, não só pela RLS: a policy pública filtra para
        // anônimo, mas um admin logado tem SELECT amplo — e então a home
        // mostrava categoria desativada só para ele. Mesma defesa em
        // profundidade que este arquivo já aplica a `moderation_status`.
        .eq("is_active", true)
        .order("sort_order");
      if (error) throw error;
      return data ?? [];
    },
  });

export const homeFeaturedCompaniesQO = () =>
  queryOptions({
    queryKey: ["featured-companies"],
    staleTime: 5 * 60 * 1000,
    queryFn: async (): Promise<HomeCompany[]> => {
      const nowIso = new Date().toISOString();
      const { data, error } = await supabase
        .from("companies")
        .select(COMPANY_FIELDS)
        .eq("status", "approved")
        // Plano pago E destaque vigente. O `.or()` anterior aceitava
        // `plan.eq.premium` isolado, então empresa com destaque VENCIDO
        // continuava em "Destaques" — a validade só apagava o selo na UI.
        // Em PostgREST, `.neq()` e `.or()` encadeados são ANDeados.
        .neq("plan", "free")
        .or(`featured_until.is.null,featured_until.gt.${nowIso}`)
        .order("plan", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(6);
      if (error) throw error;
      if (data && data.length > 0) return data;

      // Fallback: nenhum destaque cadastrado — mostra as empresas mais recentes.
      const { data: recent, error: recentError } = await supabase
        .from("companies")
        .select(COMPANY_FIELDS)
        .eq("status", "approved")
        .order("created_at", { ascending: false })
        .limit(6);
      if (recentError) throw recentError;
      return recent ?? [];
    },
  });

export const homeRecentProductsQO = () =>
  queryOptions({
    queryKey: ["recent-products"],
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const consulta = supabase
        .from("products")
        .select(PRODUCT_CARD_FIELDS)

        .order("created_at", { ascending: false })
        .limit(8);
      const { data, error } = await aplicarFiltroPublico(consulta);
      if (error) throw error;
      return data ?? [];
    },
  });
