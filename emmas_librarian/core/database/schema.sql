PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS projects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    last_executed_at TIMESTAMP,
    deleted_at DATETIME DEFAULT NULL
);

CREATE TABLE IF NOT EXISTS articles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id INTEGER NOT NULL,
    doi TEXT,
    title TEXT NOT NULL,
    authors TEXT,
    year INTEGER,
    source_query TEXT,
    source_databases TEXT,
    csl_json TEXT,
    local_file_path TEXT,
    status TEXT DEFAULT 'new',
    archive_note TEXT,
    is_oa INTEGER,
    publisher TEXT,
    url TEXT,
    accessed TEXT,
    deleted_at DATETIME DEFAULT NULL,
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS annotations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    article_id INTEGER NOT NULL,
    highlight_id INTEGER,
    content_markdown TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    deleted_at DATETIME DEFAULT NULL,
    FOREIGN KEY(article_id) REFERENCES articles(id),
    FOREIGN KEY(highlight_id) REFERENCES highlights(id)
);

CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT
);

CREATE TABLE IF NOT EXISTS search_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id INTEGER NOT NULL,
    unified_query TEXT NOT NULL,
    translated_queries TEXT NOT NULL,
    total_results INTEGER DEFAULT 0,
    results_breakdown TEXT NOT NULL,
    sort_by TEXT,
    limit_val INTEGER,
    query_state TEXT,
    unique_results INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS highlights (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    article_id INTEGER NOT NULL,
    color TEXT NOT NULL,
    position_data TEXT NOT NULL,
    content_text TEXT,
    annotation_id INTEGER,
    FOREIGN KEY (article_id) REFERENCES articles(id) ON DELETE CASCADE,
    FOREIGN KEY (annotation_id) REFERENCES annotations(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS project_diary (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id INTEGER NOT NULL,
    entry_date TEXT NOT NULL,
    content TEXT NOT NULL,
    FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE,
    UNIQUE(project_id, entry_date)
);

CREATE TABLE IF NOT EXISTS pending_highlights (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    article_id INTEGER NOT NULL,
    quote TEXT NOT NULL,
    context_before TEXT,
    context_after TEXT,
    comment TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(article_id) REFERENCES articles(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS project_documents (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    url TEXT,
    local_file_path TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    position INTEGER DEFAULT 0,
    category TEXT,
    last_opened_at DATETIME DEFAULT NULL,
    FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS massive_investigations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id INTEGER NOT NULL,
    questions TEXT NOT NULL,
    articles_ids TEXT NOT NULL,
    model_used TEXT,
    status TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS project_categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'text',
    options TEXT,
    position INTEGER,
    FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS project_category_options (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    FOREIGN KEY(category_id) REFERENCES project_categories(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS article_categories (
    article_id INTEGER NOT NULL,
    category_id INTEGER NOT NULL,
    value TEXT,
    PRIMARY KEY(article_id, category_id),
    FOREIGN KEY(article_id) REFERENCES articles(id) ON DELETE CASCADE,
    FOREIGN KEY(category_id) REFERENCES project_categories(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS article_category_selections (
    article_id INTEGER NOT NULL,
    category_id INTEGER NOT NULL,
    option_id INTEGER NOT NULL,
    PRIMARY KEY(article_id, category_id, option_id),
    FOREIGN KEY(article_id) REFERENCES articles(id) ON DELETE CASCADE,
    FOREIGN KEY(category_id) REFERENCES project_categories(id) ON DELETE CASCADE,
    FOREIGN KEY(option_id) REFERENCES project_category_options(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS project_diary_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id INTEGER NOT NULL,
    entry_date TEXT NOT NULL,
    content TEXT NOT NULL,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS question_sets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id INTEGER,
    name TEXT NOT NULL,
    description TEXT,
    questions TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS investigation_results (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    investigation_id INTEGER NOT NULL,
    article_id INTEGER NOT NULL,
    question TEXT NOT NULL,
    answer TEXT,
    quote TEXT,
    status TEXT DEFAULT 'success',
    error_message TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    -- Human review of the AI answer (#47): pending until the person accepts, edits or rejects it.
    review_status TEXT NOT NULL DEFAULT 'pending',
    reviewed_answer TEXT,
    reviewed_at DATETIME,
    FOREIGN KEY(investigation_id) REFERENCES massive_investigations(id) ON DELETE CASCADE,
    FOREIGN KEY(article_id) REFERENCES articles(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_inv_results_investigation
    ON investigation_results(investigation_id);
CREATE INDEX IF NOT EXISTS idx_inv_results_article
    ON investigation_results(article_id);

-- Audit of an investigation by stratified sample (#48). Only the draw is stored; the sample is drawn again from it.
CREATE TABLE IF NOT EXISTS investigation_audits (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    investigation_id INTEGER NOT NULL UNIQUE,
    seed INTEGER NOT NULL,
    sample_percent REAL NOT NULL,
    min_per_question INTEGER NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(investigation_id) REFERENCES massive_investigations(id) ON DELETE CASCADE
);

-- Screening labels of a project (#49). The kind gives the label its meaning in counts and in the PRISMA diagram:
-- include, maybe, exclude (archives the article) or removed (before screening, e.g. duplicates; also archives).
CREATE TABLE IF NOT EXISTS screening_labels (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('include', 'maybe', 'exclude', 'removed')),
    position INTEGER NOT NULL DEFAULT 0,
    preset_key TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE
);

-- One current decision per article and screening stage (title = title and abstract, full = full text).
-- status_before keeps the article status a triage exclusion replaced, so undoing it gives back 'read'.
CREATE TABLE IF NOT EXISTS screening_decisions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    article_id INTEGER NOT NULL,
    label_id INTEGER NOT NULL,
    stage TEXT NOT NULL DEFAULT 'title' CHECK (stage IN ('title', 'full')),
    note TEXT,
    status_before TEXT,
    decided_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(article_id, stage),
    FOREIGN KEY(article_id) REFERENCES articles(id) ON DELETE CASCADE,
    FOREIGN KEY(label_id) REFERENCES screening_labels(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_screening_labels_project ON screening_labels(project_id);

-- Vectors of title and abstract for the predicted order (#55), one per article and model, so vectors of different
-- models never meet and going back to a model finds its own. text_hash tells when the text they read has changed.
CREATE TABLE IF NOT EXISTS article_vectors (
    article_id INTEGER NOT NULL,
    model TEXT NOT NULL,
    vector BLOB NOT NULL,
    text_hash TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY(article_id, model),
    FOREIGN KEY(article_id) REFERENCES articles(id) ON DELETE CASCADE
);

-- What an engine suggested for an article (#54), apart from the decision: it never becomes one by itself. Kept because
-- it cost tokens, one per article and engine, so engines can be compared. `criteria` is what the engine read.
CREATE TABLE IF NOT EXISTS screening_suggestions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    article_id INTEGER NOT NULL,
    label_id INTEGER NOT NULL,
    engine TEXT NOT NULL,
    criteria TEXT NOT NULL,
    confidence REAL,
    reason TEXT NOT NULL,
    quote TEXT,
    quote_found INTEGER NOT NULL DEFAULT 0,
    elapsed_ms INTEGER NOT NULL DEFAULT 0,
    tokens_estimated INTEGER NOT NULL DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(article_id, engine),
    FOREIGN KEY(article_id) REFERENCES articles(id) ON DELETE CASCADE,
    FOREIGN KEY(label_id) REFERENCES screening_labels(id) ON DELETE CASCADE
);

-- PRISMA diagram (#50). No number is typed by hand: the "other methods" column counts the articles that came
-- from outside the searches by the source each one was found in, and the studies are the included publications
-- minus those marked as of the same study.
CREATE TABLE IF NOT EXISTS search_monitors (
    search_id INTEGER PRIMARY KEY,
    interval_days INTEGER NOT NULL CHECK (interval_days IN (1, 7, 14)),
    last_checked_at TEXT,
    pending_count INTEGER NOT NULL DEFAULT 0,
    failed_bases TEXT NOT NULL DEFAULT '[]',
    FOREIGN KEY(search_id) REFERENCES search_history(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS search_monitor_seen (
    search_id INTEGER NOT NULL,
    article_key TEXT NOT NULL,
    PRIMARY KEY (search_id, article_key),
    FOREIGN KEY(search_id) REFERENCES search_monitors(search_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS prisma_sources (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    method TEXT NOT NULL CHECK (method IN ('citations', 'websites', 'organisations', 'app_projects', 'other')),
    url TEXT,
    consulted_on TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS prisma_article_origins (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    article_id INTEGER NOT NULL UNIQUE,
    source_id INTEGER NOT NULL,
    FOREIGN KEY(article_id) REFERENCES articles(id) ON DELETE CASCADE,
    FOREIGN KEY(source_id) REFERENCES prisma_sources(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS prisma_study_links (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    article_id INTEGER NOT NULL UNIQUE,
    study_article_id INTEGER NOT NULL,
    FOREIGN KEY(article_id) REFERENCES articles(id) ON DELETE CASCADE,
    FOREIGN KEY(study_article_id) REFERENCES articles(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_prisma_sources_project ON prisma_sources(project_id);
CREATE INDEX IF NOT EXISTS idx_screening_decisions_label ON screening_decisions(label_id);

CREATE TABLE IF NOT EXISTS ai_model_config (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    skill TEXT NOT NULL UNIQUE,
    provider TEXT NOT NULL,
    model_name TEXT NOT NULL,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

INSERT OR IGNORE INTO ai_model_config (skill, provider, model_name) VALUES
    ('metadata', 'gemini', 'gemini-2.5-flash'),
    ('summary', 'gemini', 'gemini-2.5-flash'),
    ('extraction', 'gemini', 'gemini-2.5-flash'),
    ('embeddings', 'ollama', 'nomic-embed-text'),
    ('screening', 'ollama', 'llama3.1');

-- Metadados dos chunks (relacional)
CREATE TABLE IF NOT EXISTS pdf_chunks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    article_id INTEGER NOT NULL,
    chunk_index INTEGER NOT NULL,
    text_content TEXT NOT NULL,
    page_number INTEGER NOT NULL,
    bbox_x REAL,
    bbox_y REAL,
    bbox_w REAL,
    bbox_h REAL,
    token_count INTEGER,
    embedding_model TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(article_id) REFERENCES articles(id) ON DELETE CASCADE
);

-- Vetores (sqlite-vec)
-- A tabela pdf_chunk_embeddings é criada dinamicamente no VectorStore.ts para suportar dimensões variadas.

CREATE TABLE IF NOT EXISTS scientific_venues (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    acronym TEXT,
    category TEXT DEFAULT 'other',
    url TEXT,
    color TEXT DEFAULT '#3b82f6',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS scientific_milestones (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    venue_id INTEGER NOT NULL,
    label TEXT NOT NULL,
    field_type TEXT DEFAULT 'single',
    target_date TEXT NOT NULL,
    end_date TEXT,
    has_time INTEGER DEFAULT 0,
    target_time TEXT,
    status TEXT DEFAULT 'pending',
    FOREIGN KEY (venue_id) REFERENCES scientific_venues(id) ON DELETE CASCADE
);

-- Índices para otimização de consultas da tabela de artigos
CREATE INDEX IF NOT EXISTS idx_articles_project_id ON articles(project_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_articles_doi ON articles(doi) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_articles_local_file_path ON articles(local_file_path);
CREATE INDEX IF NOT EXISTS idx_articles_status ON articles(project_id, status) WHERE deleted_at IS NULL;

-- Índices para tabelas relacionais e anexos
CREATE INDEX IF NOT EXISTS idx_annotations_article_id ON annotations(article_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_highlights_article_id ON highlights(article_id);
-- "Perguntar aos projetos" (#53). The answer keeps the cited text as JSON, so it outlives the articles it read.
CREATE TABLE IF NOT EXISTS ask_conversations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS ask_conversation_projects (
    conversation_id INTEGER NOT NULL,
    project_id INTEGER NOT NULL,
    PRIMARY KEY(conversation_id, project_id),
    FOREIGN KEY(conversation_id) REFERENCES ask_conversations(id) ON DELETE CASCADE,
    FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS ask_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    conversation_id INTEGER NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('user', 'assistant')),
    content TEXT NOT NULL,
    answer TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(conversation_id) REFERENCES ask_conversations(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_pdf_chunks_article_id ON pdf_chunks(article_id);
CREATE INDEX IF NOT EXISTS idx_ask_messages_conversation ON ask_messages(conversation_id);
CREATE INDEX IF NOT EXISTS idx_pdf_chunks_composite ON pdf_chunks(article_id, chunk_index);
CREATE INDEX IF NOT EXISTS idx_project_documents_project_id ON project_documents(project_id);
CREATE INDEX IF NOT EXISTS idx_search_history_project_id ON search_history(project_id);
CREATE INDEX IF NOT EXISTS idx_project_categories_project_id ON project_categories(project_id);
CREATE INDEX IF NOT EXISTS idx_massive_investigations_project_id ON massive_investigations(project_id);


