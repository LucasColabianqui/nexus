import { useEffect, useRef } from 'react'
import { ancorarRelogio, novoId, usarRelogioReal } from './formato'
import { precisaDeAcesso } from './acesso'
import { useLoja } from './loja'
import { CHAVE_DADOS, CHAVE_RELOGIO, doGuardado, gravar, marcaDoRelogio, pagina, paraGuardar, RELOGIO_REAL } from './persistencia'

/** Espera depois da última mudança antes de gravar (digitar não grava a cada tecla). */
const ESPERA_MS = 400

const dadosEmTexto = (e: Parameters<typeof paraGuardar>[0]) => JSON.stringify(paraGuardar(e, 0, 0).dados)

/**
 * Grava a loja no navegador a cada mudança (com uma espera curta) e ao sair da página, e acompanha outra aba
 * aberta: quando ela grava, esta carrega o que foi gravado; quando ela adianta o relógio (importou um backup), este
 * segue; quando ela volta aos dados de exemplo (o relógio some), esta recarrega junto. Só é montado quando a
 * persistência está ativa.
 */
export function Gravador({ ilegivel, incompletos }: { ilegivel?: boolean; incompletos?: number }) {
  const { estado, despachar } = useLoja()
  const atual = useRef(estado)
  atual.current = estado
  // O que já está no navegador (gravado aqui ou vindo da outra aba): igual a isso, não grava de novo.
  const noNavegador = useRef<string | null>(null)
  const espera = useRef<number | undefined>(undefined)
  const avisouFalha = useRef(false)
  // A outra aba recomeçou e esta vai recarregar: nada mais é gravado daqui (nem na saída da página).
  const parado = useRef(false)

  const salvar = () => {
    window.clearTimeout(espera.current)
    espera.current = undefined
    if (parado.current) return
    // Fora do app (Entrar, onboarding) não grava: num aparelho novo, os dados de exemplo da tela de entrada não podem
    // virar "os seus dados". Entrando, o que foi escolhido (vazio ou exemplo) é gravado na hora.
    if (precisaDeAcesso(atual.current)) return
    const texto = dadosEmTexto(atual.current)
    if (texto === noNavegador.current) return
    if (gravar(atual.current)) {
      noNavegador.current = texto
      avisouFalha.current = false
    } else if (!avisouFalha.current) {
      avisouFalha.current = true
      despachar({
        tipo: 'ui/toast',
        toast: { id: novoId('toast'), tom: 'perigo', mensagem: 'Não deu para salvar neste navegador (sem espaço ou bloqueado). Exporte um backup em Configurações > Dados e backup.' },
      })
    }
  }
  const salvarRef = useRef(salvar)
  salvarRef.current = salvar

  // A primeira carga já é o que está no navegador (ou o exemplo, que vale gravar).
  useEffect(() => {
    window.clearTimeout(espera.current)
    espera.current = window.setTimeout(() => salvarRef.current(), ESPERA_MS)
  }, [estado])

  useEffect(() => {
    const agora = () => {
      if (espera.current !== undefined) salvarRef.current()
    }
    const aoEsconder = () => {
      if (document.visibilityState === 'hidden') agora()
    }
    const relogioDaOutraAba = (novo: string | null) => {
      if (novo === null) {
        // A outra aba voltou aos dados de exemplo (ou pôs os dados de lado): esta recomeça junto, sem gravar por cima
        // o que tem agora nem ficar com o relógio antigo.
        window.clearTimeout(espera.current)
        espera.current = undefined
        parado.current = true
        pagina.recarregar()
        return
      }
      // A outra aba conectou o Google Calendar: esta também passa para o relógio real.
      if (novo === RELOGIO_REAL) return usarRelogioReal()
      // A outra aba adiantou o relógio (importou um backup de dias depois): este segue o mesmo relógio.
      const marca = marcaDoRelogio(novo)
      if (Number.isFinite(marca)) ancorarRelogio(marca)
    }
    const outraAba = (ev: StorageEvent) => {
      if (ev.key === CHAVE_RELOGIO) return relogioDaOutraAba(ev.newValue)
      if (ev.key !== CHAVE_DADOS || ev.newValue === null) return
      try {
        const lido = doGuardado(JSON.parse(ev.newValue))
        if (!lido) return
        const texto = dadosEmTexto(lido)
        if (texto === dadosEmTexto(atual.current)) {
          noNavegador.current = texto
          return
        }
        // Uma mudança desta aba ainda na espera perde para a da outra aba, que já está gravada.
        window.clearTimeout(espera.current)
        espera.current = undefined
        noNavegador.current = texto
        despachar({ tipo: 'sistema/carregar', estado: lido })
      } catch {
        // A outra aba gravou algo ilegível: esta continua com o que tem e grava na próxima mudança.
      }
    }
    window.addEventListener('pagehide', agora)
    document.addEventListener('visibilitychange', aoEsconder)
    window.addEventListener('storage', outraAba)
    return () => {
      agora()
      window.removeEventListener('pagehide', agora)
      document.removeEventListener('visibilitychange', aoEsconder)
      window.removeEventListener('storage', outraAba)
    }
  }, [despachar])

  useEffect(() => {
    if (!ilegivel) return
    despachar({
      tipo: 'ui/toast',
      toast: {
        id: 'toast-dados-ilegiveis',
        tom: 'perigo',
        mensagem: 'Os dados guardados neste navegador não puderam ser lidos. O app começou dos dados de exemplo; o conteúdo antigo ficou guardado à parte.',
      },
    })
  }, [ilegivel, despachar])

  useEffect(() => {
    if (!incompletos) return
    despachar({
      tipo: 'ui/toast',
      toast: {
        id: 'toast-dados-incompletos',
        tom: 'perigo',
        mensagem: `${incompletos === 1 ? '1 item guardado estava incompleto e ficou' : `${incompletos} itens guardados estavam incompletos e ficaram`} de fora. O conteúdo original ficou guardado à parte neste navegador.`,
      },
    })
  }, [incompletos, despachar])

  return null
}
