import { useState, type ReactNode } from 'react'
import { dinheiro } from '../dados/formato'
import type { Ponto } from '../ponto'
import { Abas, type Aba } from './Abas'
import { Aviso, type TomAviso } from './Aviso'
import { Botao, BotaoIcone } from './Botao'
import { CabecalhoPagina } from './CabecalhoPagina'
import { CampoSelect, CampoTexto, type OpcaoSelect } from './Campos'
import { CartaoNumero } from './CartaoNumero'
import { Prioridade, Tag, type NivelPrioridade, type TomTag } from './Etiquetas'
import { plataformaDe, type Plataforma } from './plataforma'
import { estadoDoLimite, ProgressoAnel, ProgressoBarra } from './Progresso'
import { Segmentado } from './Segmentado'
import './vitrine-componentes.css'

function Secao({ titulo, nota, children }: { titulo: string; nota: string; children: ReactNode }) {
  return (
    <section className="vitrine-componentes__secao">
      <div className="vitrine-componentes__cabecalho-secao">
        <h2 className="t-subtitulo">{titulo}</h2>
        <p className="t-corpo-pequeno texto-2">{nota}</p>
      </div>
      {children}
    </section>
  )
}

/** Um caso: legenda em Legenda + o componente. `largura` fixa a largura do caso (como no Figma). */
function Caso({ legenda, largura, className = '', children }: { legenda: string; largura?: number; className?: string; children: ReactNode }) {
  return (
    <figure className={`vitrine-componentes__caso ${className}`} style={largura ? { width: `min(${largura}px, 100%)` } : undefined}>
      <figcaption className="t-legenda texto-3">{legenda}</figcaption>
      {children}
    </figure>
  )
}

const Grade = ({ children, colunas }: { children: ReactNode; colunas?: number }) => (
  <div className="vitrine-componentes__grade" style={colunas ? { gridTemplateColumns: `repeat(${colunas}, minmax(0, 1fr))` } : undefined}>
    {children}
  </div>
)

/* ------------------------------------------------------------------ Abas */

type IdTarefas = 'hoje' | 'kanban' | 'calendario' | 'lista' | 'projetos' | 'arquivadas'
const ABAS_TAREFAS: Aba<IdTarefas>[] = [
  { id: 'hoje', rotulo: 'Hoje', contagem: 4 },
  { id: 'kanban', rotulo: 'Kanban', contagem: 12 },
  { id: 'calendario', rotulo: 'Calendário' },
  { id: 'lista', rotulo: 'Lista' },
]
const ABAS_MUITAS: Aba<IdTarefas>[] = [...ABAS_TAREFAS, { id: 'projetos', rotulo: 'Projetos' }, { id: 'arquivadas', rotulo: 'Arquivadas', contagem: 31 }]
const ABAS_ESTADOS: Aba[] = [
  { id: 'ativa', rotulo: 'Ativa' },
  { id: 'padrao', rotulo: 'Padrão' },
  { id: 'hover', rotulo: 'Hover' },
  { id: 'foco', rotulo: 'Foco' },
  { id: 'desabilitada', rotulo: 'Desabilitada', desabilitada: true },
]

function SecaoAbas() {
  const [ativa, setAtiva] = useState<IdTarefas>('kanban')
  const [rolando, setRolando] = useState<IdTarefas>('arquivadas')
  return (
    <Secao titulo="Abas" nota="Trocam o conteúdo dentro de um módulo. Setas esquerda e direita, Home e End; a ativa leva peso 600 e o traço de 2 px em texto 1.">
      <Caso legenda="Interativa, com contagem e painel (role tablist / tab / tabpanel)" largura={640}>
        <Abas rotulo="Vistas de Tarefas" abas={ABAS_TAREFAS} ativa={ativa} aoTrocar={setAtiva} classePainel="vitrine-componentes__painel">
          <p className="t-corpo texto-2">
            Conteúdo da aba <strong>{ABAS_TAREFAS.find((a) => a.id === ativa)?.rotulo}</strong>.
          </p>
        </Abas>
      </Caso>
      <Caso legenda="Estados: ativa, padrão, hover, foco e desabilitada" largura={640} className="vc-abas-estados">
        <Abas rotulo="Estados das abas" abas={ABAS_ESTADOS} ativa="ativa" aoTrocar={() => {}} />
      </Caso>
      <Caso legenda="Mais abas que a largura (320 px): a barra rola e a ativa fica à vista" largura={320}>
        <Abas rotulo="Vistas de Tarefas (estreita)" abas={ABAS_MUITAS} ativa={rolando} aoTrocar={setRolando} />
      </Caso>
      <Caso legenda="Celular: abas de 48 px" largura={390}>
        <Abas rotulo="Vistas de Tarefas (celular)" abas={ABAS_TAREFAS} ativa={ativa} aoTrocar={setAtiva} plataforma="celular" />
      </Caso>
    </Secao>
  )
}

