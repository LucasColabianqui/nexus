import { useCallback, useEffect, useState } from 'react'

/** Tema: claro é o padrão (resposta do dono, 16/11). "system" segue prefers-color-scheme. */
export type Tema = 'light' | 'dark' | 'system'
/** Densidade: compacta (36 px) só vale com mouse; o CSS ignora no toque. */
export type Densidade = 'comfortable' | 'compact'

function ler<T extends string>(chave: string, padrao: T, validos: readonly T[]): T {
  try {
    const v = localStorage.getItem(chave) as T | null
    return v && validos.includes(v) ? v : padrao
  } catch {
    return padrao
  }
}

function gravar(chave: string, valor: string) {
  try {
    localStorage.setItem(chave, valor)
  } catch {
    /* navegação privada: a escolha vale só nesta sessão */
  }
}

const TEMAS = ['light', 'dark', 'system'] as const
const DENSIDADES = ['comfortable', 'compact'] as const

/** Tema e densidade da pessoa, aplicados em <html data-theme data-density> e guardados no aparelho. */
export function useAparencia() {
  const [tema, setTema] = useState<Tema>(() => ler('nexus.tema', 'light', TEMAS))
  const [densidade, setDensidade] = useState<Densidade>(() => ler('nexus.densidade', 'comfortable', DENSIDADES))

  useEffect(() => {
    document.documentElement.dataset.theme = tema
    gravar('nexus.tema', tema)
  }, [tema])

  useEffect(() => {
    document.documentElement.dataset.density = densidade
    gravar('nexus.densidade', densidade)
  }, [densidade])

  return { tema, setTema: useCallback((t: Tema) => setTema(t), []), densidade, setDensidade: useCallback((d: Densidade) => setDensidade(d), []) }
}
