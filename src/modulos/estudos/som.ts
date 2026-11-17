/**
 * Aviso sonoro do Pomodoro (fim do foco e fim da pausa): dois toques curtos e baixos, gerados na hora (Web Audio),
 * sem arquivo. O navegador só deixa tocar depois de um gesto: `prepararSom()` roda nos cliques de Iniciar,
 * Retomar e Próximo bloco. Sem Web Audio (ou bloqueado), não toca e não quebra nada.
 */
let contexto: AudioContext | null = null

function obter(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null
  try {
    contexto ??= new Ctor()
    return contexto
  } catch {
    return null
  }
}

/** Chame dentro de um clique: destrava o áudio para o aviso que vem depois. */
export function prepararSom() {
  const c = obter()
  if (c && c.state === 'suspended') void c.resume().catch(() => {})
}

/** Fim do foco: tom que desce (hora de parar). Fim da pausa: tom que sobe (hora de voltar). */
export function tocarAviso(tipo: 'fimDoFoco' | 'fimDaPausa') {
  const c = obter()
  if (!c || c.state !== 'running') return
  const notas = tipo === 'fimDoFoco' ? [880, 660] : [660, 880]
  notas.forEach((freq, i) => {
    const inicio = c.currentTime + i * 0.22
    const osc = c.createOscillator()
    const volume = c.createGain()
    osc.type = 'sine'
    osc.frequency.value = freq
    volume.gain.setValueAtTime(0.0001, inicio)
    volume.gain.exponentialRampToValueAtTime(0.18, inicio + 0.02)
    volume.gain.exponentialRampToValueAtTime(0.0001, inicio + 0.18)
    osc.connect(volume).connect(c.destination)
    osc.start(inicio)
    osc.stop(inicio + 0.2)
  })
}
