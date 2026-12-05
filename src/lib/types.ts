import type { Pillar } from '@/config/sections'

export interface Category {
  id: number
  name: string
  /** Short label for kickers & menus (e.g. "Dadyal" for "Dadyal News, Headlines & Latest Updates") */
  short: string
  slug: string
  parent: number
  count: number
  description: string
  /** Front-end path, e.g. /topic/news/kashmir/ */
  path: string
  pillar: Pillar
}

export interface Tag {
  id: number
  name: string
  slug: string
  count: number
  path: string
}

export interface Author {
  id?: number
  name: string
  slug?: string
  path?: string
  avatar?: string
  bio?: string
}

export interface StoryImage {
  src: string
  alt: string
  width?: number
  height?: number
  caption?: string
}

export interface Story {
  id: number
  slug: string
  /** Front-end path, identical to the WordPress permalink path */
  path: string
  title: string
  excerpt: string
  date: string
  modified: string
  image?: StoryImage
  category?: Category
  categories: Category[]
  tags: Tag[]
  author: Author
  sticky: boolean
  readingTime?: number
  contentHtml?: string
  commentStatus?: string
  /** Azadi Premium story: the public text is a teaser; members unlock the rest */
  premium?: boolean
}

export interface Page {
  id: number
  slug: string
  path: string
  title: string
  excerpt: string
  contentHtml: string
  date: string
  modified: string
  image?: StoryImage
}

export interface Comment {
  id: number
  parent: number
  author: string
  avatar?: string
  date: string
  html: string
}

export interface Paged<T> {
  items: T[]
  total: number
  totalPages: number
}
