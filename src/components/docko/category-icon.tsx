import {
  BookOpen,
  FileText,
  FlaskConical,
  MessageSquare,
  MessagesSquare,
  Sparkles,
  Tag,
  Trophy,
  Users,
  Wrench,
  type LucideProps,
} from "lucide-react";
import type { ComponentType } from "react";

const ICON_MAP: Record<string, ComponentType<LucideProps>> = {
  Wrench,
  BookOpen,
  FlaskConical,
  Trophy,
  Users,
  MessagesSquare,
  MessageSquare,
  FileText,
  Tag,
};

export function CategoryIcon({
  icon,
  className = "size-3.5",
}: {
  icon?: string | null | undefined;
  className?: string | undefined;
}) {
  if (!icon) return null;

  // If it's already an emoji (e.g. 🛠️, 🔬, 📋)
  if (/\p{Emoji}/u.test(icon) && icon.length <= 4) {
    return <span className="leading-none text-xs">{icon}</span>;
  }

  const Component = ICON_MAP[icon];
  if (!Component) return null;

  return <Component className={className} />;
}
