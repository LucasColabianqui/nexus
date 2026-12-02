import { useEffect, useId, useRef, useState } from 'react'
import { Botao, BotaoIcone } from '../../../componentes/Botao'
import type { Plataforma } from '../../../componentes/plataforma'
import { Sobreposicao } from '../../../componentes/Sobreposicao'
import { cartoesDoTexto, CARTOES_MAX, pedirCartoesDoMaterial, TEXTO_MAX, type CartaoProposto } from '../../../assistente/ia/cartoesMaterial'
import { consultarEstadoIa, iaPermitida } from '../../../assistente/ia/cliente'
import { cabecalhosDaApi } from '../../../dados/chaveDeAcesso'
import type { Acao } from '../../../dados/acoes'
import { agora, isoData, momento, novoId } from '../../../dados/formato'
import { useLoja } from '../../../dados/loja'
import { familiaDe, type Material } from '../../../dados/materiais'
import { cofre } from './cofre'
import { textoParaCartoes } from './ler'
import './cartoes-material.css'

type Fase =
  | { tipo: 'lendo'; passo: string }
  | { tipo: 'pronto'; origem: 'ia' | 'texto'; aviso?: string }
  | { tipo: 'vazio'; titulo: string; descricao: string }

interface Proposta extends CartaoProposto {
  chave: string
}

/** O texto do material: o do arquivo neste navegador; sem arquivo (exemplo, backup), o trecho guardado. */
async function textoDoMaterial(m: Material): Promise<string> {
  const familia = familiaDe(m)
  if (!m.exemplo) {
    const blob = await cofre()
      .ler(m.id)
      .catch(() => null)
    if (blob) {
      const t = await textoParaCartoes(blob, familia)
      if (t.trim()) return t
    }
  }
  return m.trecho ?? ''
}

interface Props {
  material: Material
  plataforma: Plataforma
  aoFechar: () => void
}

/**
 * "Criar flashcards" do visor: lê o texto do material e propõe cartões para a matéria dele. Com a IA ligada (e "Notas e
 * estudos" liberado), a IA escreve os cartões a partir do texto; sem ela, saem dos tópicos do próprio texto. A pessoa
 * edita, tira os que não quer e só então cria (com Desfazer). Os cartões entram na caixa 1, para revisar hoje.
 */
