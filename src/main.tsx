import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './design/tokens.css'
import './design/tipografia.css'
import './estilos/base.css'
import './estilos/movimento.css'
import { App } from './App'
import { ancorarRelogio, usarRelogioReal } from './dados/formato'
import { prepararPersistencia } from './dados/persistencia'

// Antes de tudo: ler o que está guardado e ancorar o relógio de demonstração (o tempo continua de onde parou).
const persistencia = prepararPersistencia()
if (persistencia.relogioReal) usarRelogioReal()
else if (persistencia.partidaReal !== undefined) ancorarRelogio(persistencia.partidaReal)

// O app instalável abre sem internet (public/sw.js). Só no build: no `npm run dev`, um service worker de um preview
// antigo na mesma porta é desregistrado, para não servir módulos velhos.
if ('serviceWorker' in navigator) {
  if (import.meta.env.PROD) {
    window.addEventListener('load', () => void navigator.serviceWorker.register('/sw.js').catch(() => {}))
  } else {
    void navigator.serviceWorker.getRegistrations().then((rs) => rs.forEach((r) => void r.unregister()))
  }
}

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <App persistencia={persistencia} />
  </StrictMode>,
)
