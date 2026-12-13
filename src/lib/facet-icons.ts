import {
  Armchair,
  Baby,
  BookOpen,
  Briefcase,
  Egg,
  Flame,
  Flower,
  Gift,
  GraduationCap,
  Handshake,
  HardHat,
  Heart,
  HeartHandshake,
  Mic,
  PartyPopper,
  PawPrint,
  Plane,
  Presentation,
  Sparkles,
  Store,
  Tag,
  ToyBrick,
  User,
  Users,
  Zap,
  type LucideIcon,
} from "lucide-react";

/**
 * `facet_terms.icon` guarda o nome de um ícone do lucide (`GraduationCap`,
 * `PawPrint`), o mesmo formato que `categories.icon` usa. Os 12 termos do eixo
 * "data" foram gravados em minúsculas (`gift`, `flower`), então a busca aqui é
 * sem caixa.
 */
const ICONES: Record<string, LucideIcon> = {
  armchair: Armchair,
  baby: Baby,
  bookopen: BookOpen,
  briefcase: Briefcase,
  egg: Egg,
  flame: Flame,
  flower: Flower,
  gift: Gift,
  graduationcap: GraduationCap,
  handshake: Handshake,
  hardhat: HardHat,
  heart: Heart,
  hearthandshake: HeartHandshake,
  mic: Mic,
  partypopper: PartyPopper,
  pawprint: PawPrint,
  plane: Plane,
  presentation: Presentation,
  sparkles: Sparkles,
  store: Store,
  tag: Tag,
  toybrick: ToyBrick,
  user: User,
  users: Users,
  zap: Zap,
};

export function resolveFacetIcon(icon: string | null | undefined): LucideIcon | null {
  const nome = (icon ?? "")
    .trim()
    .toLowerCase()
    .replace(/[\s_-]/g, "");
  return ICONES[nome] ?? null;
}
