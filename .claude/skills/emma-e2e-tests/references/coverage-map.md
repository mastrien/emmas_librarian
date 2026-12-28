# E2E coverage map

Update this table when you add or extend a spec.

| Spec | Flow | Key assertions |
|---|---|---|
| `pdf_import.spec.js` (F-04) | Batch PDF import | alert text, row, stored copy in app storage |
| `semantic_search.spec.js` (F-05) | Bibliographic search (mocked E2eMockApiIntegrator): review, discard, search again, save, reopen from history | result listed in the review dialog; discard leaves the project empty; saved row author/year; a result title opens its metadata; "Nova busca a partir desta" brings the term back; AUTORES column hidden with the filters sidebar open and shown when closed (container query); a common limit above a base ceiling blocks "Fazer Busca" with the base named; common 1.500 + Crossref 300 shown per base, recorded in the history ("1.500 por base (Crossref 300)", "Únicos entre as bases") and restored by "Nova busca a partir desta"; selecting Europe PMC shows its translation "(aprendizado de maquina)", adds it to the per-base line and to the review breakdown |
| `export.spec.js` (F-06) | Manual article with accents, exported to CSV, XLSX and Biblioshiny | confirmation alert per export; CSV starts with a BOM, exact header, one row; XLSX sheet "Artigos" row; Biblioshiny 45 columns |
| `questionnaire.spec.js` (F-07) | Investigation page (#73): question set, run, the list of investigations | catalog, the run opens what it saved, the saved one reopens from the list |
| `ai_config.spec.js` (F-08) | OpenAI key settings, saved on their own (no save button) | "Alterações salvas." shown + persisted across navigation |
| `project_sharing.spec.js` (F-17) | "Pacote .emmapcarc" export, sender's data deleted, Dashboard "Importar" in another installation | export alert with the path; "(Importado)" project with the article; its PDF opens |
| `open_access.spec.js` (F-18) | "Vincular PDF" → "Buscar PDF aberto" on a manual article with DOI (mocked lookup), then a selection batch | row says "PDF baixado. Fonte: Repositório E2E." and shows "Ler"; report "0 de 2 baixados" grouped (no DOI, already had PDF); the reader opens the downloaded PDF |
| `backup.spec.js` (F-09) | Full backup creation | alert, real `.emmabak` with emma.db + metadata |
| `error_flows.spec.js` (F-10) | Duplicate project name | error, stays on form, no second project |
| `categories.spec.js` (F-11) | Create text/list/boolean categories, classify in the reader, Categories tab, CSV | the list row sums up its options; the modal is 720px and nothing spills past it on a 1000px window; values after reload, CSV columns |
| `backup_restore.spec.js` (F-12) | "Restaurar e Sobrescrever" | library equals backup, PDF deleted from disk comes back and opens |
| `backup_restore.spec.js` (F-14) | "Restaurar e Sobrescrever" into another data folder (old one deleted) | restored PDF still opens in the reader (paths rebased to this userData) |
| `backup_restore.spec.js` (F-13) | "Importar e Mesclar" into another library | project + PDF merged, second merge imports nothing |
| `ask_projects.spec.js` (#53) | "Perguntar aos projetos" from the dashboard, over the fixture PDF: choose the project, index, ask, open a citation, reload | notice "1 PDF" and blocked composer before indexing, notice gone after; the checked statement and the invented one marked with the notice to audit; citation opens the reader and "Voltar à conversa" returns; the conversation survives a reload |
| `screening_suggestion.spec.js` (#54) | Suggestion in the guided screening: write the criteria, ask, decide, then the evaluation tab | criteria asked for first; reason shown and the quote marked in the abstract; the label stays undecided until the person presses it; the evaluation reuses the kept suggestion and survives a reload |
| `screening_order.spec.js` (#55) | Predicted order in the guided screening and its simulation | off by default; asks before generating vectors; the order and the choice survive a reload; no decision is made; the simulation table appears in the evaluation tab |
| `experimental_tag.spec.js` (Arca 138) | Review page → "Avaliar sugestões" tab of an empty project | the Experimental tag stays the width of its word (< 160px, under a quarter of the section) in a column container |
| `appearance.spec.js` (Arca 134) | Settings → Aparência: dark tone picked in light mode, dark mode, reload, warm white | body background per tone (#f8fafc, #161413, #f7f5f1); the dark-tone swatch shows its tone while in light mode; the choice survives a reload |
| `back_link.spec.js` (Arca 134) | Project page → review → project → investigation | every "voltar" has the same font size, colour and 18px arrow, no border and no fill |
| `form_fields.spec.js` (Arca 134) | Project → "Artigo Manual" form (LabeledField over TextField/TextArea) | DOI and Ano share height, 1px border, radius and 16px font; label above the control; control fills its column; the abstract textarea does not resize |
| `agenda.spec.js` (Arca 103/134) | Agenda: create an event, delete it through the app dialog | "Cancelar" keeps the event; "Excluir evento" removes it; no native dialog fired |
| `search_monitor.spec.js` (#52) | Mark a search in the history, the dashboard checks it, review and save | interval "Toda semana" after marking; "1 artigo novo em <projeto>" on the dashboard (only what the project lacks); the preview lists the new article only; saved entry in the history as "Monitoramento da busca #1" with "Resultado do monitoramento"; the notice is gone after saving |
| `sharing_and_pdf_library.spec.js` (F-15/16) | Import from other project; PDF library reuse; "Vincular" dialog | history ID; "Utilizado em 1/2 artigos"; link overlay covers the whole window (fixed-overlay regression) |
| `reader.spec.js` | Reader: render/paginate/zoom, in-PDF search, highlight with note, standalone annotation, ABNT citation from metadata | page input, results on page 3, persisted after reopening, citation text, saved title |
| `diary.spec.js` | Diary: autosave + reload, version history restore, delete page | content after reload, restored version, empty state |
| `agenda.spec.js` | Agenda event with custom milestone, views, dashboard banner | card, milestone list, banner |
| `article_table_layout.spec.js` | Project article table with extreme content (unbreakable URL title, 18 authors) at 900/1000/1200/1366px, filters sidebar open and closed | table never wider than its container (no horizontal scroll) |
| `article_filters.spec.js` | Project filters sidebar + result line + multi-select at 1000px: "Com PDF" filter, remove chip, select 2, archive with one reason, reload | filter bar and result line on one line; "0 de 3 artigos" and the chip; batch bar count; both archived rows show the shared "Motivo" after reload |
| `screening.spec.js` (#49) | Systematic review page from the project toolbar: label menu (exclude, include), guided screening key "2", reload, project page archive + "Restaurar" | toast "arquivado no projeto"; "Incluso (1)" section; stage finished; counts after reload; "Motivo: Excluído" in the project's archived list; restored article back as undecided |
| `prisma.spec.js` (#50) | Review page → "Diagrama PRISMA" tab after screening two manual articles; tag their origin in bulk; box panel; export SVG (`E2E_MOCK_SAVE_FILE_PATH`); help modal | manual articles land in the "other methods" column (n = 2, origin untold → tagged "Sites e buscadores"); origin pickers stay inside the panel; assessed box says 1 full text awaits a decision; SVG on disk with both column heads; `prisma_dados.csv` and `prisma_excluidas.csv` beside it; the export note is plain right-aligned text with no box; the panel sits below the diagram at 1000px and beside it at 1700px; help lists the PRISMA terms, fits the window and scrolls to its end |
| `snowballing.spec.js` (#51) | Explore citations (mocked E2eMockApiIntegrator) from the article menu, preview, save | volume shown first; the result enters the project; on the PRISMA diagram it counts under "Buscas por citações" |
| `mass_investigation.spec.js` | Investigation page (#73): article checkbox state across re-renders; layout | checkbox stays unchecked; 12px from the window on each side, no sideways scroll |
| `playwright_e2e.test.js` | Manual article, details, mocked search | details show authors, result row |
| `update_recovery.spec.js` (U-01) | After an update, a library the new version cannot open: recovery box (`E2E_MOCK_RECOVERY_CHOICE=0`) restores the pre-update snapshot | both boxes reported on stdout; state `failed`/`rolledBack`; broken file kept as `pre_restore_*.db.gz`; relaunch shows the old project |
| `update_recovery.spec.js` (U-02) | Settings → "Restaurar Dados do Snapshot Pré-Atualização" | app exits; replaced library kept (holds the newer project); relaunch shows only the snapshot's project |
| `update_recovery.spec.js` (U-03) | After an update, the library opens but the window does not load (address mapped to a dead port): box saying the data is fine, then quit | stdout has the window text; state `failed`, no `pre_restore_*`; relaunch works and the state becomes `verified` |
| `update_recovery.spec.js` (U-04) | After an update, the page never finishes loading (address mapped to a server that never answers; takes 60 s); then the previous version opens | stdout has "did not finish loading"; state `failed` + `windowPending`; the start of the previous version leaves the record untouched |

## Not covered yet (candidates)
- Mass citation (ABNT/APA list, copy) and the citation modal from the project table.
- Editing/deleting highlights and annotations; AI summary ("Insights IA", needs a mock like `E2E_MOCK_AI_EXTRACTION`).
- Restore from an automatic backup (Settings → histórico de backups automáticos).
- Updates with a real `electron-updater`: banner, opt-in download, snapshot before install, first-boot health
  check. Needs two builds that contain the update code and a local update server (release test). The health
  check failing is unit-tested only (no openable-but-corrupt library fixture yet).
- Project export/import `.emmapcarc` through the UI (covered only by integration tests).
- Quick access links/documents, trash (restore/delete permanently), search history revert.
