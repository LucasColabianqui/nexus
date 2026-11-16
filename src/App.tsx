import { useState } from 'react'
import { useAparencia } from './aparencia'
import { EstadoVazio } from './componentes/Estados'
import { diaDeExemplo } from './dados/exemplo'
import { rotuloDe } from './dados/modulos'
import { usePonto } from './ponto'
import { Configuracoes } from './telas/Configuracoes'
import { Hoje, type EstadoHoje } from './telas/Hoje'
import { Moldura } from './telas/Moldura'

const ESTADOS: EstadoHoje[] = ['cheio', 'vazio', 'concluido', 'carregando']

/** Estado do Hoje para conferência: ?estado=cheio|vazio|concluido|carregando (padrão: cheio). */
function estadoDaUrl(): EstadoHoje {
  const e = new URLSearchParams(window.location.search).get('estado') as EstadoHoje | null
  return e && ESTADOS.includes(e) ? e : 'cheio'
}

export function App() {
  const aparencia = useAparencia()
  const ponto = usePonto()
  const [tela, setTela] = useState('hoje')

  return (
    <Moldura ponto={ponto} ativo={tela} alertas={diaDeExemplo.alertas} aoNavegar={setTela}>
      {tela === 'hoje' ? (
        <Hoje estado={estadoDaUrl()} ponto={ponto} />
      ) : tela === 'configuracoes' ? (
        <Configuracoes tema={aparencia.tema} densidade={aparencia.densidade} aoMudarTema={aparencia.setTema} aoMudarDensidade={aparencia.setDensidade} />
      ) : (
        <EstadoVazio
          tipo="vazio"
          titulo={`${rotuloDe(tela)} ainda não foi construído`}
          descricao="Esta parte já está desenhada no Figma e entra nas próximas etapas da v1."
          acao="Voltar para o Hoje"
          aoAgir={() => setTela('hoje')}
        />
      )}
    </Moldura>
  )
}
