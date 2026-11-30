import {
  Box,
  Braces,
  FileText,
  GitBranch,
  GraduationCap,
  Grid3x3,
  Keyboard,
  Layers,
  Network,
  Repeat,
  Rocket,
  ShieldAlert,
  SquareFunction,
  Target,
  Variable,
  type LucideIcon,
} from 'lucide-react';

const ICONS: Record<string, LucideIcon> = {
  rocket: Rocket,
  variable: Variable,
  keyboard: Keyboard,
  'git-branch': GitBranch,
  repeat: Repeat,
  function: SquareFunction,
  'shield-alert': ShieldAlert,
  grid: Grid3x3,
  box: Box,
  network: Network,
  layers: Layers,
  target: Target,
  'file-text': FileText,
  'graduation-cap': GraduationCap,
};

export function ModuleIcon({ name, size = 20 }: { name: string; size?: number }) {
  const Icon = ICONS[name] ?? Braces;
  return <Icon size={size} strokeWidth={1.8} />;
}