/* ------------------------------------------------------------ Segmentado */

type Vista = 'dia' | 'semana' | 'mes'
const VISTAS = [
  { valor: 'dia', rotulo: 'Dia' },
  { valor: 'semana', rotulo: 'Semana' },
  { valor: 'mes', rotulo: 'Mês' },
] as const

function SecaoSegmentado() {
  const [vista, setVista] = useState<Vista>('semana')
  const [forma, setForma] = useState<'lista' | 'grade'>('lista')
  const [aba, setAba] = useState<'lista' | 'calendario'>('lista')
  return (
    <Secao titulo="Segmentado" nota="Troca a vista do mesmo conteúdo (2 a 4 opções). Itens de 40 no contêiner de 44 (44 em 48 no celular). Selecionado neutro: fundo do app, borda forte e peso 600.">
      <Grade>
        <Caso legenda="radiogroup (padrão): as quatro setas, Home e End">
          <Segmentado rotulo="Vista da agenda" opcoes={VISTAS} valor={vista} aoMudar={setVista} />
        </Caso>
        <Caso legenda="Estados: selecionado, padrão, hover, foco, desabilitado" className="vc-seg-estados vitrine-componentes__caso--linha-toda">
          <Segmentado
            rotulo="Estados do segmentado"
            opcoes={[
              { valor: 'sel', rotulo: 'Selecionado' },
              { valor: 'padrao', rotulo: 'Padrão' },
              { valor: 'hover', rotulo: 'Hover' },
              { valor: 'foco', rotulo: 'Foco' },
              { valor: 'des', rotulo: 'Desabilitado', desabilitada: true },
            ]}
            valor="sel"
            aoMudar={() => {}}
          />
        </Caso>
        <Caso legenda="Largo (opções do mesmo tamanho)" largura={360}>
          <Segmentado
            rotulo="Forma da lista"
            opcoes={[
              { valor: 'lista', rotulo: 'Lista' },
              { valor: 'grade', rotulo: 'Grade' },
            ]}
            valor={forma}
            aoMudar={setForma}
            largo
          />
        </Caso>
        <Caso legenda="Celular: contêiner de 48">
          <Segmentado rotulo="Vista da agenda (celular)" opcoes={VISTAS} valor={vista} aoMudar={setVista} plataforma="celular" />
        </Caso>
        <Caso legenda="tablist: cada opção mostra um painel (aria-controls)" largura={360}>
          <Segmentado
            rotulo="Mostrar como"
            papel="tablist"
            controla="vc-painel-segmentado"
            opcoes={[
              { valor: 'lista', rotulo: 'Lista' },
              { valor: 'calendario', rotulo: 'Calendário' },
            ]}
            valor={aba}
            aoMudar={setAba}
          />
          <div id="vc-painel-segmentado" role="tabpanel" aria-label={aba === 'lista' ? 'Lista' : 'Calendário'} className="vitrine-componentes__painel t-corpo-pequeno texto-2">
            Painel: {aba === 'lista' ? 'Lista' : 'Calendário'}.
          </div>
        </Caso>
      </Grade>
    </Secao>
  )
}

/* -------------------------------------------------------------- Progresso */

const MERCADO = 50_000

