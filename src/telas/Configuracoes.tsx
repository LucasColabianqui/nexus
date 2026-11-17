import type { Densidade, Tema } from '../aparencia'
import { Botao } from '../componentes/Botao'
import { Radio, Toggle } from '../componentes/Escolha'
import { Secao } from '../componentes/Lista'
import { novoId } from '../dados/formato'
import { useLoja } from '../dados/loja'
import { useRota } from '../rotas'
import './configuracoes.css'

interface Props {
  tema: Tema
  densidade: Densidade
  aoMudarTema: (t: Tema) => void
  aoMudarDensidade: (d: Densidade) => void
}

const ABAS = [
  { id: 'assistente', rotulo: 'Assistente' },
  { id: 'tema', rotulo: 'Tema' },
] as const

/** Configurações (página 06 do Figma): por enquanto as abas Assistente (privacidade) e Tema. */
export function Configuracoes(props: Props) {
  const { caminho, ir } = useRota()
  const aba = caminho[1] === 'tema' ? 'tema' : 'assistente'
  return (
    <div className="configuracoes">
      <header>
        <h1 className="t-display">Configurações</h1>
        <p className="t-numero-p texto-2">conta de Bia</p>
      </header>
      <div className="abas" role="tablist" aria-label="Seções de Configurações">
        {ABAS.map((a) => (
          <button
            key={a.id}
            type="button"
            role="tab"
            id={`aba-${a.id}`}
            aria-selected={aba === a.id}
            aria-controls={`painel-${a.id}`}
            className={`abas__item ${aba === a.id ? 't-rotulo abas__item--ativa' : 't-rotulo-medio'}`}
            onClick={() => ir(`configuracoes/${a.id}`)}
          >
            {a.rotulo}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`painel-${aba}`} aria-labelledby={`aba-${aba}`} className="configuracoes__painel">
        {aba === 'assistente' ? <AbaAssistente /> : <AbaTema {...props} />}
      </div>
    </div>
  )
}

function AbaAssistente() {
  const { estado, despachar } = useLoja()
  const a = estado.config.assistente
  const mudar = (patch: Partial<typeof a>) => despachar({ tipo: 'config/assistente', patch })
  return (
    <>
      <div className="aviso-info t-corpo-pequeno">
        <strong className="t-rotulo">Confirmação sempre ligada.</strong> O assistente nunca altera seus dados sem você confirmar. Isso não pode ser desligado.
      </div>
      <fieldset className="configuracoes__grupo">
        <legend className="visualmente-oculto">O que o assistente pode ler</legend>
        <Secao titulo="O que o assistente pode ler" />
        <Toggle rotulo="Agenda e tarefas" ligado={a.lerAgendaTarefas} aoAlternar={(v) => mudar({ lerAgendaTarefas: v })} />
        <Toggle rotulo="Notas e estudos" ligado={a.lerNotasEstudos} aoAlternar={(v) => mudar({ lerNotasEstudos: v })} />
        <Toggle
          rotulo="Valores de Finanças"
          ligado={a.lerValoresFinancas}
          aoAlternar={(v) => mudar({ lerValoresFinancas: v })}
          ajuda="Desligado: o assistente vê só que existe um gasto e a categoria, nunca o valor, a menos que você peça na hora."
        />
      </fieldset>
      <fieldset className="configuracoes__grupo">
        <legend className="visualmente-oculto">Voz</legend>
        <Secao titulo="Voz" />
        <Radio nome="transcricao" valor="aparelho" atual={a.transcricao} rotulo="Transcrever no aparelho (mais privado)" aoEscolher={(v) => mudar({ transcricao: v })} />
        <Radio nome="transcricao" valor="nuvem" atual={a.transcricao} rotulo="Transcrever na nuvem (mais preciso)" aoEscolher={(v) => mudar({ transcricao: v })} />
        <p className="t-corpo-pequeno texto-2">O áudio nunca é guardado; só o texto transcrito.</p>
      </fieldset>
      <fieldset className="configuracoes__grupo">
        <legend className="visualmente-oculto">Histórico</legend>
        <Secao titulo="Histórico" />
        <Toggle rotulo="Guardar conversas por 30 dias" ligado={a.guardarConversas} aoAlternar={(v) => mudar({ guardarConversas: v })} />
        <div>
          <Botao
            tipo="perigo"
            icone="lixeira"
            onClick={() => {
              despachar({ tipo: 'assistente/limparHistorico' })
              despachar({ tipo: 'ui/toast', toast: { id: novoId('toast'), mensagem: 'Histórico do assistente apagado.', tom: 'neutro' } })
            }}
          >
            Apagar histórico agora
          </Botao>
        </div>
      </fieldset>
    </>
  )
}

function AbaTema({ tema, densidade, aoMudarTema, aoMudarDensidade }: Props) {
  return (
    <>
      <fieldset className="configuracoes__grupo">
        <legend className="visualmente-oculto">Tema</legend>
        <Secao titulo="Tema" />
        <Radio nome="tema" valor="light" atual={tema} rotulo="Claro (padrão)" aoEscolher={aoMudarTema} />
        <Radio nome="tema" valor="dark" atual={tema} rotulo="Escuro" aoEscolher={aoMudarTema} />
        <Radio nome="tema" valor="system" atual={tema} rotulo="Seguir o sistema" aoEscolher={aoMudarTema} />
      </fieldset>
      <fieldset className="configuracoes__grupo">
        <legend className="visualmente-oculto">Densidade no computador</legend>
        <Secao titulo="Densidade no computador" />
        <Radio nome="densidade" valor="comfortable" atual={densidade} rotulo="Confortável: alvos de 44 px" aoEscolher={aoMudarDensidade} />
        <Radio nome="densidade" valor="compact" atual={densidade} rotulo="Compacta: alvos de 36 px, para quem usa mouse" aoEscolher={aoMudarDensidade} />
        <p className="t-corpo-pequeno texto-2">No celular, os alvos ficam sempre com 48 px.</p>
      </fieldset>
    </>
  )
}
