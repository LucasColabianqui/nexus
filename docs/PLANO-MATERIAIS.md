# Plano: Materiais de estudo (aba nova em Estudos)

Escrito em 22/11/2026, a partir do pedido do dono: guardar imagens, PDFs e outros materiais de estudo; o app sugere
a matéria (por IA ou algoritmo); a pessoa confirma; o material fica organizado, com a data do envio e a data da aula.
O dono delegou as decisões ("pesquise e decida o que for melhor").

## Pesquisa de campo (resumo)

- **Notion (guia oficial de semestre):** um banco único com todas as notas, cada uma com etiquetas (matéria, tipo) e a
  data criada sozinha; vistas filtradas por matéria e ordenadas por data. Lição: **uma lista só, com propriedades**, não
  pastas soltas. <https://www.notion.com/help/guides/get-organized-for-a-new-semester-with-notion>
- **Filer AI, ClassMory, YouLearn, StudyMate, Lernix, Ludico:** separam PDFs por matéria sozinhos, categorizam fotos do
  quadro no momento em que são tiradas e organizam por matéria/assunto; os mais completos geram resumos e flashcards a
  partir do material. Lição: **sugestão automática + confirmação rápida** é o padrão; foto do quadro é um caso central.
- Fontes: <https://www.producthunt.com/products/filer-ai/launches/filer-ai-2>,
  <https://apps.apple.com/th/app/classmory/id6748908407>,
  <https://play.google.com/store/apps/details?id=com.youlearn.main>,
  <https://apps.apple.com/us/app/id6747303987>, <https://apps.apple.com/us/app/id6758575022>.

## Decisões

1. **Onde:** uma aba nova **"Materiais"** em Estudos (Matérias · Revisão · Flashcards · Provas · **Materiais**). Na aba
   Matérias, cada matéria mostra quantos materiais tem e leva à aba filtrada. Não vira módulo próprio: o material é de
   estudo e se liga às matérias, provas e revisões que já existem.
2. **Enviar:** botão "Enviar materiais" + **arrastar e soltar** na aba (vários arquivos de uma vez). Aceita imagens
   (jpg, png, webp, heic quando o navegador abrir), PDF, e documentos comuns (docx, pptx, xlsx, txt, md) até **25 MB por
   arquivo**. No celular, o mesmo botão abre a câmera ou a galeria.
3. **Onde ficam os arquivos:** no navegador, em **IndexedDB** (o localStorage não comporta arquivos). Os dados do
   material (nome, matéria, datas, tipo, assunto, notas) vão na loja, como o resto (`estudos.materiais`), e entram no
   backup; o arquivo em si fica no IndexedDB e **não** entra no JSON do "Exportar tudo" (o texto da tela diz isso).
   Mostrar o espaço usado (navigator.storage.estimate) e pedir `navigator.storage.persist()`.
4. **Sugestão de matéria (a fila de "Organizar"):** cada arquivo enviado cai numa fila "Para organizar" com até 3
   sugestões, cada uma com o motivo escrito. Fontes, nesta ordem de peso:
   - **Horário da aula:** a data do arquivo (lastModified; EXIF da foto quando houver) cai dentro de um evento da Agenda
     cujo título cita uma matéria ("Aula de Física II", 09:00–11:00) → sugere Física II e já propõe a **data da aula**.
     É o caso da foto do quadro.
   - **Nome do arquivo e texto do PDF:** palavras que batem com o nome da matéria e com um vocabulário por matéria
     (montado dos títulos de tarefas, revisões, provas e assuntos já usados). Texto do PDF extraído localmente (pdf.js,
     carregado só quando preciso), só as primeiras páginas.
   - **IA (Groq), se ligada:** com o nome do arquivo e um trecho do texto (nunca a imagem nem o arquivo inteiro), a IA
     escolhe entre as matérias existentes e sugere um assunto curto. O que vai para a Groq respeita "Notas e estudos"
     em Configurações > Assistente.
   - A pessoa toca na sugestão (ou escolhe outra matéria, ou cria uma nova) e confirma; dá para confirmar vários de uma
     vez ("Aplicar a todos os de Física II"). Nada é arquivado sem a confirmação.
5. **O que cada material guarda:** nome, tipo de arquivo, tamanho, **matéria**, **data do envio** (automática), **data
   da aula** (sugerida ou digitada), **tipo de material** (Slides, Lista de exercícios, Prova antiga, Anotação, Foto do
   quadro, Livro/Artigo, Outro; sugerido pelo nome/formato), **assunto** (texto livre curto, sugerido), notas, favorito.
6. **Ver e achar:** lista agrupada por matéria ou por data, filtros (matéria, tipo, período, favoritos) e busca por
   nome/assunto/notas; abrir no próprio app (imagem em tela cheia, PDF no visualizador do navegador), baixar, editar os
   dados, apagar com Desfazer. A busca global (Ctrl K) também acha materiais.
7. **Ligações com o resto do Estudos:** a Próxima prova mostra "N materiais de <matéria>"; o detalhe do material
   oferece "Criar revisão" (revisão espaçada sobre o assunto). Flashcards a partir do material ficam para quando o
   módulo Flashcards existir (Onda A).
8. **Fora desta etapa:** OCR de foto (pesado), resumo automático do PDF, sincronizar arquivos entre aparelhos (precisa
   de servidor e conta — v2).

## Estados e qualidade

- Vazio ("Nenhum material ainda" + arrastar aqui), enviando (progresso por arquivo), erro (arquivo grande demais,
  formato não aceito, espaço cheio), fila de organizar, demonstração (?estado=) com materiais de exemplo **sem
  arquivos reais** (só os dados, com um aviso ao tentar abrir).
- As 4 larguras e os dois temas; alvos de 44/48 px; teclado e leitor de tela na fila e no arrastar.
- Testes: sugestão por horário de aula, por nome e texto, junção das fontes, IndexedDB com fake, fila e confirmação,
  filtros, persistência dos dados e o backup sem os arquivos.

## Andamento

- **Parte 1 (feita, 22/11):** aba Materiais; enviar por botão, arrastar e soltar e colar (Ctrl V); arquivos no
  IndexedDB (demonstração e testes na memória); fila "Para organizar" com sugestão por horário da aula (EXIF/data do
  arquivo × Agenda), nome do arquivo (nome, abreviação, romanos) e assuntos já estudados; "Aceitar as N sugestões";
  lista por matéria ou por data, busca, filtros e favoritos; detalhe com imagem e PDF, baixar, editar e apagar com
  Desfazer; contagem "N materiais" na aba Matérias levando à lista filtrada; limpeza dos arquivos apagados um dia depois
  (só os marcados); texto do backup avisa que os arquivos não vão no JSON. Testes em `src/modulos/estudos/materiais/`.
- **Parte 2 (feita, 22/11):** texto das 3 primeiras páginas do PDF (pdf.js 6.5.438, carregado só quando chega um PDF,
  com 8 s de prazo) entra no `trecho`; sugestão da IA pela rota local `/api/assistente/material` (vai só nome, trecho e
  matérias; só com a IA ligada e "Notas e estudos" liberado); materiais na busca do Ctrl K (abre o detalhe,
  `#/estudos/materiais/<id do material>`); "N materiais de <matéria> para revisar" na Próxima prova; "Criar revisão" no
  detalhe (amanhã, 7 e 30 dias, com Desfazer).
- **Depois:** OCR de foto, resumo do PDF, flashcards a partir do material (com o módulo Flashcards), arquivos entre
  aparelhos (v2, com conta e servidor).