function SecaoProgresso() {
  const envelopes = [
    { rotulo: 'Mercado', gasto: 37_500, limite: 50_000 },
    { rotulo: 'Transporte', gasto: 18_000, limite: 20_000 },
    { rotulo: 'Lazer', gasto: 23_000, limite: 20_000 },
  ]
  return (
    <Secao titulo="Progresso" nota="Barra com meta (fração em mono acima do trilho de 4 px) e anel sem meta de valor. A fração vem sempre escrita; perto e acima do limite somam ícone + mensagem.">
      <Grade>
        {[0, 25, 50, 75, 100].map((v) => (
          <Caso key={v} legenda={`Barra · Normal · ${v}%`}>
            <ProgressoBarra rotulo="Mercado" valor={(MERCADO * v) / 100} maximo={MERCADO} fracao={`${dinheiro((MERCADO * v) / 100)} de ${dinheiro(MERCADO)}`} />
          </Caso>
        ))}
        <Caso legenda="Barra · Perto do limite · 90%">
          <ProgressoBarra rotulo="Mercado" valor={45_000} maximo={MERCADO} fracao={`${dinheiro(45_000)} de ${dinheiro(MERCADO)}`} estado="perto" mensagem={`Perto do limite: faltam ${dinheiro(5_000)}`} />
        </Caso>
        <Caso legenda="Barra · Acima do limite">
          <ProgressoBarra rotulo="Mercado" valor={53_000} maximo={MERCADO} fracao={`${dinheiro(53_000)} de ${dinheiro(MERCADO)}`} estado="acima" mensagem={`Acima do limite em ${dinheiro(3_000)}`} />
        </Caso>
        <Caso legenda="Barra · Perto, mensagem padrão">
          <ProgressoBarra rotulo="Transporte" valor={19_000} maximo={20_000} fracao={`${dinheiro(19_000)} de ${dinheiro(20_000)}`} estado="perto" />
        </Caso>
      </Grade>
      <Grade>
        <Caso legenda="Em uso: envelopes (estadoDoLimite)">
          <div className="vitrine-componentes__pilha">
            {envelopes.map((e) => {
              const estado = estadoDoLimite(e.gasto, e.limite)
              return (
                <ProgressoBarra
                  key={e.rotulo}
                  rotulo={e.rotulo}
                  valor={e.gasto}
                  maximo={e.limite}
                  fracao={`${dinheiro(e.gasto)} de ${dinheiro(e.limite)}`}
                  estado={estado}
                  mensagem={estado === 'perto' ? `Perto do limite: faltam ${dinheiro(e.limite - e.gasto)}` : estado === 'acima' ? `Acima do limite em ${dinheiro(e.gasto - e.limite)}` : undefined}
                />
              )
            })}
          </div>
        </Caso>
        <Caso legenda="Em uso: metas (passar não é ruim, fica Normal)">
          <div className="vitrine-componentes__pilha">
            <ProgressoBarra rotulo="XP até o nível 8" valor={1240} maximo={1500} fracao="1.240 de 1.500 XP" />
            <ProgressoBarra rotulo="Sessão de flashcards" valor={12} maximo={20} fracao="12 de 20 cartões" />
            <ProgressoBarra rotulo="Água" valor={2.4} maximo={2} fracao="2,4 de 2 L" />
          </div>
        </Caso>
      </Grade>
      <div className="vitrine-componentes__linha">
        {([16, 24] as const).map((t) =>
          [0, 1, 2, 3, 4].map((v) => (
            <Caso key={`${t}-${v}`} legenda={`Anel ${t} · ${v * 25}%`}>
              <ProgressoAnel rotulo="Subtarefas" valor={v} total={4} tamanho={t} />
            </Caso>
          )),
        )}
        <Caso legenda="Anel sem fração">
          <ProgressoAnel rotulo="Etapas" valor={2} total={3} mostrarFracao={false} />
        </Caso>
      </div>
    </Secao>
  )
}

/* ------------------------------------------------------------------ Aviso */

const AVISOS: { tom: TomAviso; titulo: string; descricao: string; acao?: string }[] = [
  { tom: 'info', titulo: 'Importação em andamento', descricao: '128 de 340 lançamentos do extrato de outubro já foram lidos. Você pode continuar usando o app.' },
  { tom: 'sucesso', titulo: 'Google Calendar conectado', descricao: 'Seus eventos aparecem na Agenda e no Hoje a partir de agora.' },
  { tom: 'alerta', titulo: 'Google Calendar desconectado', descricao: 'Eventos novos não aparecem na Agenda até você reconectar.', acao: 'Reconectar' },
  { tom: 'perigo', titulo: 'O backup falhou', descricao: 'O último backup completo é de 12/11. Confira o espaço livre no Google Drive.', acao: 'Ver detalhes' },
]

