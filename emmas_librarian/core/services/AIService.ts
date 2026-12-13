import { aiSignal } from './llm/aiRequests';
import fs from 'fs';
import { DatabaseAdapter } from '../database/DatabaseAdapter';
import { AIModelConfigRepository } from '../database/AIModelConfigRepository';
import { EmbeddingService } from './EmbeddingService';
import { VectorStore } from './VectorStore';
import { extractTextWithCoordinates } from './PdfExtractor';
import { AppError } from '../errors/AppError';
import { parseAndRepairJson } from './llm/jsonRepair';
import { OllamaCloudGateway } from './llm/OllamaCloudGateway';
import { quotePrompt } from './extraction/extractionPrompts';
import { anchorEvidence, type AiEvidence, type ExtractionChunk } from './extraction/evidenceAnchoring';
import { AnthropicGateway } from './llm/AnthropicGateway';
import type { AskModels } from './projectQuestion/askServices';
import { assertIndexedWith, assertSameVectorSize } from './projectQuestion/ProjectQuestionService';

export class AIService {
  private db: DatabaseAdapter;

  /** `localModelsDir`: where the local embedding model is cached (userData/models in the app). */
  constructor(
    db: DatabaseAdapter,
    private readonly localModelsDir?: string,
  ) {
    this.db = db;
  }

  // --- Utility: Extract Text from PDF ---
  public async extractTextFromPdf(pdfPath: string): Promise<string> {
    if (!fs.existsSync(pdfPath)) {
      throw new Error(`PDF file not found: ${pdfPath}`);
    }

    try {
      const { chunks } = await extractTextWithCoordinates(pdfPath, 1000, 200);
      return chunks.map((c) => c.text).join('\n\n');
    } catch (err) {
      console.error('Error parsing PDF:', err);
      throw new AppError('ERR_INVALID_PDF', 'VALIDATION_ERROR', 'Falha ao ler o arquivo PDF');
    }
  }

  // --- API Clients ---

  public getKeys(): {
    openai: string | null;
    gemini: string | null;
    ollama: string | null;
    ollamaModel?: string | null;
    ollamaCloud: string | null;
    ollamaCloudUrl: string | null;
    ollamaCloudModel?: string | null;
    anthropic: string | null;
  } {
    let cloudUrl = this.db.getSetting('ollama_cloud_base_url') || 'https://ollama.com/v1';
    if (cloudUrl.includes('api.ollama.cloud')) {
      cloudUrl = 'https://ollama.com/v1';
    }

    return {
      openai: this.db.getSetting('api_key_openai') || this.db.getSetting('openai_api_key') || null,
      gemini: this.db.getSetting('api_key_gemini') || this.db.getSetting('gemini_api_key') || null,
      ollama: this.db.getSetting('api_key_ollama') || this.db.getSetting('ollama_base_url') || null,
      ollamaModel: this.db.getSetting('ollama_model') || null,
      ollamaCloud: this.db.getSetting('api_key_ollama_cloud') || this.db.getSetting('ollama_cloud_api_key') || null,
      ollamaCloudUrl: cloudUrl,
      ollamaCloudModel: this.db.getSetting('ollama_cloud_model') || null,
      anthropic: this.db.getSetting('api_key_anthropic') || null,
    };
  }

