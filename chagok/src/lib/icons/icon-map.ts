import {
  Heart, Star, Sparkles, Smile, Sun, Moon, Cloud,
  Coffee, CakeSlice, Utensils, Cookie,
  Gift, Mail, MessageCircle, Ribbon,
  Lightbulb, Pencil, BookOpen, Notebook,
  Music, Headphones, Camera,
  Trophy, Medal, CheckCircle,
  Home, Luggage, Plane, Car,
  Cat, Dog,
  type LucideIcon,
} from 'lucide-react'

export const ICON_MAP: Record<string, LucideIcon> = {
  'heart':           Heart,
  'star':            Star,
  'sparkles':        Sparkles,
  'smile':           Smile,
  'sun':             Sun,
  'moon':            Moon,
  'cloud':           Cloud,
  'coffee':          Coffee,
  'cake-slice':      CakeSlice,
  'utensils':        Utensils,
  'cookie':          Cookie,
  'gift':            Gift,
  'mail':            Mail,
  'message-circle':  MessageCircle,
  'ribbon':          Ribbon,
  'lightbulb':       Lightbulb,
  'pencil':          Pencil,
  'book-open':       BookOpen,
  'notebook':        Notebook,
  'music':           Music,
  'headphones':      Headphones,
  'camera':          Camera,
  'trophy':          Trophy,
  'medal':           Medal,
  'check-circle':    CheckCircle,
  'home':            Home,
  'luggage':         Luggage,
  'plane':           Plane,
  'car':             Car,
  'cat':             Cat,
  'dog':             Dog,
}

export function getIcon(key: string): LucideIcon | undefined {
  return ICON_MAP[key]
}