function SecaoAviso() {
  const [fechados, setFechados] = useState<TomAviso[]>([])
  return (
    <Secao titulo="Aviso" nota="Faixa dentro da página. Com a Tag, é o único lugar de fundo tingido. Ícone de forma própria + título com o fato + descrição com a consequência; ação em texto e fechar opcionais.">
      <div className="vitrine-componentes__pilha" style={{ maxWidth: 700 }}>
        {AVISOS.filter((a) => !fechados.includes(a.tom)).map((a) => (
          <Aviso key={a.tom} tom={a.tom} titulo={a.titulo} descricao={a.descricao} acao={a.acao} aoAgir={() => {}} aoFechar={() => setFechados((f) => [...f, a.tom])} />
        ))}
        {fechados.length > 0 && (
          <div>
            <Botao tipo="texto" icone="desfazer" onClick={() => setFechados([])}>
              Mostrar os avisos de novo
            </Botao>
          </div>
        )}
        <Caso legenda="Sem ação e sem fechar (Configurações)">
          <Aviso tom="info" titulo="Confirmação sempre ligada" descricao="O assistente nunca altera seus dados sem você confirmar. Isso não pode ser desligado." />
        </Caso>
        <Caso legenda="Só o título, com ação (estado de erro da Agenda)">
          <Aviso tom="alerta" titulo="Google Calendar sem resposta desde 13:10" acao="Reconectar" aoAgir={() => {}} />
        </Caso>
      </div>
    </Secao>
  )
}

/* -------------------------------------------------------- Tag e Prioridade */

const TAGS: [TomTag, string][] = [
  ['neutro', 'Rascunho'],
  ['sucesso', 'Concluída'],
  ['alerta', 'Vence hoje'],
  ['perigo', 'Atrasada'],
  ['info', 'Sincronizado'],
]
const NIVEIS: NivelPrioridade[] = ['baixa', 'media', 'alta', 'urgente']

function SecaoEtiquetas() {
  return (
    <Secao titulo="Tag e Prioridade" nota="Tag: estado não clicável de 24 px, tom + ícone + texto. Prioridade: barras (1, 2 ou 3) e o nome do nível; só Urgente usa a cor de perigo, com o triângulo.">
      <div className="vitrine-componentes__linha">
        {TAGS.map(([tom, texto]) => (
          <Caso key={tom} legenda={`Tag · ${tom}`}>
            <Tag tom={tom}>{texto}</Tag>
          </Caso>
        ))}
        <Caso legenda="Tag · neutra com ícone próprio">
          <Tag icone="livro">caixa 3 de 5</Tag>
        </Caso>
      </div>
      <div className="vitrine-componentes__linha">
        {NIVEIS.map((n) => (
          <Caso key={n} legenda={`Prioridade · ${n}`}>
            <Prioridade nivel={n} />
          </Caso>
        ))}
      </div>
    </Secao>
  )
}

/* ------------------------------------------------------------------ Campos */

const ESTADOS_CAMPO = ['Padrão', 'Hover', 'Foco', 'Preenchido', 'Erro', 'Desabilitado'] as const

function CampoDoEstado({ estado, plataforma }: { estado: (typeof ESTADOS_CAMPO)[number]; plataforma: Plataforma }) {
  const cheio = estado === 'Preenchido' || estado === 'Erro'
  return (
    <Caso legenda={`${estado} · ${plataforma}`} className={estado === 'Hover' ? 'vc-hover' : estado === 'Foco' ? 'vc-foco' : ''}>
      <CampoTexto
        rotulo="E-mail"
        tipo="email"
        exemplo="voce@exemplo.com"
        defaultValue={cheio ? (estado === 'Erro' ? 'ana.souza@email' : 'ana.souza@email.com') : undefined}
        ajuda={estado === 'Desabilitado' ? 'Para trocar o e-mail, saia da conta e entre de novo.' : 'Usamos só para avisos da conta.'}
        erro={estado === 'Erro' ? 'Confira o formato: nome@dominio.com' : undefined}
        desabilitado={estado === 'Desabilitado'}
        plataforma={plataforma}
      />
    </Caso>
  )
}

