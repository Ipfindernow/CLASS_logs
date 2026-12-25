import {
  Atom, BookOpen, Calculator, Code, Dumbbell, FlaskConical, Globe, GraduationCap, Landmark,
  Languages, Leaf, Music, Palette, PenLine, Sigma, type LucideIcon,
} from 'lucide-react'

export const ICONS: Record<string, LucideIcon> = {
  book: BookOpen, calculator: Calculator, sigma: Sigma, flask: FlaskConical, atom: Atom, leaf: Leaf,
  globe: Globe, landmark: Landmark, languages: Languages, pen: PenLine, palette: Palette,
  music: Music, code: Code, dumbbell: Dumbbell, graduation: GraduationCap,
}

export const COLORS: Record<string, { solid: string; soft: string; ink: string }> = {
  indigo: { solid: '#4f46e5', soft: '#eeedfd', ink: '#3730a3' },
  blue: { solid: '#2f7de1', soft: '#e8f2fd', ink: '#1c5396' },
  teal: { solid: '#0f9488', soft: '#e2f4f1', ink: '#0b625a' },
  green: { solid: '#4a9a4f', soft: '#eaf5e9', ink: '#2f6633' },
  amber: { solid: '#d98a11', soft: '#fcf1dc', ink: '#8a5607' },
  orange: { solid: '#e2632f', soft: '#fdede5', ink: '#993d17' },
  rose: { solid: '#d9466f', soft: '#fceaef', ink: '#962648' },
  purple: { solid: '#8b4fd1', soft: '#f3ebfc', ink: '#5d2e96' },
  slate: { solid: '#5b677a', soft: '#eceef2', ink: '#353e4d' },
}

export const colorOf = (key: string) => COLORS[key] ?? COLORS.indigo
export const iconOf = (key: string) => ICONS[key] ?? BookOpen
