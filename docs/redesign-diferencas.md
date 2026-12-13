# Redesign (Arca 134): onde a implementação difere do canvas

Documento vivo para a validação final. Cada tela lista **o que o board mostra e o app não faz (ou faz de outro jeito)**,
com o motivo e o que escolhi. Marque ao validar: `[x]` aberto, `[x]` aceito, `[~]` ajustar.

Canvas: https://claude.ai/artifact/G25cnpQB7hxdQrMkLCdYjf (boards 150–181). PRs em pilha, #150 a #174 até aqui.

## Decisões que ficaram para o autor julgar

- [x] **Tecla de "marcar como lido" (L)** e a abreviação **"OA"** para OpenAlex: escolhi uma, conferir no resultado.
- [x] **Teclas da auditoria**: o board mostra 1/2/3 (Correta/Corrigida/Incorreta); o app mantém A/E/R e P, as mesmas da aba Respostas.
- [x] **Interruptor "Ordenar por relevância prevista"** da triagem guiada: o board o põe na barra; ficou na faixa abaixo, junto dos avisos da ordem.

## 151 · Início (#170, #171)

Seguiu a versão "copy" e depois o esclarecimento do autor: projeto com interação com a revisão mostra a triagem; os demais, a leitura.

- [x] "Buscar em acesso aberto" no bloco "Sem PDF": o app mostra "sem arquivo vinculado"; essa busca não parte da Início.
- [x] "Recentes" usa `last_opened_at` (novo); um projeto nunca aberto conta a partir da criação.
- [x] "Próximos prazos" reaproveita o componente de prazos de antes (cartões em coluna), não o desenho de linhas do board.
- [x] "Triagem por título e resumo N de M": M é o total de artigos do projeto (o board não diz se desconta arquivados).

## 152 · Novo projeto (#172)

- [x] Sem diferenças conhecidas além do estilo do campo (usa o `input-field` do app).

## 153 a 157 · Projeto (#151 a #158)

- [x] **Artigos (153)**: filtro por categoria fora do popover de filtros (ficou o que existia: a coluna de categorias saiu da tabela).
- [x] **Painel do artigo (inspetor)**: seções de origem e resumo ainda no estilo antigo; faltam os chips "+ categoria" e "Resumir com IA" do board.
- [x] **Visão geral (154)**: falta "Exportar gráficos".
- [x] **Diário (155)**: o board não tem cabeçalho de página; o app mantém o título da seção.
- [x] **Histórico (157)**: a seção "Resultados por base" mantém o desenho antigo.

## 158 · Nova busca (#159)

- [x] Sem diferenças conhecidas além das decisões abertas acima (OA).

## 159 a 163 · Investigação (#160 a #164)

- [x] **159 Nova investigação**: ficaram de fora o tipo de resposta por pergunta, "Vira categoria" e "Começar das categorias do projeto" (o app não tem esses conceitos).
- [x] **159 Lista na barra lateral**: o board mostra data e contagem; status, modelo e tamanho foram para o tooltip.
- [x] **160 Em andamento**: a etapa "Indexar os PDFs" aparece sempre como feita (o app não reporta o progresso da indexação nessa tela); "Agora:" mostra o título sem "· P3".
- [x] **161 Chamadas**: o rótulo de status na lista é curto ("ok", "erro"); o tempo "N s" por chamada não existe.
- [x] **162 Respostas**: confiança, evidências e botões como no board; o progresso "Revisadas" fica na barra de filtros.
- [x] **163 Auditoria**: teclas (ver acima); o modo "revisar em sequência" virou o comportamento normal (a tela abre no primeiro pendente).

## 164 a 167 · Revisão sistemática (#165 a #169)

- [x] **164 Triagem**: a decisão rápida (Incluir/Dúvida/Excluir) aparece ao passar o mouse na linha, usando o primeiro rótulo de cada tipo; o menu "Rótulo" continua ao lado.
- [x] **165 Triagem guiada**: interruptor da ordem (ver acima); "Só pendentes" e etapa na barra como no board.
- [x] **166 PRISMA**: falta o X para fechar o painel "De onde vem o número" (ele sempre mostra uma caixa); "Exportar" e "Tabela de dados" ficam acima do diagrama, não no cabeçalho.
- [x] **167 Avaliar sugestões**: o checklist foi acrescentado, mas o parágrafo e o restante da aba (classificador, simulação) mantêm o texto de antes; o motor aparece como "provedor/modelo" do app.

## 168 · Perguntar aos projetos (#173)

