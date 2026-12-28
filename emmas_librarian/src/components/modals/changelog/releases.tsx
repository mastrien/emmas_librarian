import React from 'react';

export interface ChangelogRelease {
  title: string;
  items: React.ReactNode[];
}

/** Release notes shown after an update, newest first. Add new releases at the top. */
export const CHANGELOG_RELEASES: ChangelogRelease[] = [
  {
    title: 'Versão 1.6.1 — Correções',
    items: [
      <>
        <strong>Autores nas referências:</strong> alguns nomes eram separados de forma errada. &quot;Garcia Lopez, Maria
        Clara&quot; virava duas pessoas, e em &quot;Howard Smith, MD, PhD&quot; os títulos viravam autores. A correção
        vale também para a ordem da lista de referências e para a exportação do Biblioshiny.
      </>,
      <>
        <strong>Categorias de lista:</strong> em algumas bibliotecas, trocar ou limpar a resposta de um artigo não
        aparecia na tela nem na exportação, que continuavam com a resposta antiga. As opções agora aparecem na ordem em
        que foram criadas.
      </>,
      <>
        <strong>Notas da versão:</strong> em Configurações, elas aparecem formatadas, sem códigos como{' '}
        <code>&lt;h2&gt;</code> no meio do texto.
      </>,
      <>
        <strong>Tela inicial:</strong> o aviso de que não há prazos nos próximos dias ficou com o texto menor e o ícone
        maior.
      </>,
    ],
  },
  {
    title: 'Versão 1.6.0 — Aplicativo para Android',
    items: [
      <>
        <strong>Aplicativo para celular:</strong> agora dá para abrir a biblioteca no celular Android, ler os PDFs,
        marcar trechos, preencher categorias e escrever no diário. Longe do computador, abrem os PDFs que você já tiver
        baixado no celular. O arquivo <code>.apk</code> está na página da versão, junto com os instaladores. Ainda não
        há versão para iPhone.
      </>,
      <>
        <strong>Sincronização:</strong> em Configurações, &quot;Acesso pelo celular&quot;, ligue a sincronização e leia
        o código QR com o aplicativo. Os dois aparelhos precisam estar na mesma rede, e os dados vão direto de um para o
        outro, cifrados, sem passar por um servidor.
      </>,
      <>
        <strong>Você confirma o que muda:</strong> o que for alterado no celular em um projeto do computador aparece
        nessa mesma tela, e só entra na biblioteca depois que você aplicar.
      </>,
    ],
  },
  {
    title: 'Versão 1.5.0 — Exportações e correções',
    items: [
      <>
        <strong>Exportar o diário:</strong> o botão ao lado do título do Diário salva todas as páginas, ou só as de um
        período, em Markdown, texto, PDF ou JSON.
      </>,
      <>
        <strong>Exportar o projeto:</strong> o pacote <code>.emmapcarc</code> agora pergunta o que vai no arquivo. Dá
        para deixar de fora os PDFs de acesso restrito, o diário ou as investigações, por exemplo. A opção também está
        na Visão geral.
      </>,
      <>
        <strong>Categorias:</strong> em &quot;Gerenciar categorias&quot;, arraste para mudar a ordem. Em
        &quot;Gráficos&quot;, veja um gráfico para cada categoria de sim ou não ou de lista. &quot;Exportar
        gráficos…&quot; deixa escolher quais vão no arquivo.
      </>,
      <>
        <strong>Cancelar a IA:</strong> resumo, leitura de metadados, investigação, perguntas, sugestão da triagem e
        indexação de PDFs podem ser interrompidos enquanto rodam.
      </>,
      <>
        <strong>Referências:</strong> o sobrenome sai certo para autores como &quot;Keever J.&quot; e &quot;João Silva
        Júnior&quot;, que antes saíam com a inicial ou o &quot;Júnior&quot; no lugar do sobrenome. Em ABNT, trabalhos de
        evento, DOI, endereços e páginas seguem a NBR 6023:2018. Vale gerar de novo as referências que você já copiou.
      </>,
      <>
        <strong>Diário, triagem e leitor:</strong> abrir uma página do diário não a modifica mais, e os atalhos A, E e R
        da lista &quot;Sem decisão&quot; só decidem o artigo que está sob o mouse. No leitor de PDF, Esc volta para a
        tela anterior.
      </>,
      <>
        <strong>Atualizações:</strong> se a janela de uma versão nova não carregar, o programa avisa e oferece a versão
        anterior, em vez de parecer que não abre.
      </>,
      <>
        <strong>Linha de comando:</strong> o programa também roda comandos da biblioteca pelo terminal, sem abrir a
        janela. É para quem programa; a documentação está no repositório.
      </>,
    ],
  },
  {
    title: 'Versão 1.4.0 — Visual novo',
    items: [
      <>
        <strong>Telas redesenhadas:</strong> o app inteiro ganhou um visual novo, com barra lateral de módulos, paleta
        de comandos (Ctrl+K), página inicial com atividade recente, visão geral do projeto, tabela de artigos com
        inspetor, leitor de PDF, revisão sistemática, investigação com IA, agenda e configurações.
      </>,
      <>
        <strong>Janelas:</strong> todas as janelas usam a mesma base, com fechar pelo X ou pelo Esc e rolagem quando o
        conteúdo é grande. A janela de chave de API agora recebe a chave ali mesmo, sem sair da busca.
      </>,
      <>
        <strong>Termos de uso:</strong> cobrem as sete bases de busca e dizem o que cada uma permite sobre IA. Scopus,
        Web of Science e IEEE Xplore têm restrições; o texto ainda não foi revisado por um advogado e traz esse aviso.
      </>,
      <>
        <strong>Correções:</strong> links do diário abrem no navegador, passar o mouse sobre um destaque no leitor não
        apaga mais a página, e &quot;Desmarcar todos&quot; aparece na lista de pendentes da revisão.
      </>,
    ],
  },
  {
    title: 'Versão 1.3.1 — Correções pequenas',
    items: [
      <>
        <strong>Nomes nas telas:</strong> o cartão de IA da investigação, nas Configurações, agora se chama
        &quot;Investigação com IA&quot;, como a página. A página da investigação mostra &quot;Ollama Cloud&quot; em vez
        do código interno do provedor, e o aviso de custo do monitoramento de buscas mostra o nome das bases
        (&quot;OpenAlex, Web of Science&quot;) em vez dos códigos.
      </>,
      <>
        <strong>Etiqueta Experimental:</strong> na aba &quot;Avaliar sugestões&quot; e na sugestão da triagem guiada,
        ela esticava na largura toda. Agora fica do tamanho da palavra.
      </>,
      <>
        <strong>Copiar citação:</strong> copiar de novo antes de o &quot;Copiado!&quot; sumir não corta mais o aviso
        pela metade.
      </>,
    ],
  },
  {
    title: 'Versão 1.3.0 — Revisão sistemática e IA',
    items: [
      <>
        <strong>Revisão sistemática:</strong> uma página própria, aberta pelo projeto, com rótulos de inclusão,
        exclusão, dúvida e duplicado, triagem guiada em duas etapas (título e resumo, depois texto completo) e o
        diagrama PRISMA 2020, com a coluna de outros métodos e a exportação dos números e das publicações excluídas.
        Excluir na triagem arquiva o artigo no projeto, com o rótulo como motivo.
      </>,
      <>
        <strong>Investigação com IA:</strong> a investigação em massa virou uma página, com as respostas em grade. Cada
        resposta pode ser aceita, editada ou rejeitada, e a auditoria por amostra estima o acerto da IA com intervalo de
        confiança. As evidências agora são copiadas do trecho que a IA leu.
      </>,
      <>
        <strong>Perguntar aos projetos:</strong> uma conversa sobre os PDFs de um ou mais projetos, aberta pelo
        dashboard. Cada afirmação traz artigo e página, e os pontos que não puderam ser conferidos ficam marcados.
      </>,
      <>
        <strong>Buscas:</strong> o relatório da estratégia de busca (XLSX e Markdown), refazer uma busca com
        &quot;Publicados desde&quot; e explorar citações a partir dos artigos do projeto. Monitorar uma busca e ser
        avisado de artigos novos é experimental.
      </>,
      <>
        <strong>Ajuda da IA na triagem (experimental):</strong> com os critérios do projeto escritos, a triagem guiada
        sugere um rótulo, com a justificativa e o trecho do resumo. A ordem prevista traz primeiro os artigos mais
        parecidos com os que você manteve, e a aba &quot;Avaliar sugestões&quot; mede as sugestões com as suas decisões.
        A decisão continua sendo sempre sua.
      </>,
      <>
        <strong>Modelo de embeddings:</strong> trocar o modelo não apaga mais o índice, e o aviso diz de qual modelo
        vieram os vetores, para você poder voltar a ele sem recalcular. Há também um modelo local multilíngue
        (experimental, cerca de 118 MB).
      </>,
      <>
        <strong>Página do projeto:</strong> o filtro &quot;Sem PDF&quot;, &quot;Selecionar todos&quot; valendo para
        todas as páginas e modelos prontos de categorias (PICO, características do estudo, qualidade), que podem ser
        exportados e importados em JSON.
      </>,
      <>
        <strong>Linux (experimental):</strong> a primeira versão também sai em AppImage para Linux.
      </>,
    ],
  },
  {
    title: 'Versão 1.2.2 — Correção da abertura do programa',
    items: [
      <>
        <strong>Programa não abria na 1.2.1:</strong> o instalador da 1.2.1 levava o módulo do banco de dados compilado
        para a versão errada do Node e o programa mostrava &quot;Startup Error&quot; ao abrir. A 1.2.2 corrige isso, e
        agora cada versão só é publicada depois que o programa empacotado abre e atualiza a partir da versão anterior.
      </>,
    ],
  },
  {
    title: 'Versão 1.2.1 — Atualizações mais seguras',
    items: [
      <>
        <strong>Cópia da biblioteca antes de atualizar:</strong> o programa guarda uma cópia dos seus dados antes de
        instalar uma nova versão. Se a versão nova não abrir, uma tela de recuperação oferece restaurar essa cópia (só
        os dados voltam, o programa continua na versão nova). Em Configurações a cópia fica disponível por 14 dias.
      </>,
      <>
        <strong>Atualização em segundo plano:</strong> a instalação roda sem abrir o assistente e o programa reabre
        sozinho no fim.
      </>,
      <>
        <strong>Erros na abertura da biblioteca ficam registrados:</strong> quando a biblioteca não abre, o motivo vai
        para o log em vez de a falha passar sem explicação. Bibliotecas criadas até a versão 1.1.11 também voltaram a
        abrir.
      </>,
      <>
        <strong>Modelo local de busca semântica:</strong> o modelo (cerca de 23 MB) agora fica guardado na pasta de
        dados do programa. Antes ele era baixado de novo a cada abertura.
      </>,
      <>
        <strong>Instalador:</strong> corrigida uma falha rara na primeira instalação (erro 0xC0000005, em cerca de 20%
        das instalações limpas que testamos).
      </>,
    ],
  },
  {
    title: 'Versão 1.2.0 — Open Access, Novas Bases & Filtros',
    items: [
      <>
        <strong>Download de PDFs Open Access:</strong> Localização e download de PDFs em acesso aberto, individualmente
        por artigo ou em lote para a seleção ativa.
      </>,
      <>
        <strong>Novas Bases de Busca:</strong> Suporte a Europe PMC, arXiv e IEEE Xplore (experimental), com busca
        paginada e limites independentes por base.
      </>,
      <>
        <strong>Barra Lateral de Filtros & Multi-seleção:</strong> Filtros com contadores dinâmicos, chips visuais na
        listagem e ações em massa para múltiplos artigos selecionados.
      </>,
      <>
        <strong>Revisão de Resultados de Busca:</strong> Novo modal para inspecionar metadados e escolher quais artigos
        salvar no projeto antes de confirmar a adição.
      </>,
      <>
        <strong>Edição Universal de Metadados:</strong> Edição de metadados agora disponível para qualquer artigo do
        acervo, não apenas os manuais.
      </>,
      <>
        <strong>Tutoriais Integrados:</strong> Guia de tutoriais completo com capítulos interativos cobrindo do zero a
        todas as ferramentas avançadas do aplicativo.
      </>,
    ],
  },
  {
    title: 'Versão 1.1.23 — Leitura de PDF & Categorias',
    items: [
      <>
        <strong>Correções no Leitor PDF:</strong> Tratamento aprimorado no leitor de PDF e carregamento seguro de
        buffers de artigos.
      </>,
      <>
        <strong>Categorias & Artigos Lidos:</strong> Correção no salvamento de textos de categorias e exibição
        consistente de artigos não arquivados.
      </>,
      <>
        <strong>Modal de Investigação de IA:</strong> Atualização dos botões de ação e fluxo de conclusão do modal de
        extração.
      </>,
    ],
  },
  {
    title: 'Versão 1.1.22 — Otimização Extrema de Performance',
    items: [
      <>
        <strong>Leitor PDF Instantâneo:</strong> Criado o protocolo customizado <code>emma-pdf://</code> nativo que
        bypassa a lentidão massiva do Electron IPC Buffer na abertura de PDFs grandes, garantindo instaneidade ao
        carregar artigos!
      </>,
      <>
        <strong>Categorias Otimizadas:</strong> Painel de visualização de Categorias do projeto refeito sem inputs
        editáveis invisíveis para prevenir que a renderização pesada afete a página.
      </>,
      <>
        <strong>Painel de Acesso Rápido Consertado:</strong> Resolvido um loop silencioso na dependência do Modal de
        Acesso Rápido, restaurando a digitação fluída sem atualizações espúrias.
      </>,
      <>
        <strong>Lógica de Preenchimento de IA Consertada:</strong> Previne perdas caso mais de 1 campo seja salvo
        através de um uso de cache de erro estrito com limitação correta na UI.
      </>,
    ],
  },
  {
    title: 'Versão 1.1.21 — Estabilidade de Testes & Navegação',
    items: [
      <>
        <strong>Correção de Navegação UI:</strong> Corrigida instabilidade de testes E2E causada por interações rápidas
        no botão de menu "Mais opções" durante carregamentos assíncronos.
      </>,
      <>
        <strong>Correção na Extração de IA:</strong> Seletores dos modais agora estão corretamente restritos, resolvendo
        problemas de seleção indevida de artigos durante a etapa de investigação massiva.
      </>,
    ],
  },
  {
    title: 'Versão 1.1.20 — UI & UX',
    items: [
      <>
        <strong>UI/UX Skeletons:</strong> Substituição dos avisos textuais de carregamento por animações Skeleton,
        mitigando saltos no layout e melhorando a sensação de performance.
      </>,
      <>
        <strong>Padronização Visual:</strong> Adoção global de cores flat sólidas na interface, removendo botões em
        gradiente para garantir maior contraste e legibilidade.
      </>,
      <>
        <strong>Correção em Backups:</strong> Correção no processo de restauração automática do banco de dados para
        incluir o restart da aplicação e reconectar corretamente a IPC bridge.
      </>,
    ],
  },
  {
    title: 'Versão 1.1.19 — Agenda & Prazos',
    items: [
      <>
        <strong>Agenda & Prazos Globais:</strong> Novo módulo de gerenciamento de eventos, conferências e periódicos com
        suporte a múltiplos prazos customizáveis.
      </>,
      <>
        <strong>Intervalos & Prazos Pontuais:</strong> Suporte a prazos com datas únicas ou intervalos com validação de
        vencimento baseada na data final.
      </>,
      <>
        <strong>Visualizações Flexíveis:</strong> Modos de pílula unificada para alternar entre "Por Evento/Revista" e
        "Lista de Prazos", além de calendário integrado.
      </>,
      <>
        <strong>Dashboard Minimalista:</strong> Seção superior com relógio grande em cores neutras e banner de próximos
        prazos com atualização local otimizada.
      </>,
    ],
  },
  {
    title: 'Versão 1.1.18',
    items: [
      <>
        <strong>Edição de Acesso Rápido:</strong> Edite atalhos já cadastrados (título, URL, arquivo PDF ou grupo)
        diretamente pelo modal de gerenciamento.
      </>,
      <>
        <strong>Reordenação por Arraste com Indicador Guia:</strong> Reorganize a ordem dos seus atalhos segurando a
        alça de 6 pontos com indicador visual dinâmico no vão de inserção.
      </>,
      <>
        <strong>Grupos Nomeados e Organização no Topo:</strong> Organize atalhos por grupos nomeados com exibição
        prioritária dos itens gerais no topo da seção.
      </>,
    ],
  },
  {
    title: 'Versão 1.1.17',
    items: [
      <>
        <strong>Interface Limpa & Agrupamento de Ações:</strong> Menu de navegação principal e botões de ação do projeto
        organizados em dropdowns expansíveis por movimento do mouse (hover) com transições suaves.
      </>,
      <>
        <strong>Correção de Importação de PDFs entre Projetos:</strong> Solucionado o erro no banco de dados SQLite ao
        clonar artigos com PDFs anexados e embeddings vetoriais entre projetos.
      </>,
      <>
        <strong>Organização da Biblioteca Global de PDFs:</strong> Arquivos salvos com marca d'água de data e nome
        original (`YYYYMMDD_HHMMSS_nome.pdf`), com layout da tabela aprimorado para telas menores.
      </>,
      <>
        <strong>Estabilidade na Suíte E2E:</strong> Testes End-to-End no Playwright 100% parametrizados e homologados.
      </>,
    ],
  },
  {
    title: 'Versão 1.1.16',
    items: [
      <>
        <strong>Histórico de Parâmetros de Busca:</strong> O critério de ordenação e o limite máximo de resultados
        selecionados para cada busca agora são persistidos no banco de dados e exibidos no histórico de buscas,
        garantindo total transparência e reprodutibilidade nos termos pesquisados.
      </>,
      <>
        <strong>Sincronização Avançada:</strong> Os novos campos de ordenação e limite do histórico de buscas são
        totalmente preservados e reconstruídos nos processos de exportação e importação de projetos.
      </>,
    ],
  },
  {
    title: 'Versão 1.1.15',
    items: [
      <>
        <strong>Histórico Completo na Extração Massiva:</strong> Artigos cancelados, não executados ou com falhas no
        loop da extração massiva agora são devidamente registrados com o status correspondente (como{' '}
        <code>skipped</code> ou <code>error</code>) no banco de dados. Isso garante que todos os artigos selecionados
        apareçam na visualização de detalhes no histórico.
      </>,
      <>
        <strong>Identificação Dinâmica do Modelo de IA:</strong> O modelo e provedor salvos no histórico de
        investigações massivas agora são resolvidos dinamicamente de acordo com o modelo ativo selecionado para a
        habilidade de extração (ex: <code>Gemini (gemini-1.5-pro)</code>), em vez de uma checagem estática de chaves de
        API.
      </>,
    ],
  },
  {
    title: 'Versão 1.1.14',
    items: [
      <>
        <strong>Correção de Recurso Local em Produção:</strong> Correção do erro{' '}
        <code>Not allowed to load local resource</code> ao abrir o aplicativo empacotado. O carregamento do{' '}
        <code>index.html</code> e do ícone agora utilizam a API <code>app.getAppPath()</code> para localizar
        corretamente os arquivos na raiz.
      </>,
    ],
  },
  {
    title: 'Versão 1.1.13',
    items: [
      <>
        <strong>Categorias de Seleção Múltipla:</strong> As categorias do tipo enum e multiselect agora usam um modelo
        relacional, permitindo renomear e reordenar opções sem perder dados históricos dos artigos.
      </>,
      <>
        <strong>Sets de Perguntas:</strong> Crie, reutilize e duplique conjuntos de perguntas para investigações em IA,
        com suporte a escopo global e por projeto.
      </>,
      <>
        <strong>Resultados de Investigação Granulares:</strong> Cada resposta gerada pela IA em investigações massivas
        agora é armazenada individualmente, permitindo visualização e exportação por artigo e pergunta.
      </>,
      <>
        <strong>Configuração de Modelos de IA:</strong> Novo painel para selecionar provider e modelo por habilidade
        (metadados, resumo, extração, embeddings) com suporte a OpenAI, Gemini, Anthropic e Ollama.
      </>,
      <>
        <strong>Export/Import Completo (.emmapcarc):</strong> A transferência de projetos entre computadores agora
        inclui seleções de categorias, sets de perguntas e resultados de investigação, sem perda de dados.
      </>,
      <>
        <strong>RAG e Busca Semântica:</strong> Infraestrutura de chunks de PDF e embeddings vetoriais para respostas
        contextualizadas com citação de trecho e página.
      </>,
    ],
  },
  {
    title: 'Versão 1.1.12',
    items: [
      <>
        <strong>Sistema de Backup e Lixeira:</strong> Implementação completa de backups automáticos (rotação GFS) e
        lixeira para recuperação segura de projetos, artigos e anotações.
      </>,
      <>
        <strong>Histórico do Diário:</strong> O diário do projeto agora armazena versões passadas, permitindo a
        restauração de textos anteriores diretamente pela interface.
      </>,
      <>
        <strong>Integridade de Importação/Exportação:</strong> Resolução de falhas que causavam perda de dados de
        categorias e histórico ao mover projetos entre computadores via arquivos `.emmapcarc`.
      </>,
      <>
        <strong>Correções de Banco de Dados:</strong> Otimização da persistência (checkpointing WAL) e tratamento de
        erros de colunas inexistentes em migrações automáticas.
      </>,
      <>
        <strong>Melhorias de UI:</strong> Novos modais de restauração, botões de lixeira estilizados e feedbacks visuais
        aprimorados.
      </>,
    ],
  },
  {
    title: 'Versão 1.1.11',
    items: [
      <>
        <strong>Controle de "et al." em Citações:</strong> Adicionado checkbox nos modais de citação individual e em
        massa para ativar/desativar o uso de "et al." na lista de autores.
      </>,
      <>
        <strong>Leitura de Autores por Vírgulas:</strong> Correção do parser de autores para suportar adequadamente
        nomes separados por vírgula em metadados importados.
      </>,
      <>
        <strong>Instruções de Preenchimento:</strong> Inclusão de textos de ajuda explicativos sobre o padrão de
        identificação de múltiplos autores nos formulários de cadastro e edição.
      </>,
      <>
        <strong>Padronização de Accordions:</strong> Ajuste visual e estrutural completo dos ícones dinâmicos
        (`ChevronRight`/`ChevronDown`) e remoção das setas nativas do navegador nos accordions de artigos lidos e
        arquivados.
      </>,
      <>
        <strong>Ajustes de Rolagem:</strong> Correção do transbordo da barra de rolagem nas bordas arredondadas do modal
        de citação em massa.
      </>,
    ],
  },
  {
    title: 'Versão 1.1.10',
    items: [
      <>
        <strong>Melhoria de Layout nos Modais:</strong> Correção do transbordo da barra de rolagem (clipping do
        scrollbar) nas bordas arredondadas nos modais do sistema.
      </>,
      <>
        <strong>Rolagem de Resumo e Referências:</strong> Remoção da rolagem interna nas caixas de resumo e referências,
        integrando-as à rolagem global do modal.
      </>,
      <>
        <strong>Padronização de Status de Artigos:</strong> Renomeação do filtro "Novos" para "Ativos", unificando a
        nomenclatura do sistema.
      </>,
      <>
        <strong>Ações Contextuais de Artigos:</strong> Exibição inteligente de botões como "Desmarcar" e "Restaurar" de
        acordo com o status atual do artigo.
      </>,
      <>
        <strong>Mais Opções para Artigos Lidos:</strong> Adição de botões para abrir detalhes e gerar citações
        diretamente nos artigos da lista de lidos.
      </>,
      <>
        <strong>Ajustes Visuais e de Console:</strong> Inversão de posição dos autores/citações e correção de
        erros/avisos do console relacionados ao React 19.
      </>,
    ],
  },
  {
    title: 'Versão 1.1.9',
    items: [
      <>
        <strong>Correção no Reconhecimento de Chaves de API:</strong> Resolvida a inconsistência de nomes nas chaves do
        Scopus e Web of Science entre as configurações e o motor de busca.
      </>,
      <>
        <strong>Retrocompatibilidade de Credenciais:</strong> Adicionado suporte a fallbacks inteligentes para carregar
        e descriptografar de forma nativa chaves já armazenadas em qualquer convenção de nomenclatura.
      </>,
      <>
        <strong>Garantia de Integridade:</strong> Inclusão de novos testes de regressão no banco de dados e orquestrador
        de chamadas de busca das APIs.
      </>,
    ],
  },
  {
    title: 'Versão 1.1.8',
    items: [
      <>
        <strong>Artigos Lidos nas Categorias:</strong> Correção na tabela de categorias para exibir também os artigos
        marcados como lidos, e não apenas os ativos.
      </>,
    ],
  },
  {
    title: 'Versão 1.1.7',
    items: [
      <>
        <strong>Melhoria na Ancoragem de Destaques:</strong> Nova normalização de caracteres do PDF (como ligaduras,
        aspas e travessões) que melhora a vinculação automática com o texto.
      </>,
      <>
        <strong>Quebras de Linha nas Anotações:</strong> Suporte completo para renderização de quebras de linha (\n) nos
        comentários, anotações e no popup de hover no leitor.
      </>,
      <>
        <strong>Sincronização do Diário:</strong> Resolução de inconsistências de persistência de dados e condições de
        corrida no diário do projeto.
      </>,
      <>
        <strong>Gerenciamento de Opções:</strong> Substituição do prompt nativo por campos de input dinâmicos na criação
        de opções para categorias de enum.
      </>,
    ],
  },
  {
    title: 'Versão 1.1.6',
    items: [
      <>
        <strong>Categorias de Seleção Múltipla:</strong> Adicionado suporte a categorias do tipo "seleção múltipla"
        (multi-select), permitindo selecionar várias opções simultaneamente para classificar cada artigo.
      </>,
    ],
  },
];