const DISCIPLINAS: OpcaoSelect[] = [
  { valor: 'calculo', rotulo: 'Cálculo II' },
  { valor: 'fisica', rotulo: 'Física II' },
  { valor: 'algoritmos', rotulo: 'Algoritmos' },
  { valor: 'ingles', rotulo: 'Inglês instrumental' },
]

function SecaoCampos() {
  const [email, setEmail] = useState('')
  const [tocado, setTocado] = useState(false)
  const [data, setData] = useState('2026-11-20')
  const [hora, setHora] = useState('14:30')
  const [valor, setValor] = useState('45,00')
  const [busca, setBusca] = useState('')
  const [disciplina, setDisciplina] = useState('calculo')
  const [vazio, setVazio] = useState('')
  const emailErrado = tocado && email !== '' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)
  return (
    <Secao titulo="Campo de texto e Select" nota="Rótulo sempre visível, caixa de 44 no computador e 48 no celular. Erro: borda de 2 px + ícone + mensagem que diz como corrigir (aria-invalid e aria-describedby).">
      <div className="vitrine-componentes__duas-colunas">
        {(['computador', 'celular'] as const).map((p) => (
          <div key={p} className="vitrine-componentes__pilha">
            {ESTADOS_CAMPO.map((e) => (
              <CampoDoEstado key={e} estado={e} plataforma={p} />
            ))}
          </div>
        ))}
      </div>
      <Grade>
        <Caso legenda="Interativo: erro ao sair do campo">
          <CampoTexto
            rotulo="E-mail"
            tipo="email"
            exemplo="voce@exemplo.com"
            valor={email}
            aoMudar={setEmail}
            onBlur={() => setTocado(true)}
            ajuda="Usamos só para avisos da conta."
            erro={emailErrado ? 'Confira o formato: nome@dominio.com' : undefined}
          />
        </Caso>
        <Caso legenda="Data (input nativo, mono)">
          <CampoTexto rotulo="Prazo" tipo="date" valor={data} aoMudar={setData} />
        </Caso>
        <Caso legenda="Hora (input nativo, mono)">
          <CampoTexto rotulo="Início" tipo="time" valor={hora} aoMudar={setHora} ajuda="Fim às 15:30 (1h)." />
        </Caso>
        <Caso legenda="Com ícone">
          <CampoTexto rotulo="Buscar lançamentos" tipo="search" icone="busca" exemplo="mercado, uber, aluguel" valor={busca} aoMudar={setBusca} />
        </Caso>
        <Caso legenda="Valor (mono, teclado decimal)">
          <CampoTexto rotulo="Valor (R$)" inputMode="decimal" valor={valor} aoMudar={setValor} mono />
        </Caso>
      </Grade>
      <Grade>
        <Caso legenda="Select · Padrão (interativo)">
          <CampoSelect rotulo="Disciplina" opcoes={DISCIPLINAS} valor={disciplina} aoMudar={setDisciplina} />
        </Caso>
        <Caso legenda="Select · Hover" className="vc-hover">
          <CampoSelect rotulo="Disciplina" opcoes={DISCIPLINAS} valor="calculo" aoMudar={() => {}} />
        </Caso>
        <Caso legenda="Select · Foco" className="vc-foco">
          <CampoSelect rotulo="Disciplina" opcoes={DISCIPLINAS} valor="calculo" aoMudar={() => {}} />
        </Caso>
        <Caso legenda="Select · Vazio, com exemplo">
          <CampoSelect rotulo="Disciplina" opcoes={DISCIPLINAS} valor={vazio} aoMudar={setVazio} exemplo="Escolha a disciplina" ajuda="Liga a tarefa à matéria em Estudos." />
        </Caso>
        <Caso legenda="Select · Erro">
          <CampoSelect rotulo="Disciplina" opcoes={DISCIPLINAS} valor="" aoMudar={() => {}} exemplo="Escolha a disciplina" erro="Escolha uma disciplina para salvar a sessão." />
        </Caso>
        <Caso legenda="Select · Desabilitado">
          <CampoSelect rotulo="Disciplina" opcoes={DISCIPLINAS} valor="calculo" aoMudar={() => {}} desabilitado ajuda="A sessão já começou; a disciplina fica fixa." />
        </Caso>
        <Caso legenda="Select · Celular (48)">
          <CampoSelect rotulo="Disciplina" opcoes={DISCIPLINAS} valor={disciplina} aoMudar={setDisciplina} plataforma="celular" />
        </Caso>
      </Grade>
    </Secao>
  )
}

