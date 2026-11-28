import { GoogleGenAI } from '@google/genai';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';
import {
  AI_GENERATION_LIMITS,
  FLASHCARD_LIMITS,
  GEMINI_FLASHCARD_MODEL,
} from '../common/constants/domain.constants';
import { GenerateFlashcardsInput } from './dto/generate-flashcards.input';
import { GenerateFlashcardsResult } from './models/generate-flashcards-result.model';
import { GeneratedFlashcardDraft } from './models/generated-flashcard-draft.model';

interface DeckGenerationContext {
  title: string;
  description: string | null;
  sourceLanguage: string | null;
  targetLanguage: string | null;
}

const FLASHCARD_DRAFTS_JSON_SCHEMA = {
  type: 'object',
  properties: {
    flashcards: {
      type: 'array',
      description: 'Lista de flashcards atômicos para Active Recall e FSRS.',
      items: {
        type: 'object',
        properties: {
          frontContent: {
            type: 'string',
            description:
              'Frente do cartão: pergunta ou estímulo claro em Markdown/LaTeX que exige evocação ativa sem revelar a resposta.',
          },
          backContent: {
            type: 'string',
            description:
              'Verso do cartão: resposta direta, precisa e concisa em Markdown/LaTeX.',
          },
          sourceContext: {
            type: 'string',
            description:
              'Referência curta ou subtópico de origem do conceito (opcional, até 255 caracteres).',
          },
        },
        required: ['frontContent', 'backContent'],
      },
    },
  },
  required: ['flashcards'],
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const truncateText = (value: string, maxLength: number): string =>
  value.length <= maxLength ? value : value.slice(0, maxLength).trimEnd();

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);
  private client: GoogleGenAI | null = null;

  constructor(
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  async generateFlashcards(
    userId: string,
    data: GenerateFlashcardsInput,
  ): Promise<GenerateFlashcardsResult> {
    const { deckId, sourceText, cardCount, sourceContext } = data;

    const sanitizedText = sourceText.trim();
    if (sanitizedText.length < AI_GENERATION_LIMITS.SOURCE_TEXT_MIN) {
      throw new BadRequestException(
        `Forneça pelo menos ${AI_GENERATION_LIMITS.SOURCE_TEXT_MIN} caracteres de material de estudo.`,
      );
    }

    const deck = await this.prisma.deck.findUnique({
      where: { id: deckId },
      select: {
        creatorId: true,
        isArchived: true,
        title: true,
        description: true,
        sourceLanguage: true,
        targetLanguage: true,
      },
    });

    if (!deck) {
      throw new NotFoundException('Baralho não encontrado.');
    }

    if (deck.creatorId !== userId || deck.isArchived) {
      throw new ForbiddenException(
        'Acesso negado. Apenas o proprietário de um baralho ativo pode gerar cartões com IA.',
      );
    }

    const requestedCount = Math.min(
      AI_GENERATION_LIMITS.MAX_CARDS,
      Math.max(
        AI_GENERATION_LIMITS.MIN_CARDS,
        cardCount ?? AI_GENERATION_LIMITS.DEFAULT_CARDS,
      ),
    );
    const defaultSourceContext = sourceContext?.trim()
      ? truncateText(sourceContext.trim(), FLASHCARD_LIMITS.SOURCE_CONTEXT_MAX)
      : null;

    const aiClient = this.getOrCreateClient();

    let outputText: string | null | undefined;
    try {
      const interaction = await aiClient.interactions.create({
        model: GEMINI_FLASHCARD_MODEL,
        store: false,
        system_instruction: this.buildSystemInstruction(deck),
        input: this.buildUserPrompt(
          sanitizedText,
          requestedCount,
          defaultSourceContext,
        ),
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: FLASHCARD_DRAFTS_JSON_SCHEMA,
        },
        generation_config: {
          temperature: 0.4,
        },
      });

      outputText = interaction.output_text;
    } catch (error: unknown) {
      this.logger.error(
        'Falha na comunicação com a Gemini API durante a geração de flashcards.',
        error instanceof Error ? error.stack : String(error),
      );
      throw new ServiceUnavailableException(
        'Não foi possível gerar flashcards com a Gemini API no momento. Verifique sua chave e tente novamente.',
      );
    }

    const drafts = this.parseAndSanitizeDrafts(
      outputText,
      requestedCount,
      defaultSourceContext,
    );

    if (drafts.length === 0) {
      throw new InternalServerErrorException(
        'A IA não retornou rascunhos válidos para o material informado. Tente detalhar um pouco mais o texto.',
      );
    }

    return {
      model: GEMINI_FLASHCARD_MODEL,
      drafts,
    };
  }

  private getOrCreateClient(): GoogleGenAI {
    if (this.client) {
      return this.client;
    }

    const apiKey =
      this.configService.get<string>('GEMINI_API_KEY')?.trim() ||
      this.configService.get<string>('GOOGLE_API_KEY')?.trim();

    if (!apiKey) {
      throw new ServiceUnavailableException(
        'Integração com IA indisponível: configure GEMINI_API_KEY no arquivo .env do backend.',
      );
    }

    this.client = new GoogleGenAI({ apiKey });
    return this.client;
  }

  private buildSystemInstruction(deck: DeckGenerationContext): string {
    const sourceLang = deck.sourceLanguage ?? 'pt-BR';
    const targetLang = deck.targetLanguage ?? sourceLang;
    const isBilingualDeck =
      Boolean(deck.targetLanguage) && deck.targetLanguage !== sourceLang;

    const languageDirective = isBilingualDeck
      ? `Idioma de origem do baralho: ${sourceLang}. Idioma alvo do aprendizado: ${targetLang}. Quando o material envolver vocabulário/idiomas, respeite essa relação entre frente e verso; para conteúdo puramente conceitual, mantenha o idioma do material de entrada.`
      : `Idioma principal do baralho: ${sourceLang}. Gere os cartões no mesmo idioma do material fornecido (preferencialmente ${sourceLang}).`;

    return [
      'Você é um especialista em Engenharia Pedagógica, Active Recall e Spaced Repetition Systems (FSRS).',
      'Sua tarefa é transformar o material bruto do estudante em flashcards ATÔMICOS de alta retenção cognitiva.',
      '',
      'Regras pedagógicas obrigatórias:',
      '1. Atomicidade: cada cartão deve testar EXATAMENTE UM conceito, fato, relação ou regra. Evite perguntas amplas com listas longas.',
      '2. Active Recall: a Frente deve exigir esforço real de recuperação da memória sem dar dicas óbvias que entreguem a resposta.',
      '3. Concisão e Clareza: o Verso deve ser objetivo, preciso e direto, evitando textos prolixos que gerem fadiga cognitiva.',
      '4. Formatação Rica: use Markdown limpo quando agregar clareza (negrito, listas curtas, blocos de código) e LaTeX padrão ($...$ inline ou $$...$$ em bloco) para fórmulas matemáticas, físicas ou químicas.',
      '5. Fidelidade ao Material: baseie-se estritamente no conteúdo fornecido pelo estudante sem inventar fatos contraditórios.',
      `6. Limites de Segurança: frontContent com no máximo ${FLASHCARD_LIMITS.FRONT_MAX} caracteres, backContent com no máximo ${FLASHCARD_LIMITS.BACK_MAX} caracteres e sourceContext com no máximo ${FLASHCARD_LIMITS.SOURCE_CONTEXT_MAX} caracteres.`,
      '',
      `Contexto do Baralho: "${deck.title}"${deck.description ? ` — ${deck.description}` : ''}.`,
      languageDirective,
    ].join('\n');
  }

  private buildUserPrompt(
    sourceText: string,
    cardCount: number,
    defaultSourceContext: string | null,
  ): string {
    const contextHint = defaultSourceContext
      ? `Use "${defaultSourceContext}" como referência de sourceContext (ou refine com o subtópico específico, mantendo curto).`
      : 'Preencha sourceContext com um rótulo curto (ex: nome do subtópico) se fizer sentido.';

    return [
      `Gere até ${cardCount} flashcards atômicos (idealmente exatamente ${cardCount}, desde que o material sustente sem repetição) a partir do conteúdo abaixo.`,
      contextHint,
      '',
      '--- MATERIAL DE ESTUDO ---',
      sourceText,
      '--- FIM DO MATERIAL ---',
    ].join('\n');
  }

  private parseAndSanitizeDrafts(
    outputText: string | null | undefined,
    maxCards: number,
    defaultSourceContext: string | null,
  ): GeneratedFlashcardDraft[] {
    if (!outputText || !outputText.trim()) {
      return [];
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(outputText);
    } catch (error: unknown) {
      this.logger.warn(
        `Resposta da Gemini API não pôde ser interpretada como JSON válido: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      return [];
    }

    if (!isRecord(parsed) || !Array.isArray(parsed.flashcards)) {
      return [];
    }

    const drafts: GeneratedFlashcardDraft[] = [];

    for (const item of parsed.flashcards) {
      if (drafts.length >= maxCards) {
        break;
      }
      if (!isRecord(item)) {
        continue;
      }

      const rawFront =
        typeof item.frontContent === 'string' ? item.frontContent.trim() : '';
      const rawBack =
        typeof item.backContent === 'string' ? item.backContent.trim() : '';
      const rawContext =
        typeof item.sourceContext === 'string'
          ? item.sourceContext.trim()
          : '';

      if (
        rawFront.length < FLASHCARD_LIMITS.FRONT_MIN ||
        rawBack.length < FLASHCARD_LIMITS.BACK_MIN
      ) {
        continue;
      }

      const resolvedContext = defaultSourceContext ?? (rawContext || null);

      drafts.push({
        frontContent: truncateText(rawFront, FLASHCARD_LIMITS.FRONT_MAX),
        backContent: truncateText(rawBack, FLASHCARD_LIMITS.BACK_MAX),
        sourceContext: resolvedContext
          ? truncateText(resolvedContext, FLASHCARD_LIMITS.SOURCE_CONTEXT_MAX)
          : null,
      });
    }

    return drafts;
  }
}