export function CartoesDoMaterial({ material: m, plataforma, aoFechar }: Props) {
  const { estado, despachar } = useLoja()
  const materia = estado.estudos.materias.find((x) => x.id === m.materiaId)
  const [fase, setFase] = useState<Fase>({ tipo: 'lendo', passo: 'Lendo o texto do material…' })
  const [propostas, setPropostas] = useState<Proposta[]>([])
  const [tentativa, setTentativa] = useState(0)
  const vivo = useRef(true)

  const existentes = (estado.estudos.cartoes ?? []).filter((c) => c.materiaId === m.materiaId).map((c) => c.frente)
  const existentesRef = useRef(existentes)
  existentesRef.current = existentes
  const permite = estado.config.assistente.lerNotasEstudos

  useEffect(() => {
    vivo.current = true
    void (async () => {
      setFase({ tipo: 'lendo', passo: 'Lendo o texto do material…' })
      const texto = (await textoDoMaterial(m)).slice(0, TEXTO_MAX * 2)
      if (!vivo.current) return
      if (texto.replace(/\s+/g, '').length < 40) {
        const foto = familiaDe(m) === 'imagem'
        return setFase({
          tipo: 'vazio',
          titulo: foto ? 'Foto ainda não vira flashcard' : 'Sem texto para ler',
          descricao: foto
            ? 'Por enquanto os flashcards saem do texto de PDFs e anotações; fotos do quadro ficam de fora.'
            : m.exemplo
              ? 'Os materiais de exemplo não têm arquivo. Envie um PDF ou uma anotação sua para criar flashcards dele.'
              : 'Não achei texto neste arquivo (PDF escaneado ou formato que o navegador não lê). Os flashcards saem de PDFs com texto e anotações (.txt, .md).',
        })
      }
      const doTexto = () => cartoesDoTexto(texto, existentesRef.current)
      let cartoes: CartaoProposto[] | null = null
      let origem: 'ia' | 'texto' = 'texto'
      let aviso: string | undefined
      const ia = iaPermitida() && permite && (await consultarEstadoIa()).ativa
      if (ia && materia) {
        if (!vivo.current) return
        setFase({ tipo: 'lendo', passo: 'A IA está escrevendo os flashcards…' })
        cartoes = await pedirCartoesDoMaterial({
          materia: materia.nome,
          assunto: m.assunto,
          nome: m.nome,
          texto: texto.slice(0, TEXTO_MAX),
          existentes: existentesRef.current,
          quantos: 8,
        }, fetch, cabecalhosDaApi())
        if (cartoes?.length) origem = 'ia'
        else aviso = cartoes ? 'A IA não achou nada novo para perguntar; estes saíram dos tópicos do texto.' : 'A IA não respondeu agora; estes saíram dos tópicos do texto.'
      } else {
        aviso = !iaPermitida() || !permite ? 'Sem a IA, estes saíram dos tópicos do texto (termo: definição, títulos). Com a IA ligada e “Notas e estudos” liberado em Configurações › Assistente, ela escreve as perguntas.' : undefined
      }
      if (!vivo.current) return
      const lista = origem === 'ia' && cartoes ? cartoes : doTexto()
      if (!lista.length) {
        return setFase({
          tipo: 'vazio',
          titulo: 'Nada para perguntar',
          descricao: existentesRef.current.length
            ? 'Os tópicos deste material já estão nos flashcards da matéria, ou o texto não tem pontos claros (termo: definição, títulos).'
            : 'O texto não tem pontos claros para virar pergunta (termo: definição, títulos). Com a IA ligada, ela escreve as perguntas.',
        })
      }
      setPropostas(lista.map((c) => ({ ...c, chave: novoId('prop') })))
      setFase({ tipo: 'pronto', origem, aviso })
    })()
    return () => {
      vivo.current = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.id, tentativa])

  const validas = propostas.filter((p) => p.frente.trim() && p.verso.trim())
  const criar = () => {
    if (!materia || !validas.length) return
    const hoje = isoData(agora())
    const em = momento()
    const ids = validas.map(() => novoId('cartao'))
    despachar({
      tipo: 'sistema/lote',
      acoes: validas.map((p, i) => ({ tipo: 'estudos/criarCartao', cartao: { id: ids[i], materiaId: materia.id, frente: p.frente.trim(), verso: p.verso.trim(), caixa: 1, proxima: hoje, criadoEm: em } }) as Acao),
    })
    const n = validas.length
    despachar({
      tipo: 'ui/toast',
      toast: {
        id: novoId('toast'),
        mensagem: `${n === 1 ? '1 flashcard criado' : `${n} flashcards criados`} em ${materia.nome}: ${n === 1 ? 'entra' : 'entram'} na revisão de hoje.`,
        tom: 'sucesso',
        acao: { rotulo: 'Desfazer', despachar: { tipo: 'sistema/lote', acoes: ids.map((id) => ({ tipo: 'estudos/excluirCartao', id }) as Acao) } },
      },
    })
    aoFechar()
  }

  const mudar = (chave: string, campo: 'frente' | 'verso', valor: string) => setPropostas((ps) => ps.map((p) => (p.chave === chave ? { ...p, [campo]: valor } : p)))
  const tirar = (chave: string) => setPropostas((ps) => ps.filter((p) => p.chave !== chave))

  return (
    <Sobreposicao aberto aoFechar={aoFechar} titulo="Flashcards do material" variante={plataforma === 'celular' ? 'folha' : 'modal'} largura={680} className="cartoes-material">
      <p className="t-corpo-pequeno texto-2 cartoes-material__de">
        {m.assunto || m.nome}
        {materia ? ` · para ${materia.nome}` : ''}
      </p>

      {fase.tipo === 'lendo' && (
        <div className="cartoes-material__lendo" role="status">
          <p className="t-corpo-pequeno texto-2">{fase.passo}</p>
          <ul aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <li key={i} className="cartoes-material__esqueleto" style={{ animationDelay: `${i * 140}ms` }} />
            ))}
          </ul>
        </div>
      )}

      {fase.tipo === 'vazio' && (
        <div className="cartoes-material__vazio">
          <p className="t-corpo-forte">{fase.titulo}</p>
          <p className="t-corpo-pequeno texto-2">{fase.descricao}</p>
          <div className="cartoes-material__acoes">
            <Botao tipo="secundario" onClick={aoFechar}>
              Fechar
            </Botao>
          </div>
        </div>
      )}

      {fase.tipo === 'pronto' && (
        <>
          <p className="t-corpo-pequeno texto-2">
            {fase.origem === 'ia' ? 'A IA escreveu estes a partir do texto. ' : ''}Confira, edite ou tire os que não quiser: nada é criado antes de você confirmar.
          </p>
          {fase.aviso && <p className="cartoes-material__aviso t-corpo-pequeno">{fase.aviso}</p>}
          <ol className="cartoes-material__lista">
            {propostas.map((p, i) => (
              <CartaoEditavel key={p.chave} numero={i + 1} cartao={p} aoMudar={(campo, v) => mudar(p.chave, campo, v)} aoTirar={() => tirar(p.chave)} />
            ))}
          </ol>
          {!propostas.length && <p className="t-corpo-pequeno texto-2">Você tirou todos. Gere de novo ou feche.</p>}
          <div className="cartoes-material__acoes">
            <Botao tipo="primario" icone="mais" disabled={!validas.length || !materia} onClick={criar}>
              {validas.length === 1 ? 'Criar 1 flashcard' : `Criar ${validas.length} flashcards`}
            </Botao>
            <Botao tipo="texto" icone="repetir" onClick={() => setTentativa((t) => t + 1)}>
              Gerar de novo
            </Botao>
            <Botao tipo="texto" className="cartoes-material__cancelar" onClick={aoFechar}>
              Cancelar
            </Botao>
          </div>
          {propostas.length >= CARTOES_MAX && <p className="t-legenda texto-3">Até {CARTOES_MAX} por vez: gere de novo para outros.</p>}
        </>
      )}
    </Sobreposicao>
  )
}

