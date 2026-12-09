import type { ComponentType, LazyExoticComponent } from 'react'

export interface Work {
  id: string // #/<subject>/<id>
  short: string // «ЛР1» / «ПР3»
  title: string // «Лабораторна робота №1» / «Практична робота №3»
  /** Вид роботи; без поля — лабораторна; individual — КПІЗ або самостійна робота (без номера) */
  kind?: 'practical' | 'training' | 'individual'
  topic: string
  /** Немає сторінки — робота в розробці */
  component?: LazyExoticComponent<ComponentType>
}

export interface Subject {
  id: string
  title: string
  short: string // «МАІД»
  icon: string // bootstrap-icons
  description: string
  works: Work[]
  /** Додатковий блок на сторінці предмета */
  overview?: LazyExoticComponent<ComponentType>
}