  private async callOpenAI(prompt: string, apiKey: string, model: string = 'gpt-4o-mini'): Promise<string> {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      signal: aiSignal(),
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: model || 'gpt-4o-mini',
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.2,
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        throw new Error('QUOTA_EXCEEDED');
      }
      const err = await response.text();
      throw new Error(`OpenAI API Error: ${err}`);
    }

    const data = await response.json();
    return (
      data.choices?.[0]?.message?.content ?? data.content ?? (typeof data === 'string' ? data : JSON.stringify(data))
    );
  }

  private async callGemini(prompt: string, apiKey: string, model: string = 'gemini-2.5-flash'): Promise<string> {
    const modelName = model || 'gemini-2.5-flash';
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        signal: aiSignal(),
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
        }),
      },
    );

    if (!response.ok) {
      if (response.status === 429) {
        throw new Error('QUOTA_EXCEEDED');
      }
      const err = await response.text();
      throw new Error(`Gemini API Error: ${err}`);
    }

    const data = await response.json();
    return (
      data.candidates?.[0]?.content?.parts?.[0]?.text ??
      data.choices?.[0]?.message?.content ??
      (typeof data === 'string' ? data : JSON.stringify(data))
    );
  }

  private async callOllama(prompt: string, baseUrl: string, model: string): Promise<string> {
    // Clean URL
    let url = baseUrl.trim();
    if (url.endsWith('/')) url = url.slice(0, -1);

    // Expecting OpenAI compatible endpoint like http://localhost:11434/v1
    const response = await fetch(`${url}/chat/completions`, {
      method: 'POST',
      signal: aiSignal(),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: model, // uses the configured model or fallback
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.2,
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      throw new Error(`Ollama/Local API Error: ${err}`);
    }

    const data = await response.json();
    return (
      data.choices?.[0]?.message?.content ??
      data.response ??
      data.content ??
      (typeof data === 'string' ? data : JSON.stringify(data))
    );
  }

  private async generateCompletion(
    prompt: string,
    skill: 'metadata' | 'summary' | 'extraction' | 'screening' = 'metadata',
  ): Promise<string> {
    const keys = this.getKeys();
    const configRepo = new AIModelConfigRepository(this.db.getDB());
    const config = configRepo.getConfig(skill as any);

    // A cancel between two steps (embedding, then asking) must not start the next request.
    aiSignal()?.throwIfAborted();

    try {
      if (config) {
        // Use the configured provider
        if (config.provider === 'openai') {
          if (!keys.openai)
            throw new AppError('ERR_MODEL_NOT_DEFINED', 'USER_ERROR', 'Chave da OpenAI não configurada.');
          return await this.callOpenAI(prompt, keys.openai, config.model_name);
        } else if (config.provider === 'gemini') {
          if (!keys.gemini)
            throw new AppError('ERR_MODEL_NOT_DEFINED', 'USER_ERROR', 'Chave do Gemini não configurada.');
          return await this.callGemini(prompt, keys.gemini, config.model_name);
        } else if (config.provider === 'ollama') {
          if (!keys.ollama) throw new AppError('ERR_MODEL_NOT_DEFINED', 'USER_ERROR', 'URL do Ollama não configurada.');
          return await this.callOllama(prompt, keys.ollama, config.model_name || keys.ollamaModel || 'llama3.1');
        } else if (config.provider === 'ollama_cloud') {
          if (!keys.ollamaCloudUrl) {
            throw new AppError('ERR_MODEL_NOT_DEFINED', 'USER_ERROR', 'URL do Ollama Cloud não configurada.');
          }
          if (!keys.ollamaCloud) {
            throw new AppError('ERR_MODEL_NOT_DEFINED', 'USER_ERROR', 'Chave do Ollama Cloud não configurada.');
          }
          const gateway = new OllamaCloudGateway(keys.ollamaCloudUrl, keys.ollamaCloud);
          return await gateway.complete(prompt, config.model_name || keys.ollamaCloudModel || 'llama3.1:70b');
        } else if (config.provider === 'anthropic') {
          // Settings saved the key and offered Claude, but this branch was missing, so choosing
          // Anthropic always failed with "Provedor configurado é inválido".
          if (!keys.anthropic)
            throw new AppError('ERR_MODEL_NOT_DEFINED', 'USER_ERROR', 'Chave da Anthropic não configurada.');
          return await new AnthropicGateway(keys.anthropic).complete(prompt, config.model_name);
        } else {
          throw new AppError('ERR_MODEL_NOT_DEFINED', 'USER_ERROR', 'Provedor configurado é inválido.');
        }
      }

      // Fallback: Prioritize OpenAI -> Gemini -> Ollama -> Ollama Cloud
      if (keys.openai) {
        return await this.callOpenAI(prompt, keys.openai);
      } else if (keys.gemini) {
        return await this.callGemini(prompt, keys.gemini);
      } else if (keys.ollama) {
        return await this.callOllama(prompt, keys.ollama, keys.ollamaModel || 'llama3.1');
      } else if (keys.ollamaCloudUrl && keys.ollamaCloud) {
        const gateway = new OllamaCloudGateway(keys.ollamaCloudUrl, keys.ollamaCloud);
        return await gateway.complete(prompt, keys.ollamaCloudModel || 'llama3.1:70b');
      } else {
        throw new AppError(
          'ERR_MODEL_NOT_DEFINED',
          'USER_ERROR',
          'Nenhuma chave de IA configurada. Por favor, adicione uma chave nas configurações.',
        );
      }
    } catch (err: any) {
      if (err instanceof AppError) throw err;
      if (err.message === 'QUOTA_EXCEEDED') throw err;
      if (err.message && err.message.includes('fetch failed')) {
        throw new AppError(
          'ERR_API_CONNECTION',
          'SYSTEM_ERROR',
          'Falha de conexão com o provedor de Inteligência Artificial. Verifique sua conexão com a internet ou se o serviço local (ex: Ollama) está rodando na porta correta.',
        );
      }
      throw err;
    }
  }

  // --- Features ---

  public async generateSummary(
    articleId: number,
    pdfPath: string,
  ): Promise<{ generalSummary: string; sectionSummary: string }> {
    const article = this.db.getArticle(articleId);
    if (article?.ai_summary) {
      try {
        return JSON.parse(article.ai_summary);
      } catch {
        // Fallback to regenerate if parsing fails
      }
    }

    const text = await this.extractTextFromPdf(pdfPath);
    // Limit text to avoid token limits on smaller models, though 4o-mini and Gemini can handle huge texts.
    // For safety, let's truncate to first ~80000 chars (approx 20k tokens)
    const truncatedText = text.substring(0, 80000);

    const prompt = `Você é um assistente acadêmico. Por favor, leia o texto do artigo científico fornecido abaixo e produza duas coisas:
1. Um resumo geral do artigo (aprox. 1 parágrafo).
2. Um resumo dividido por seções principais do artigo.

A sua resposta deve ser EXATAMENTE um objeto JSON válido, sem markdown, contendo:
{
  "generalSummary": "seu resumo geral aqui",
  "sectionSummary": "seu resumo detalhado por seções aqui, pode conter quebras de linha \\n"
}

ARTIGO:
${truncatedText}
`;

    let result = await this.generateCompletion(prompt, 'summary');
    // clean up potential markdown code blocks
    result = result
      .replace(/```json/g, '')
      .replace(/```/g, '')
      .trim();

    let parsed: any;
    if (typeof result === 'object' && result !== null) {
      parsed = result;
    } else {
      try {
        parsed = parseAndRepairJson(result);
      } catch (err) {
        console.error('Failed to parse LLM JSON:', err, 'Raw result:', result);
        throw new Error(
          `[ERR_INVALID_AI_RESPONSE] A IA não retornou um formato JSON válido. Offending value: "${String(result).slice(0, 100)}...". Expected shape: Objeto JSON válido com resumo do artigo.`,
        );
      }
    }

    if (this.db && typeof this.db.updateArticleAiSummary === 'function') {
      try {
        this.db.updateArticleAiSummary(articleId, JSON.stringify(parsed));
      } catch (err) {
        console.error('Failed to update article AI summary in db:', err);
      }
    }
    return parsed;
  }

  private embeddingSetup(): { embeddingService: EmbeddingService; modelId: string } {
    const config = new AIModelConfigRepository(this.db.getDB()).getConfig('embeddings');
    const provider = config?.provider || 'openai';
    const model_name = config?.model_name || 'text-embedding-3-small';
    const embeddingService = new EmbeddingService({ provider, model_name } as any, this.getKeys(), this.localModelsDir);
    return { embeddingService, modelId: `${provider}/${model_name}` };
  }

  /**
   * The AI parts of "Perguntar aos projetos" (#53): the configured embedding model, and the extraction model to answer.
   *
   * @example buildAskServices(db, ai.askModels());
   */
  public askModels(): AskModels {
    const { embeddingService, modelId } = this.embeddingSetup();
    return {
      embedder: embeddingService,
      complete: (prompt) => this.generateCompletion(prompt, 'extraction'),
      modelId,
    };
  }

  /**
   * The model set for screening suggestions (#54), and how to ask it.
   *
   * @example const { complete, modelId } = ai.screeningModel();
   */
  public screeningModel(): { complete: (prompt: string) => Promise<string>; modelId: string } {
    const config = new AIModelConfigRepository(this.db.getDB()).getConfig('screening');
    return {
      complete: (prompt) => this.generateCompletion(prompt, 'screening'),
      modelId: `${config?.provider ?? 'ollama'}/${config?.model_name ?? 'llama3.1'}`,
    };
  }

  public async massiveExtraction(articleId: number, pdfPath: string, questions: string[]): Promise<any[]> {
    const extractionConfig = {
      chunkSize: parseInt(this.db.getSetting('rag_chunk_size') || '1000', 10),
      chunkOverlap: parseInt(this.db.getSetting('rag_chunk_overlap') || '200', 10),
      topK: parseInt(this.db.getSetting('rag_top_k') || '10', 10),
    };

    const extractionResult = await extractTextWithCoordinates(
      pdfPath,
      extractionConfig.chunkSize,
      extractionConfig.chunkOverlap,
    );
    // Services imported at the top

    const { embeddingService, modelId } = this.embeddingSetup();
    const vectorStore = new VectorStore(this.db.getDB());

    if (questions.length === 0) return [];

    const firstQueryEmbedding = await embeddingService.embed(questions[0]);
    // This used to clear the whole index when the model changed size, with no word to anyone. Only the person can.
    assertSameVectorSize(vectorStore.indexedDimension(), firstQueryEmbedding.length);
    vectorStore.ensureVectorTable(firstQueryEmbedding.length);

    // A PDF's chunks are written together, so they all have the same model.
    const existingChunksCount = this.db
      .getDB()
      .prepare('SELECT count(*) as count, MIN(embedding_model) as model FROM pdf_chunks WHERE article_id = ?')
      .get(articleId) as { count: number; model: string | null };
    if (existingChunksCount.count > 0) assertIndexedWith(existingChunksCount.model, modelId);
    if (existingChunksCount.count === 0) {
      const embeddings = await embeddingService.embedBatch(extractionResult.chunks.map((c: any) => c.text));
      vectorStore.indexArticleChunks(articleId, extractionResult.chunks, embeddings, modelId);
    }

    const results = [];
    for (const question of questions) {
      const queryEmbedding = await embeddingService.embed(question);
      const relevantChunks = vectorStore.searchSimilar(queryEmbedding, extractionConfig.topK, articleId);
      // The prompt text lives in extractionPrompts.ts.
      const chunks: ExtractionChunk[] = relevantChunks.map((c: any) => ({
        text: c.text,
        page: c.page,
        bbox: c.bbox,
        score: 1 / (1 + c.similarityScore),
      }));
      const prompt = quotePrompt(question, chunks);
      let result = await this.generateCompletion(prompt, 'extraction');
      result = result
        .replace(/```json/g, '')
        .replace(/```/g, '')
        .trim();

      try {
        const parsed = JSON.parse(result);
        // Each evidence is the chunk's own text: the AI re-types quotes, so its text is looked for in the chunks
        // it read and the matching part is copied, or the whole chunk when it cannot be found (#63).
        if (Array.isArray(parsed.evidences)) {
          parsed.evidences = parsed.evidences.map((ev: AiEvidence) => anchorEvidence(ev, chunks));
        }
        results.push(parsed);

        if (parsed.evidences) {
          for (const ev of parsed.evidences) {
            if (ev.text) {
              try {
                const formattedAnswer = `Pergunta: ${parsed.question}\n\nResposta: ${parsed.synthesizedAnswer}`;
                this.db.savePendingHighlight(articleId, ev.text, '', '', formattedAnswer);
              } catch (e) {
                console.error('Erro ao salvar pending highlight', e);
              }
            }
          }
        }
      } catch {
        console.error('Failed to parse LLM JSON for extraction:', result);
        throw new Error('A IA não retornou um formato JSON válido para extração.');
      }
    }
    return results;
  }

  public async extractMetadataFromPdf(articleId: number, pdfPath: string): Promise<any> {
    const text = await this.extractTextFromPdf(pdfPath);
    const truncatedText = text.substring(0, 40000); // 40k chars usually enough for title/authors/abstract

    const prompt = `Você é um assistente acadêmico. Por favor, leia o texto do artigo científico fornecido abaixo e extraia seus metadados.

A sua resposta deve ser EXATAMENTE um objeto JSON válido, sem markdown, contendo as seguintes chaves. Se não encontrar o valor de alguma chave, use null:
{
  "title": "título do artigo",
  "authors": "lista de autores separados por vírgula",
  "year": "ano de publicação apenas com 4 dígitos numéricos, ex: 2024",
  "doi": "DOI do artigo, se presente",
  "journal": "nome da revista ou conferência",
  "abstract": "resumo/abstract original traduzido para o idioma do texto (geralmente inglês ou português)"
}

ARTIGO:
${truncatedText}
`;

    let result = await this.generateCompletion(prompt, 'metadata');
    result = result
      .replace(/```json/g, '')
      .replace(/```/g, '')
      .trim();

    try {
      const parsed = JSON.parse(result);
      return parsed;
    } catch {
      console.error('Failed to parse LLM JSON for metadata:', result);
      throw new Error('A IA não retornou um formato JSON válido para os metadados.');
    }
  }
}
