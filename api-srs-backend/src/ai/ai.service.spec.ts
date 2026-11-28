import {
  BadRequestException,
  ForbiddenException,
  InternalServerErrorException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';
import { GEMINI_FLASHCARD_MODEL } from '../common/constants/domain.constants';
import { AiService } from './ai.service';

const mockInteractionsCreate = jest.fn();

jest.mock('@google/genai', () => ({
  GoogleGenAI: jest.fn().mockImplementation(() => ({
    interactions: {
      create: mockInteractionsCreate,
    },
  })),
}));

describe('AiService (RF13 / UC16)', () => {
  const userId = '11111111-1111-4111-8111-111111111111';
  const deckId = '22222222-2222-4222-8222-222222222222';
  const validSourceText =
    'A primeira lei da termodinâmica estabelece a conservação da energia: ΔU = Q - W, onde Q é o calor fornecido ao sistema e W é o trabalho realizado pelo sistema.';

  let mockPrisma: {
    deck: {
      findUnique: jest.Mock;
    };
  };
  let mockConfig: {
    get: jest.Mock;
  };
  let service: AiService;

  beforeEach(() => {
    jest.clearAllMocks();

    mockPrisma = {
      deck: {
        findUnique: jest.fn().mockResolvedValue({
          creatorId: userId,
          isArchived: false,
          title: 'Física - Termodinâmica',
          description: 'Conceitos fundamentais',
          sourceLanguage: 'pt-BR',
          targetLanguage: 'pt-BR',
        }),
      },
    };

    mockConfig = {
      get: jest.fn((key: string) =>
        key === 'GEMINI_API_KEY' ? 'test-gemini-key' : undefined,
      ),
    };

    service = new AiService(
      mockConfig as unknown as ConfigService,
      mockPrisma as unknown as PrismaService,
    );
  });

  it('deve rejeitar texto de entrada abaixo do mínimo de caracteres', async () => {
    await expect(
      service.generateFlashcards(userId, {
        deckId,
        sourceText: 'Curto demais',
      }),
    ).rejects.toThrow(BadRequestException);
    expect(mockInteractionsCreate).not.toHaveBeenCalled();
  });

  it('deve rejeitar quando o baralho não existir', async () => {
    mockPrisma.deck.findUnique.mockResolvedValueOnce(null);

    await expect(
      service.generateFlashcards(userId, {
        deckId,
        sourceText: validSourceText,
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('deve bloquear IDOR quando o usuário não for o criador do baralho', async () => {
    mockPrisma.deck.findUnique.mockResolvedValueOnce({
      creatorId: '99999999-9999-4999-8999-999999999999',
      isArchived: false,
      title: 'Outro Baralho',
      description: null,
      sourceLanguage: 'pt-BR',
      targetLanguage: null,
    });

    await expect(
      service.generateFlashcards(userId, {
        deckId,
        sourceText: validSourceText,
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('deve lançar ServiceUnavailableException quando GEMINI_API_KEY não estiver configurada', async () => {
    mockConfig.get.mockReturnValue(undefined);

    await expect(
      service.generateFlashcards(userId, {
        deckId,
        sourceText: validSourceText,
      }),
    ).rejects.toThrow(ServiceUnavailableException);
  });

  it('deve chamar a Interactions API com gemini-4-hydrogen, store=false e response_format estruturado', async () => {
    mockInteractionsCreate.mockResolvedValueOnce({
      output_text: JSON.stringify({
        flashcards: [
          {
            frontContent:
              'Qual equação expressa a Primeira Lei da Termodinâmica?',
            backContent: '$\\Delta U = Q - W$',
            sourceContext: 'Termodinâmica',
          },
          {
            frontContent: 'O que representa $Q$ na expressão $\\Delta U = Q - W$?',
            backContent: 'O calor trocado/fornecido ao sistema.',
          },
        ],
      }),
    });

    const result = await service.generateFlashcards(userId, {
      deckId,
      sourceText: validSourceText,
      cardCount: 2,
      sourceContext: 'Capítulo 1 - Conservação de Energia',
    });

    expect(mockInteractionsCreate).toHaveBeenCalledTimes(1);
    const calls = mockInteractionsCreate.mock.calls as unknown[][];
    const firstCallArgs = calls[0]?.[0] as {
      model: string;
      store: boolean;
      response_format: { type: string; mime_type: string };
    };
    expect(firstCallArgs.model).toBe(GEMINI_FLASHCARD_MODEL);
    expect(firstCallArgs.store).toBe(false);
    expect(firstCallArgs.response_format.type).toBe('text');
    expect(firstCallArgs.response_format.mime_type).toBe('application/json');

    expect(result.model).toBe(GEMINI_FLASHCARD_MODEL);
    expect(result.drafts).toHaveLength(2);
    expect(result.drafts[0]).toEqual({
      frontContent: 'Qual equação expressa a Primeira Lei da Termodinâmica?',
      backContent: '$\\Delta U = Q - W$',
      sourceContext: 'Capítulo 1 - Conservação de Energia',
    });
  });

  it('deve filtrar rascunhos inválidos e falhar caso nenhum rascunho válido seja retornado', async () => {
    mockInteractionsCreate.mockResolvedValueOnce({
      output_text: JSON.stringify({
        flashcards: [{ frontContent: 'a', backContent: '' }],
      }),
    });

    await expect(
      service.generateFlashcards(userId, {
        deckId,
        sourceText: validSourceText,
      }),
    ).rejects.toThrow(InternalServerErrorException);
  });
});