/* ---------------------------------------------------- Cartões e cabeçalho */

function SecaoCartoes() {
  return (
    <Secao titulo="Cartão de número" nota="Superfície com borda de 1 px, sem sombra: rótulo, número em Número/G e uma linha de detalhe. Não é clicável.">
      <Grade colunas={4}>
        <CartaoNumero rotulo="Saldo" valor={dinheiro(124_000)} detalhe="disponível hoje" />
        <CartaoNumero rotulo="Receitas" valor={dinheiro(230_000, { sinal: true })} detalhe="bolsa e freelas" />
        <CartaoNumero rotulo="Despesas" valor={dinheiro(-106_000)} detalhe="23 lançamentos" />
        <CartaoNumero rotulo="Previsão em 30/11" valor={dinheiro(38_000)} detalhe="com a fatura de 25/11" />
      </Grade>
      <Grade colunas={4}>
        <CartaoNumero rotulo="Estudado hoje" valor="1h20" detalhe="meta de 2h" />
        <CartaoNumero rotulo="Sequência" valor="6 dias" />
      </Grade>
    </Secao>
  )
}

function SecaoCabecalho() {
  return (
    <Secao titulo="Cabeçalho de página" nota="Título (Display no computador, Título no celular), fólio em Número/P e as ações à direita, com no máximo um Primário.">
      <Caso legenda="Computador · Raiz">
        <CabecalhoPagina
          plataforma="computador"
          titulo="Tarefas"
          folio="12 abertas · 3 vencem hoje · 1 atrasada"
          acoes={
            <>
              <Botao icone="chevron-baixo">Vistas salvas</Botao>
              <Botao tipo="primario" icone="mais">
                Nova tarefa
              </Botao>
            </>
          }
        />
      </Caso>
      <Caso legenda="Computador · Interna (Voltar e caminho)">
        <CabecalhoPagina
          plataforma="computador"
          titulo="Site da padaria"
          caminho="Projetos"
          folio="entrega 27/11 · R$ 2.400,00 · 10 dias restantes"
          aoVoltar={() => {}}
          acoes={
            <>
              <Botao icone="lapis">Editar</Botao>
              <BotaoIcone icone="mais-opcoes" rotulo="Mais opções" />
            </>
          }
        />
      </Caso>
      <div className="vitrine-componentes__linha">
        <Caso legenda="Celular · Raiz" largura={390} className="vitrine-componentes__celular">
          <CabecalhoPagina
            plataforma="celular"
            titulo="Tarefas"
            folio="12 abertas · 3 vencem hoje"
            acoes={
              <>
                <BotaoIcone icone="busca" rotulo="Buscar" />
                <Botao tipo="texto" icone="sino" aria-label="Alertas: 3">
                  <span className="t-numero-p">3</span>
                </Botao>
              </>
            }
          />
        </Caso>
        <Caso legenda="Celular · Interna" largura={390} className="vitrine-componentes__celular">
          <CabecalhoPagina plataforma="celular" titulo="Site da padaria" aoVoltar={() => {}} acoes={<BotaoIcone icone="mais-opcoes" rotulo="Mais opções" />} />
        </Caso>
      </div>
    </Secao>
  )
}

/**
 * Vitrine dos componentes compartilhados (#/vitrine/componentes): cada um em todos os estados do Figma.
 * Hover e foco são estados do CSS; aqui eles aparecem forçados (vc-hover, vc-foco) só para conferência.
 */
export function VitrineComponentes({ ponto }: { ponto: Ponto }) {
  return (
    <div className="vitrine-componentes">
      <CabecalhoPagina
        plataforma={plataformaDe(ponto)}
        titulo="Vitrine · Componentes"
        folio="Abas · Segmentado · Progresso · Aviso · Tag · Prioridade · Campos · Cartão de número · Cabeçalho"
      />
      <SecaoAbas />
      <SecaoSegmentado />
      <SecaoProgresso />
      <SecaoAviso />
      <SecaoEtiquetas />
      <SecaoCampos />
      <SecaoCartoes />
      <SecaoCabecalho />
    </div>
  )
}