function CartaoEditavel({ numero, cartao: c, aoMudar, aoTirar }: { numero: number; cartao: Proposta; aoMudar: (campo: 'frente' | 'verso', v: string) => void; aoTirar: () => void }) {
  const id = useId()
  return (
    <li className="cartao-proposto" style={{ animationDelay: `${(numero - 1) * 50}ms` }}>
      <span className="cartao-proposto__numero t-numero-p texto-3" aria-hidden="true">
        {numero}
      </span>
      <div className="cartao-proposto__faces">
        <label className="visualmente-oculto" htmlFor={`${id}-f`}>
          Pergunta do flashcard {numero}
        </label>
        <textarea id={`${id}-f`} className="cartao-proposto__frente t-corpo-forte" rows={1} value={c.frente} onChange={(ev) => aoMudar('frente', ev.target.value)} />
        <label className="visualmente-oculto" htmlFor={`${id}-v`}>
          Resposta do flashcard {numero}
        </label>
        <textarea id={`${id}-v`} className="cartao-proposto__verso t-corpo-pequeno" rows={2} value={c.verso} onChange={(ev) => aoMudar('verso', ev.target.value)} />
      </div>
      <BotaoIcone icone="fechar" rotulo={`Tirar o flashcard ${numero}`} onClick={aoTirar} />
    </li>
  )
}
