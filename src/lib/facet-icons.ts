import {
  Armchair,
  Baby,
  Backpack,
  BatteryCharging,
  BookOpen,
  Briefcase,
  Coffee,
  Crown,
  Egg,
  GlassWater,
  Flame,
  Flower,
  Gift,
  GraduationCap,
  Handshake,
  HardHat,
  Heart,
  HeartHandshake,
  KeyRound,
  Leaf,
  Mic,
  NotebookPen,
  PartyPopper,
  PawPrint,
  PenTool,
  Plane,
  Presentation,
  Shirt,
  Sparkles,
  Store,
  Tag,
  ToyBrick,
  Umbrella,
  User,
  Utensils,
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
  backpack: Backpack,
  batterycharging: BatteryCharging,
  bookopen: BookOpen,
  briefcase: Briefcase,
  coffee: Coffee,
  crown: Crown,
  egg: Egg,
  flame: Flame,
  flower: Flower,
  gift: Gift,
  glasswater: GlassWater,
  graduationcap: GraduationCap,
  handshake: Handshake,
  hardhat: HardHat,
  heart: Heart,
  hearthandshake: HeartHandshake,
  keyround: KeyRound,
  leaf: Leaf,
  mic: Mic,
  notebookpen: NotebookPen,
  partypopper: PartyPopper,
  pawprint: PawPrint,
  pentool: PenTool,
  plane: Plane,
  presentation: Presentation,
  shirt: Shirt,
  sparkles: Sparkles,
  store: Store,
  tag: Tag,
  toybrick: ToyBrick,
  umbrella: Umbrella,
  user: User,
  utensils: Utensils,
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
