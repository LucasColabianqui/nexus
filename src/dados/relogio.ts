import { useEffect, useState } from 'react'
import { agora } from './formato'

/** O "agora" do app, atualizado a cada intervalo (1 s por padrão, para contagens regressivas). */
export function useAgora(intervaloMs = 1000): Date {
  const [d, setD] = useState(agora)
  useEffect(() => {
    const t = window.setInterval(() => setD(agora()), intervaloMs)
    return () => window.clearInterval(t)
  }, [intervaloMs])
  return d
}
