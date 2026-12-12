/** Optional local photos. Add a file with one of these names to this folder and the page uses it; without it, the page looks complete as well. */
const files = import.meta.glob<string>('./{hero-bg,alex,priya,story-1,story-2,story-3}.webp', { eager: true, import: 'default' })

export type PhotoName = 'hero-bg' | 'alex' | 'priya' | 'story-1' | 'story-2' | 'story-3'

/** The address of a photo, or undefined while the file does not exist. */
export function photo(name: PhotoName): string | undefined {
  return files[`./${name}.webp`]
}
