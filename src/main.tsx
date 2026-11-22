import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './design/tokens.css'
import './design/tipografia.css'
import './estilos/base.css'
import { App } from './App'
import { ancorarRelogio, usarRelogioReal } from './dados/formato'
import { prepararPersistencia } from './dados/persistencia'
import { marcarRelogioRealSeConectou } from './google/cliente'

// Antes de tudo: ler o que está guardado e ancorar o relógio de demonstração (o tempo continua de onde parou).
marcarRelogioRealSeConectou()
const persistencia = prepararPersistencia()
if (persistencia.relogioReal) usarRelogioReal()
else if (persistencia.partidaReal !== undefined) ancorarRelogio(persistencia.partidaReal)

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <App persistencia={persistencia} />
  </StrictMode>,
)
