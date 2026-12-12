/** Colours and hair for each persona's code-built avatar, by `avatarKey` (personas/*.yaml). */
export interface AvatarLook {
  skin: string
  hair: string
  /** Short hair sits on top of the head; long hair also falls behind the shoulders. */
  hairStyle: 'short' | 'long'
  jacket: string
  shirt: string
  iris: string
}

const LOOKS: Record<string, AvatarLook> = {
  alex: {
    skin: '#e2b08f',
    hair: '#4a3324',
    hairStyle: 'short',
    jacket: '#334155',
    shirt: '#e2e8f0',
    iris: '#4b6a88',
  },
  priya: {
    skin: '#a8714f',
    hair: '#1f1512',
    hairStyle: 'long',
    jacket: '#5b2333',
    shirt: '#f1e6dc',
    iris: '#3b2a1e',
  },
}

export function lookFor(avatarKey: string): AvatarLook {
  return LOOKS[avatarKey] ?? LOOKS.alex
}
