// Tafsir resources available from api.quran.com (no Malay tafsir is published there yet).
export interface TafsirSource {
  id: number
  name: string
  author: string
  lang: 'en' | 'ar'
}

export const TAFSIRS: TafsirSource[] = [
  { id: 169, name: 'Ibn Kathir (Abridged)', author: 'Hafiz Ibn Kathir', lang: 'en' },
  { id: 168, name: "Ma'arif al-Qur'an", author: 'Mufti Muhammad Shafi', lang: 'en' },
  { id: 817, name: 'Tazkirul Quran', author: 'Maulana Wahiduddin Khan', lang: 'en' },
  { id: 16, name: 'Tafsir Muyassar', author: 'المیسر', lang: 'ar' },
  { id: 91, name: "Tafsir As-Sa'di", author: "Abdur-Rahman As-Sa'di", lang: 'ar' },
]

export function getTafsirSource(id: number): TafsirSource {
  return TAFSIRS.find((t) => t.id === id) ?? TAFSIRS[0]
}