- [x] Faltam o nome do modelo da resposta ("gemini-2.5-flash") e "3 fontes" na lista de conversas: o app não guarda isso.
- [x] O botão de enviar fica fora da caixa de texto (validado no épico #44: caixa e botão têm a mesma altura).

## 169 · Leitor (#174)

- [x] O título do artigo fica na barra do leitor; no board ele está no caminho da barra de título, que não conhece o artigo.
- [x] O cartão de categorias do board (chips de valores, Sim/Não nas teclas 1/2) não foi refeito: o painel usa os editores da matriz de categorias.
- [x] As abas do painel lateral (Anotações, Pesquisar, Insights IA) mantêm o estilo de antes; o board as mostra como controle segmentado.
- [x] O botão de ajuda mantém o texto "Ajuda" (o board não o mostra na barra).

## 170 · Configurações (#175)

Feito: lista de seções à esquerda (Aparência, Chaves das bases com "2/4", Inteligência artificial, Backup e segurança, Atualizações, Lixeira com contagem) e uma tela por seção, com título e subtítulo; a rota passou a `/settings/:seção`.

- [x] **Dentro de "Inteligência artificial"**: os provedores continuam como campos empilhados (sem a linha "nome · campo · selo"), sem os selos "sem chave / configurada / respondendo"; "Por tarefa" continua como cartões, não como a tabela Tarefa · Provedor · Modelo; o bloco RAG não é um "Avançado" recolhível com o resumo "trecho 1000 · sobreposição 200 · 10 trechos".
- [x] **Chaves das bases**: sem selos de estado por chave.
- [x] **Aviso de nuvem** da IA: mantém o texto e o desenho antigos (o board o põe como aviso âmbar de uma linha).
- [x] A lista de seções é desenhada dentro da página, não na coluna lateral do shell; visualmente é igual.
- [x] As outras seções (Aparência, Backup, Atualizações, Lixeira) mantêm o conteúdo de antes, só sem a moldura de cartão e com o título da seção no cabeçalho.

## 171 · Biblioteca de PDFs (#176)

Feito: título e subtítulo do board, "Adicionar PDF" no cabeçalho, quatro cartões (Arquivos, Espaço usado, Reutilizados, Órfãos, com a nota do que significam), busca "Nome do arquivo ou título do artigo", filtro Todos/Reutilizados/Órfãos com contagem, "Ordenar" (Tamanho ↓ por padrão; também Mais recentes e Nome), tabela Arquivo (mono) · Tamanho · Adicionado (dd/mm/aaaa) · Artigo vinculado, "Abrir" e o menu "⋯" (Vincular a outro artigo, Excluir PDF). Sem link de voltar.

- [x] **Artigo vinculado**: o app mostra "Utilizado em N artigos" e a lista de artigos com o projeto, não só o primeiro título com o projeto em cinza como no board.
- [x] **"Abrir"** só aparece quando há artigo; abre o leitor do primeiro artigo ligado. Para um PDF órfão o board não diz o que "Abrir" faria.
- [x] A coluna "Adicionado" perdeu a hora (o board mostra só a data).
- [x] O link "Voltar aos projetos" saiu; o teste E2E de aparência dos links de voltar passou a conferir só a página de Termos (até o board 174).

## 172 · Agenda, calendário (#177)

Feito: título com navegação do mês (anterior, mês, próximo, "Hoje"), seletor Calendário / Lista de prazos, "Novo evento", grade do mês com uma pílula por prazo na cor do evento (um intervalo repete a sigla em cada dia), o dia de hoje marcado, e à direita "Eventos e revistas" com contagem, busca "Evento ou sigla" e um cartão por evento (categoria, "SIGLA · Título", prazos com caixa de marcar, data ou "venceu há N d").

- [x] **Menu "⋯"** do cartão: o board tem "Abrir site" e "Mais ações"; o app mantém os três ícones (abrir URL, editar, excluir), porque os testes e a E2E os usam pelo título. Dá para trocar por um menu se preferir.
- [x] **Selo de vencido no cartão**: mostra "venceu há N d" (o board mostra "venceu 01/02", a data).
- [x] **Busca** do painel também filtra a grade (o board não diz).
- [x] Clicar num dia vazio abre "Novo evento" com aquela data (comportamento de antes, mantido).
- [x] Os pontinhos do calendário pequeno da Início continuam como antes; só a Agenda ganhou a grade com pílulas.

## 173 · Agenda, lista de prazos (#177)

Feito: subtítulo "Eventos, prazos e chamadas de periódicos", barra com busca, Pendentes / Feitos / Todos com contagem, categoria e o interruptor "Mostrar vencidos há mais de 60 dias"; tabela agrupada por mês (Prazo, Evento ou revista com ponto colorido, Tipo, Data, Situação) e o aviso "Os N prazos venceram há mais de 60 dias" com "Marcar os N como feitos".

- [x] **Ordem dos meses**: crescente (o mais próximo primeiro). O board mostra abril acima de fevereiro; achei crescente mais útil para prazos futuros.
- [x] **Padrão do interruptor**: ligado (como no board), então nada some sem o autor desligar; o aviso aparece sempre que há prazo vencido há mais de 60 dias, com o interruptor ligado ou não.
- [x] **Filtro padrão**: "Pendentes" (o board também o mostra selecionado).
- [x] **Situação** além de "venceu há N d": "hoje", "em N d" e "feito".
- [x] Os nomes dos botões mudaram de "Novo Evento" e "Lista de Prazos" para "Novo evento" e "Lista de prazos" (E2E ajustado); a janela "Novo Evento / Periódico" fica para os boards 175–181.

## 174 · Termos de uso e IA (#178)

Feito: coluna de leitura com "Nesta página" ao lado (sumário que rola até a seção e marca a que está sendo lida), "Atualizado na versão 1.3.1", texto de abertura em serifada, "O que cada base permite" com uma linha por base (nome, selo Livre/Metadados livres/Restritivo, texto e link da política) e a isenção de responsabilidade em aviso âmbar. Sem link de voltar; a página deixou de ser um cartão.

- [x] **Texto das bases encurtado** como no board (o texto antigo era mais longo; por exemplo, o do Scopus perdeu a menção a "OpenAI" e o do Web of Science o "Totalmente restritivo"). Confira se o resumo basta juridicamente.
- [x] **"IA e as suas chaves"** não tem título próprio no board: o item do sumário aponta para o segundo parágrafo de abertura.
- [x] **"Atualizado na versão"** é uma constante (`TERMS_VERSION`) que precisa ser mudada à mão quando os termos mudarem; não acompanha a versão do app.
- [x] **E2E de links de voltar**: sem links de voltar restantes além do leitor, o teste passou a conferir o do leitor (importa um PDF de teste).

## 175–181 · Janelas: a base e as perguntas do app (#179)

Feito: a janela padrão (`Modal`) ganhou o desenho do board (cantos 14px, sombra, título 15px, descrição pequena, X em quadrado de 28px), um ícone em quadrado colorido antes do título (`icon` e `tone`) e a barra de baixo `ModalFooter` (fundo cinza, linha em cima, dica à esquerda e botões à direita, colada ao fim quando a janela rola). As perguntas e avisos do app (`confirm`/`inform`) usam o ícone e a barra sem fundo do board 181: lixeira vermelha para perguntas destrutivas.

As janelas de cada board entram nos PRs seguintes, uma seção por PR.

- [x] **Avisos (`inform`)** mostram sempre o ícone neutro (i). O board usa um visto verde para "PDFs importados"; o app usa o mesmo aviso para sucessos e erros, e não sei qual é qual sem mexer em cada chamada.
- [x] A barra de baixo só está nas perguntas do app por enquanto; as demais janelas ganham quando cada board for refeito.

## 175 · Janelas de busca (#180)

Feito: resumo da busca com os números em cartões (Novos em verde), uma linha por base com o resultado na cor do desfecho, "Descartar" à esquerda na barra de baixo e "Salvar N novos no projeto" à direita; janela "chave necessária" com o ícone de chave no título e a barra de baixo.

- [x] **Resumo da busca**: mantive os quatro números (Encontrados, Repetidos, Já no projeto, Novos), que fecham a conta validada no épico #44; o board tem três (Retornados, Novos, Repetidos).
- [x] **Lista de artigos** continua dentro da janela (com o filtro "só o que não está no projeto"); no board ela fica atrás de "Ver a lista".
- [x] **Tabela por base**: sem a coluna "Novos" por base (o app não sabe quantos novos vieram de cada base) e sem o selo "completa"/"parou no limite"; o desfecho aparece na cor e no texto da linha.
- [x] **Subtítulo** da janela: o app mantém "Nada foi salvo ainda…"; o board mostra a consulta ("título contém …"), que a janela não recebe.
- [x] **Chave necessária**: o board pede a chave ali mesmo (campo, "Salvar e buscar", "Buscar sem a Scopus"); o app só leva para as Configurações. Fazer o campo inline é trabalho novo (salvar chave e retomar a busca), não só visual.

## 176 · Janelas de artigo (#181)

Feito: **Editar metadados** (grupos Identificação, Publicação e Resumo, Ctrl Enter salva e aparece como dica na barra de baixo, "Cancelar" e "Salvar"); **Arquivar** ("Arquivar este artigo?", "Ele sai da lista de ativos e volta quando você quiser.", campo "Motivo (opcional)" com "ex.: fora do escopo", "Cancelar" e "Arquivar"); **Importar de outro projeto** (barra com "N escolhidos" e "Importar N").

- [x] **Anexar PDF** ficou como estava: o board tem uma área "Solte o PDF aqui", "Buscar em acesso aberto" e "Usar um PDF da biblioteca". Arrastar e soltar e a busca em acesso aberto a partir da janela são recursos novos, não só visuais.
- [x] **Importar de outro projeto**: falta o selo "já está neste projeto" e o campo "Filtrar" continua com o nome antigo; o app não sabe, ao listar, quais artigos o projeto de destino já tem.
- [x] **Editar metadados**: o autor do board é um campo de chips ("Hersbach, H." etc., "+38"); o app mantém um campo de texto com ";" entre os nomes. "Preencher com IA" continua no alto da janela.
- [x] O texto "Por que este artigo não é relevante?" do campo de motivo virou "ex.: fora do escopo", como no board, e o rótulo "Motivo (opcional)" ficou só para leitores de tela.

## 177 · Janelas de citação (#182)

Feito: **Citar artigo** (título "Citar artigo" com o título do artigo embaixo; "Copiar" na barra de baixo, que fica verde com "Copiado!"); **Citar N artigos** (título com a contagem, "Copiar tudo" na barra de baixo); **Explorar citações** com a barra de baixo ("Cancelar", "Buscar").

- [x] **Estilos**: o board tem um controle ABNT / APA / BibTeX / RIS; o app mantém o seletor de estilo com todos os estilos que já tinha, e a forma de exibição (HTML, texto, BibTeX) como botões. Trocar pelos quatro do board tiraria estilos que o app oferece.
- [x] **"Lembra o último formato"** (dica do board) não existe no app: ele não guarda a escolha.
- [x] **Baixar .bib** (citação em massa) não existe; é recurso novo.
- [x] **Citação em massa** cita os artigos lidos do projeto, não "os selecionados na lista"; o subtítulo diz isso. A ordem tem seletor (autor ou ano), não só a alfabética do board.
- [x] **Explorar citações** no board mostra a lista de referências/quem cita dentro da janela, com "Adicionar" por artigo; o app mostra o volume e passa pelo resumo da busca (decisão do #51: nada entra sem revisão). Só a barra de baixo foi refeita.
- [x] O bloco da citação continua com o estilo de antes (sem a fonte serifada do board); o metadado editável segue no acordeão.

## 178 · Janelas do projeto (#183)

Feito: **PDFs em acesso aberto** (título e "N artigos sem PDF procurados", três números Baixados / Sem versão aberta / Falharam e "Concluir" na barra de baixo; os grupos detalhados continuam embaixo); **Categorias** (título "Categorias", subtítulo, "Concluir" na barra de baixo); **Acesso rápido** (título).

- [x] **Categorias**: o board mostra uma lista com alça para arrastar, tipo como selo e "⋯"; o app mantém as linhas de antes (tipo como selo, lápis e lixeira, edição na própria linha) e não reordena por arrastar. O subtítulo do board diz que as categorias "viram perguntas na investigação", o que o app ainda não faz; o texto só fala da aba Categorias.
- [x] **Acesso rápido**: o board agrupa por nome do grupo ("WorCAP", "Reuniões"), com alças e "⋯" por item, e botões "Link ou arquivo" e "Novo grupo". O app mantém a lista com arrastar para reordenar e o formulário embaixo; só o título mudou.
- [x] **PDFs em acesso aberto**: "Falharam" soma as falhas e as cópias abertas que o download automático não conseguiu baixar (o exemplo do board, "o link aberto devolveu uma página, não um PDF", é desse caso). O botão "Abrir link" do board é o "Abrir a página" que já existia.

## 179 · Janelas da revisão e da investigação (#184)

Feito: **Critérios do projeto** (título e subtítulo do board, "Incluir quando" com visto verde e "Excluir quando" com X vermelho, "Concluir" na barra de baixo com a dica "Salvos ao sair de cada campo"); **Rótulos de triagem** ("Concluir" na barra de baixo); **Refazer o índice antes de rodar?** (pergunta do board, número de PDFs na barra, "Cancelar" e o botão de confirmar); **A cota acabou** (ícone vermelho ao lado do título e "Entendi" sem fundo na barra).

- [x] **Critérios**: falta o campo "Pergunta da revisão" (o app não guarda a pergunta da revisão). Os critérios continuam salvando sozinhos, então não há "Cancelar"/"Salvar critérios"; o botão é "Concluir".
- [x] **Rótulos**: o board mostra um seletor Título e resumo / Texto completo, uma lista simples com a tecla de cada rótulo (1 a 4) e o botão "Motivo de exclusão". O app mantém a janela de antes (rótulos por tipo, renomear, mover, apagar, modelo PRISMA 2020); só ganhou a barra de baixo.
- [x] **Cota**: o board diz o nome do provedor ("A cota do Gemini acabou"), quantas chamadas já foram feitas, "Detalhes técnicos" e os botões "Trocar modelo" e "Tentar de novo". O app mantém "Limite de Cota Atingido" e o texto geral; retomar as chamadas que faltam é recurso novo.
- [x] **Como ler a auditoria** ficou como estava (o board mostra só o texto curto e um exemplo; o app tem o gráfico e as explicações mais longas).
- [x] O nome acessível das janelas não mudou ("Recalcular os PDFs", "Critérios de inclusão e exclusão"), só o título que aparece na tela.

## 180 · Janelas da agenda e do diário (#185)

Feito: **Novo evento / Editar evento** (título do board, grupos "Evento ou revista" e "Prazos", barra de baixo com "Cancelar" e "Criar evento", que vira "Salvar" ao editar). O nome acessível da janela continua "Novo Evento / Periódico".

- [x] **Tipo do evento**: o board usa um seletor de quatro opções (Periódico, Simpósio, Congresso, Outro); o app mantém a lista de categorias (com Workshop) e o seletor de cor do emblema, que o board não mostra.
- [x] **Prazos**: o board mostra uma linha por prazo (nome, data e hora, X para remover) e "+ Prazo"; o app mantém os cartões com tipo "Pontual/Intervalo", data, hora opcional e "Criar Novo Campo".
- [x] **Site (opcional)** do board se chama "Link / URL da Chamada" no app.
- [x] **Histórico de versões do diário** ficou como estava. O board mostra uma lista de versões à esquerda e, à direita, a comparação com o texto atual (verde o que entrou, vermelho o que saiu) e "Restaurar esta versão"; hoje o app lista as versões com "Restaurar" em cada uma, sem comparar. A comparação é recurso novo.

## 181 · Janelas de aviso e ajuda (#186)

Feito: **Erro** (ícone vermelho ou âmbar no título conforme o erro, "Ver detalhes técnicos" à esquerda da barra de baixo, "Copiar Logs" quando os detalhes estão abertos, "Entendi"); **Novidades** (título "Versão 1.3.1", linha "Novidades: o que mudou…", "Continuar" na barra de baixo, no lugar de "Entendido, vamos lá!"). A pergunta destrutiva e o aviso do board já vieram com a base das janelas (#179).

- [x] **Erro**: o board termina com uma ação do contexto ("Anexar outro PDF") e "Copiar detalhes" sempre visível; o app só tem "Entendi" e mostra "Copiar Logs" depois de abrir os detalhes. As ações por contexto seriam recurso novo, uma por tipo de erro.
- [x] **Novidades**: o board tem a etiqueta "NOVIDADES" em cima do título e o link "Ver todas as versões"; o app mostra a etiqueta como subtítulo e já lista todas as versões na própria janela, então não há link.
- [x] **Chave de IA necessária**: o board pede a chave ali mesmo ("Salvar e continuar", "Usar outro provedor"); o app só leva às Configurações, como na janela de chave das bases (board 175).
- [x] **Ajuda**: o board tem busca ("Como faço para…") e uma lista de tópicos que abre cada um; o app mantém a janela de ajuda que mostra o guia da tela atual. Busca e lista de tópicos são recurso novo.

## Rodada de correções (PR de correções, depois da primeira validação)

Regra que o autor fixou: a interface fica igual ao board; só se diverge quando o board pressupõe uma funcionalidade que o sistema não tem. Reaproveitar o desenho antigo não conta. Os itens abaixo foram refeitos nessa regra; marque `[x]` se ficou certo.

- [x] **Base (150)**: cor e medidas da sidebar do projeto, botões de 32px/13px, fonte base de 13px, margem lateral de 28px e telas ocupando a largura toda (antes havia colunas centradas de 1200/1280px).
- [x] **Início (151)**: "Próximos prazos" em linhas, calendário compacto com letras e linha sob os dias com prazo, cartões no tamanho do board, título de 30px, "Termos de uso" na cor de destaque. A triagem conta arquivados como progresso; o projeto só vira "Revisão sistemática" depois que um artigo recebe uma decisão.
- [x] **Novo projeto (152)**: centralizado na vertical; "Importar um projeto" é link de texto.
- [x] **Artigos (153)**: o botão "Filtros" mostra a quantidade em selo de destaque. **Painel do artigo**: resumo na fonte de leitura, palavras-chave em chips, origem numa linha discreta (sem os chips "+ categoria" e "Resumir com IA", por decisão do autor).
- [x] **Visão geral (154)**: "Exportar gráficos" salva ano, bases e editoras num SVG. Desde a Arca 201, há também um gráfico por categoria estruturada.
- [x] **Histórico (157)**: "Resultados por base" como tabela Base × Retornados, com "Salvos no projeto" e a nota de quantos já estavam no projeto.
- [x] **Nova investigação (159)**: cartões de "Começar de um conjunto" com o escolhido marcado, perguntas em linhas P1…Pn, "+ Pergunta", barra de baixo com margem. Tipo de resposta, "Vira categoria" e "das categorias do projeto" ficam no Arca (#200).
- [x] **Em andamento (160)**: "Investigação" com o selo "Rodando" e "Iniciada às HH:MM · modelo · N artigos · M perguntas"; "Indexar os PDFs" só aparece feita quando todos os artigos já passaram por ela.
- [x] **Configurações › IA (170)**: provedores em linhas com selo "sem chave"/"configurada" ("respondendo" precisaria de uma chamada ao provedor e não existe), "Por tarefa" em tabela com o modelo sugerido por provedor e o selo "rec.", RAG recolhível com o resumo dos números.
- [x] **Ctrl+K**: ações das telas (nova entrada do diário e histórico, novo evento e navegação da agenda, ordenar e filtrar artigos, categorias, acesso rápido, critérios e rótulos, importar) e mais destinos (seções das Configurações, nova investigação, avaliação, novidades, ajuda).

- [x] **Biblioteca de PDFs (171)**: cartões com etiqueta em maiúsculas, tabela com colunas e cabeçalho do board, sem moldura de cartão.
- [x] **Configurações › Chaves das bases**: mesmo desenho de linhas dos provedores (nome, campo, selo), com as dicas embaixo. O board não mostra essa seção; segui o padrão da IA.
- [x] **Leitor (169)**: abas do painel lateral (Anotações, Insights IA, Pesquisar) como controle segmentado, na ordem do board. O cartão de categorias do artigo continua com os editores da matriz.
- [x] **Termos (174)**: aviso de responsabilidade sem borda, só o fundo âmbar. **Artigos (153)**: tabela direto na página, cabeçalho e linhas nas medidas do board.

- [x] **Investigação (161, 162)**: filtros de Respostas e Chamadas como controle segmentado; o selo de uma investigação sem erros diz "Concluída". A coluna "Trechos" da lista de chamadas e "Prompt completo e resposta bruta" ficam de fora: o app não guarda esses dados por chamada.
- [x] **Avaliar sugestões (167)**: comparação e simulação lado a lado (3 para 2), sem os botões da triagem no topo. Os resultados da medição (tabelas de motores, calibração) continuam como estavam, porque o board só mostra o estado inicial.
- [x] **Perguntar (168)**: o botão de enviar fica dentro da caixa, num botão de ícone, e a caixa cresce com o texto. Troca a decisão antiga de manter o botão fora da caixa; o teste E2E agora confere que ele está dentro.
- [x] **Início (151)**: as datas do prazo na lista seguem a Agenda ("02 a 05/12/2026"); a tela não rola mais sem necessidade.
- [x] **Triagem guiada (165)**: margens do modo de foco ajustadas ao novo espaçamento (sumiu a barra de rolagem horizontal).

- [x] **Novo evento (180)**: um prazo por linha (nome, data, X) e "+ Prazo"; o tipo do evento é controle segmentado com as cinco categorias do app (o board mostra quatro; Workshop existe no app); "Nome do evento", "Sigla" e "Site (opcional)" no desenho do board. Mantive a cor do emblema, que o board não mostra. Um prazo "Pontual" ou "Intervalo" ainda se escolhe ao adicionar.
- [x] **Ctrl+K (150)**: linha de busca com lupa e Esc, grupos e barra com as teclas, sem título nem X; "Nesta tela" vem antes dos destinos.
- [x] **Campos dos formulários e do acesso rápido**: rótulo de 12,5px em peso médio, como no board. O desenho do Acesso rápido (grupos com alça, "Link ou arquivo", "Novo grupo") continua como antes, só com os campos novos.

- [x] **Citar artigo (177)**: um seletor só com ABNT, APA, Vancouver, Harvard, IEEE e BibTeX; a citação numa caixa afundada; "Copiar" fica verde com "Copiado!"; o rodapé diz "Lembra o último formato" e o app passa a lembrar de verdade. Fora do board e mantidos: "Usar et al." (abaixo da caixa) e "Editar metadados" (segunda vista na mesma janela, com Restaurar, Voltar e Salvar; salvar volta à citação). Sem o RIS do board (o app não gera RIS) e sem o botão "Texto simples" (a cópia em HTML já leva o texto puro junto).
- [x] **Citação em massa (177)**: mesmo seletor, a lista numerada dentro de uma caixa, "Ordenar por" e "Usar et al."; com BibTeX aparece "Baixar .bib" (novo, salva todas as referências num arquivo). A edição de uma referência continua trocando a lista pelo formulário.
- [x] **Arquivar (176)**: pergunta de uma linha, motivo em campo de uma linha (era uma caixa de texto grande), rodapé padrão.
- [x] **PDF do artigo (176)**: área tracejada para soltar o PDF (novo: o arquivo solto é anexado), "ou escolha um arquivo", "Buscar em acesso aberto" (novo neste lugar: usa a busca de cópia aberta que já existia na tabela) e "Usar um PDF da biblioteca" (lista com filtro e "Vincular"). O título do artigo saiu do cabeçalho, como no board.
- [x] **Categorias (178)**: janela estreita (470 px) com uma linha por categoria: nome, selo do tipo ("Texto", "Sim ou não", "Lista", "Múltipla escolha") e "⋯" com Editar e Excluir (a confirmação continua dentro da linha). "Nova categoria" e "Conjuntos e JSON" (os modelos prontos e a importação, que o board não mostra) abrem embaixo da lista. Desde a Arca 202, cada linha tem alça e pode ser arrastada; a ordem é guardada.
- [x] **Acesso rápido (178)**: itens agrupados pelo grupo (a categoria que o app já tinha), cada um com alça, nome, "link externo" ou "arquivo local · nome", e "⋯" (Editar, Remover); lápis para renomear o grupo (renomeia em todos os itens); "+ Link ou arquivo" e "Novo grupo". O formulário de adicionar/editar virou uma segunda vista da janela, com os rótulos do restante do app. Um grupo só existe enquanto tem item: "Novo grupo" abre o formulário já pedindo o nome do grupo.

- [x] **Triagem (164)**: linhas sem cartão, com o título e a linha de autores cortados numa só linha; cada linha sem decisão mostra o selo "sem decisão" e, sob o ponteiro, Incluir, Dúvida e Excluir com as teclas A, E e R (novo: as teclas decidem a linha sob o ponteiro). **Diverge do board de propósito**: o board desenha 1, 2 e 3, e o autor pediu as mesmas teclas da auditoria (A aceita, E edita, R rejeita), aqui A inclui, E marca dúvida e R exclui; a triagem guiada usa as mesmas, e os rótulos além do primeiro de cada tipo ficam com 1, 2… entre eles. "Selecionar vários" foi para a barra dos status, com uma barra de progresso embaixo; o rodapé ganhou o ícone e o intervalo ("1–50 de 96"). O seletor "Título e resumo | Texto completo" agora existe na lista (cada etapa mostra só as decisões dela). Ficou de fora o botão de ver o resumo num painel ao lado (o "Ver" abre o leitor).
- [x] **Triagem guiada (165)**: a decisão virou uma coluna de 380 px à direita, colada à borda, com os botões coloridos por tipo (ícone redondo, nome e tecla), a nota com a tecla N, "É duplicado…" e a sugestão da IA como cartão roxo; "Anterior", "Desfazer" e "Pular" foram para o rodapé da coluna, com "Decidir já leva ao próximo pendente.". A chave "Ordenar por relevância prevista" com a etiqueta Experimental foi para a direita da barra; a faixa de baixo só aparece quando a ordem tem algo a dizer (erro, vetores a gerar, o que falta). O título da coluna é "Sua decisão" nas duas etapas (a etapa está na barra).
- [x] **Chamadas da investigação (161)**: "Copiar" no inspetor vira "Copiado!" por dois segundos (novo; só avisa se a área de transferência aceitou).

- [x] **Perguntar aos projetos (168)**: três linhas esmaecidas sob o texto da página vazia dizem qual modelo responde, qual busca nos PDFs (lidos das configurações, com o padrão quando nada foi escolhido) e levam às configurações de IA; o board não mostra isso. Os anéis da Emma (GyroscopeCanvas, do projeto rings) ficam grandes acima de "O que você quer saber?" e somem quando a primeira pergunta é enviada; ao lado das respostas ficam pequenos (28 px) só na mais recente, girando mais rápido enquanto a IA lê; as respostas anteriores ficam sem anel (só um espaço do mesmo tamanho, para o texto alinhar), então há um único canvas WebGL por vez. Experimento de velocidade: a aceleração periódica do anel interno roda 2x mais rápido e os movimentos do carregamento 5x mais rápido que a primeira versão (INNER_BURST_SPEEDUP e LOADING_SPEEDUP); o giro em repouso não mudou. O anel "responde" (o exterior acelera) por 5 segundos depois que a resposta chega, já que o texto aparece inteiro de uma vez. Adicionei as dependências three e @react-three/fiber. Os anéis são só um contorno: a face externa e as laterais finas da face interna têm o tom da barra de módulos (--bg-sunken) e o interior tem a cor do fundo (--bg-main), lidos do app, então acompanham modo e tom. O anel ao lado das respostas usa a cor de destaque escolhida, e é ele o indicador de carregamento: o texto "Lendo os PDFs…" ficou só para leitores de tela. As chamadas de IA (perguntas, investigação, sugestões, resumos) deixaram de ter limite de 30 segundos: esperam a resposta.

- [x] **Perguntar (168), ajustes da segunda validação**: balões do usuário neutros (fundo elevado, borda fina, texto de título); resposta em fonte serifada; números das fontes como pequenos quadrados (não pílulas); botão de enviar com o ícone de Enter; painel "Fontes" refeito como o board (cabeçalho com a contagem, um cartão por fonte com número, página e "Abrir", e o trecho em itálico serifado só na fonte escolhida; continuo com o X para fechar, que o board não mostra). Os anéis ficam só na resposta mais recente (pedido do autor em 2026-11-13).
- [x] **Fontes serifadas em todo o app**: o token usado em três lugares se chamava `--font-reading`, que não existe (o certo é `--font-read`), e a fonte de reserva sem serifa sempre vencia: respostas dos cartões de resposta e da investigação e as citações das evidências ficavam sem serifa. Corrigido, e um teste novo trava nomes de token inexistentes mesmo com fallback (ele achou mais dois: `--font-main` nos Termos e `--color-primary-dark` no banner de atualização). Também em serifa agora: o trecho citado nas anotações do leitor (com a barra amarela do board), o texto do painel do PRISMA, o texto de "Como ler a auditoria", a "Resposta do modelo" no inspetor de chamadas e o campo Resumo das janelas de artigo.

- [x] **Editores de markdown (Diário e Sobre o projeto)**: cada página do diário é agora um componente próprio que lê, edita e grava só a sua data, então uma página lenta ou um evento tardio não leva o texto de uma página para outra (a corrida que fazia uma sobrescrever a outra); o banco recusa a gravação se a página mudou desde que foi aberta e a barra avisa "a página mudou em outro lugar" com "Recarregar". O "Sobre o projeto" ganhou o mesmo cuidado (o texto de um projeto aparecia enquanto outro carregava). O editor não rescreve a página a cada tecla: digitar custa ~8 ms em produção (antes ~17) e ~12 ms em desenvolvimento (antes ~78), e abrir outra página ~75 ms em produção (antes ~120). A barra de formatação agora segue o modo escuro e os tons.

- [x] **Histórico do diário (180)**: duas colunas como o board (lista de versões com "−N linhas, +M linhas" ou "primeira versão" e o texto com o que entrou em verde e o que saiu em vermelho). Diferenças: a hora mostrada é a de quando a versão foi substituída; a "Atual" não tem hora porque a página do diário não guarda quando foi alterada; o diff mostra o markdown cru, palavra por palavra.
- [x] **Novo evento (180)**: tipos Periódico, Simpósio, Congresso, Workshop (o app tem, o board não desenha) e Outro; a cor do emblema ficou pequena na linha de "Tipo"; a data de cada prazo fica numa caixa só, com o relógio que liga o horário. Excluir projeto (181) agora diz que vai para a lixeira e pode ser restaurado, como o board.

- [x] **Chave de IA necessária (181)**: a janela do resumo e do leitor agora pede a chave ali mesmo (Gemini, OpenAI ou Anthropic, "Salvar e continuar", "Usar outro provedor" leva às Configurações). O board diz "Esta tarefa usa o Google Gemini"; o app não tem provedor por tarefa (ele só confere se existe alguma chave), então o título e o texto continuam genéricos e o provedor começa em Gemini. Depois de salvar, a janela fecha e a pessoa repete a ação. A janela das chaves das bases (Scopus etc.) continua só apontando para as Configurações.
- [x] **Avisos e Novidades (181)**: avisos têm ícone por tom (verde para sucesso, vermelho para erro, que sai do título "Erro…"). As Novidades mostram só a versão atual e o link "Ver todas as versões"; o "Aviso Importante" sobre chaves de API saiu. Cabeçalhos da lista de prazos em caixa alta, interruptores no lugar dos checkboxes nativos e campos nativos seguem o tema escuro.

- [x] **Triagem, etapa (164)**: a lista ganhou "Título e resumo | Texto completo", como o board. Cada etapa mostra só as decisões dela (texto completo só tem os artigos mantidos no título); antes a lista juntava as duas e mostrava a última decisão de cada artigo. A barra lateral e o PRISMA continuam lendo todas as decisões.
- [x] **Erros com detalhes técnicos (181)**: os avisos de falha (anexar, enviar, vincular e excluir PDF, importar artigos e PDFs) trazem uma frase simples e, dobrado, "Detalhes técnicos" com o texto do erro e "Copiar detalhes". Os outros avisos de erro (cerca de 35) ainda colam o erro na frase; migrar com `failureNotice()` conforme forem tocados.
- [x] **Não feito por pressupor funcionalidade que o app não tem**: campo "Pergunta da revisão" em Critérios; rótulos por etapa (o app tem rótulos de um modelo só, com tipo e ordem); painel de evidências com confiança e trechos nas respostas da investigação; ações rápidas por linha e botões Incluir/Dúvida/Excluir ao passar o mouse na lista de triagem.

- [x] **Diagrama PRISMA (166), refeito como o board**: cabeçalho próprio com "Tabela de dados" e "Exportar" (com o ícone de baixar), sem Critérios, Rótulos e Iniciar triagem guiada; a linha de selos diz "N aguardando decisão" (artigos), "N caixa(s) com números que não batem", "N caixa(s) sem dados para conferir" e o verde "Números batem"; o diagrama não fica mais dentro de um cartão; o painel "De onde vem o número" é uma coluna com borda à esquerda, X para fechar, número grande sem "n =" e as listas "Por base" e "Por busca"; as faixas das fases saem em caixa alta; os nomes das caixas na tela são os curtos do board (Removidos antes da triagem, Não recuperadas, Avaliadas para elegibilidade, Estudos incluídos).
- [x] **PRISMA, o que ficou diferente de propósito**: a exportação, o painel e as tabelas mantêm os nomes oficiais do modelo PRISMA 2020 (quem lê o artigo espera eles); a caixa de identificação lista uma base por linha ("Web of Science (n = 40)") em vez de uma linha só com os números em negrito; a coluna "outros métodos" aparece quando há artigos fora das buscas (o board só desenha o projeto sem eles); a mensagem "números não batem" continua sendo mostrada quando as caixas discordam, e o board só desenha o caso em que a contagem de duplicados é desconhecida.

Corrigidos depois do teste no app: a primeira seção das Configurações (Aparência) não aparecia destacada na barra lateral ao entrar pela primeira vez.

- [x] **Sidebar com muitos itens**: o acesso rápido mostra só os mais recentes, com "Ver todos na Visão geral"; as investigações mostram as 5 mais recentes (mais a que está aberta, se for antiga) e "Ver todas (N)" / "Mostrar menos" expandem ali mesmo.

Ainda aberto desta rodada: o PDF que sumiu do leitor depois de dois destaques (não reproduzi, ver o PR).

## Fim do redesign

Todas as telas do canvas (150 a 181) têm PR. Os itens `[x]` acima são o que escolhi diferente ou deixei de fora e dependem do seu julgamento.
