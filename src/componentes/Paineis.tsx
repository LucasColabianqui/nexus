import type { Compromisso, Habito } from '../dados/tipos'
import { Botao } from './Botao'
import { Icone } from './Icone'
import { LinhaLista, MarcadorAgora, Secao } from './Lista'
import './paineis.css'

/** Resumo do assistente no Hoje. Só lê; mudanças sempre passam por uma proposta com Confirmar. */
export function ResumoAssistente({ texto, aoAbrir }: { texto: string; aoAbrir?: () => void }) {
  return (
    <section className="resumo" aria-label="Resumo do assistente">
      <p className="resumo__titulo t-rotulo">
        <Icone nome="assistente" className="texto-2" />
        Resumo do assistente
      </p>
      <p className="t-corpo texto-2">{texto}</p>
      <Botao tipo="texto" className="resumo__acao" onClick={aoAbrir}>
        Abrir no assistente
      </Botao>
    </section>
  )
}

/** Agenda do dia: compromissos com a hora em mono e o marcador de agora depois do que já começou. */
export function AgendaDoDia({ compromissos, agora, contagem }: { compromissos: Compromisso[]; agora?: string; contagem: string }) {
  return (
    <section aria-labelledby="secao-agenda">
      <Secao id="secao-agenda" titulo="Agenda" contagem={contagem} />
      <ul>
        {compromissos.map((c, i) => (
          <FragmentoAgenda key={c.id} c={c} marcador={agora && i === 0 ? agora : undefined} />
        ))}
      </ul>
    </section>
  )
}

function FragmentoAgenda({ c, marcador }: { c: Compromisso; marcador?: string }) {
  return (
    <>
      <LinhaLista icone={c.icone} titulo={c.titulo} descricao={c.descricao} valor={c.hora} />
      {marcador && <MarcadorAgora hora={marcador} />}
    </>
  )
}

/** Hábitos do dia: caixa de marcar neutra (sem cobre: marcar não é a ação principal), sequência em mono. */
export function HabitosDoDia({ habitos, aoAlternar }: { habitos: Habito[]; aoAlternar: (id: string) => void }) {
  const feitos = habitos.filter((h) => h.feito).length
  return (
    <section aria-labelledby="secao-habitos">
      <Secao id="secao-habitos" titulo="Hábitos" contagem={`${feitos} de ${habitos.length}`} />
      <ul>
        {habitos.map((h) => (
          <li key={h.id} className="habito">
            <label className="habito__rotulo">
              <input type="checkbox" className="visualmente-oculto" checked={h.feito} onChange={() => aoAlternar(h.id)} />
              <span className="caixa" aria-hidden="true">
                <Icone nome="visto" tamanho={16} />
              </span>
              <span className="t-corpo">{h.nome}</span>
            </label>
            <span className="t-numero-p texto-3">sequência {h.sequencia}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
