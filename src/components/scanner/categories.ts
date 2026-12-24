import { BookOpen, ClipboardCheck, PenTool } from 'lucide-react'

export const CATEGORIES = {
  sketch: { label: 'Sketch', icon: PenTool, color: '#7c3aed' },
  normal: { label: 'Normal', icon: BookOpen, color: '#3730a3' },
  homework: { label: 'Homework', icon: ClipboardCheck, color: '#c2410c' },
}
export type Category = keyof typeof CATEGORIES
export interface Shot {
  key: string; blob: Blob; url: string; category: Category
  path?: string; sent?: boolean; done?: boolean; progress?: number
}
