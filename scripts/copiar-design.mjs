// Copia o pacote gerado do Figma (figma/codigo) para dentro do app.
// Rode depois de exportar de novo do Figma: npm run design
import { cpSync, existsSync, mkdirSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..')
const origem = join(raiz, 'figma', 'codigo')
if (!existsSync(origem)) {
  console.error('Não achei figma/codigo. Gere com: python -I figma/ferramentas/gerar-codigo.py')
  process.exit(1)
}
const destinoDesign = join(raiz, 'src', 'design')
mkdirSync(join(destinoDesign, 'icones'), { recursive: true })
for (const f of ['tokens.css', 'tipografia.css']) cpSync(join(origem, f), join(destinoDesign, f))
for (const f of readdirSync(join(origem, 'icones'))) cpSync(join(origem, 'icones', f), join(destinoDesign, 'icones', f))
mkdirSync(join(raiz, 'public', 'marca'), { recursive: true })
for (const f of readdirSync(join(origem, 'marca'))) cpSync(join(origem, 'marca', f), join(raiz, 'public', 'marca', f))
console.log('Design copiado de figma/codigo para src/design e public/marca.')
