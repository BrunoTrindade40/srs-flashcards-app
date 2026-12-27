import { parseRolloverTime, RolloverService } from './rollover.service';

describe('RolloverService — Sincronização Temporal e Virada Personalizada (RN06)', () => {
  const service = new RolloverService();

  it('deve converter horários HH:mm válidos e aplicar fallback 04:00 em entradas inválidas', () => {
    expect(parseRolloverTime('03:30')).toEqual({ hour: 3, minute: 30 });
    expect(parseRolloverTime('00:00')).toEqual({ hour: 0, minute: 0 });
    expect(parseRolloverTime('23:45')).toEqual({ hour: 23, minute: 45 });
    expect(parseRolloverTime(null)).toEqual({ hour: 4, minute: 0 });
    expect(parseRolloverTime('')).toEqual({ hour: 4, minute: 0 });
    expect(parseRolloverTime('99:99')).toEqual({ hour: 4, minute: 0 });
  });

  it('deve respeitar o padrão 04:00 AM em America/Sao_Paulo (03:59 ainda pertence ao dia anterior)', () => {
    // 2026-11-24 03:59:00 em America/Sao_Paulo (-03:00) = 2026-11-24T06:59:00.000Z
    const beforeRollover = new Date('2026-11-24T06:59:00.000Z');
    const boundsBefore = service.getStudyDayBounds(
      'America/Sao_Paulo',
      '04:00',
      beforeRollover,
    );

    expect(boundsBefore.start.toISOString()).toBe('2026-11-23T07:00:00.000Z');
    expect(boundsBefore.end.toISOString()).toBe('2026-11-24T06:59:59.999Z');

    // 1 minuto depois: 2026-11-24 04:00:00 em America/Sao_Paulo = 2026-11-24T07:00:00.000Z
    const atRollover = new Date('2026-11-24T07:00:00.000Z');
    const boundsAt = service.getStudyDayBounds(
      'America/Sao_Paulo',
      '04:00',
      atRollover,
    );

    expect(boundsAt.start.toISOString()).toBe('2026-11-24T07:00:00.000Z');
    expect(boundsAt.end.toISOString()).toBe('2026-11-25T06:59:59.999Z');
  });

  it('deve respeitar horário personalizado com minutos (ex.: 03:30)', () => {
    // 2026-11-24 03:29:00 em America/Sao_Paulo (-03:00) = 2026-11-24T06:29:00.000Z
    const beforeCustom = new Date('2026-11-24T06:29:00.000Z');
    const boundsBefore = service.getStudyDayBounds(
      'America/Sao_Paulo',
      '03:30',
      beforeCustom,
    );

    expect(boundsBefore.start.toISOString()).toBe('2026-11-23T06:30:00.000Z');
    expect(boundsBefore.end.toISOString()).toBe('2026-11-24T06:29:59.999Z');

    // 2026-11-24 03:30:00 em America/Sao_Paulo (-03:00) = 2026-11-24T06:30:00.000Z
    const atCustom = new Date('2026-11-24T06:30:00.000Z');
    const boundsAt = service.getStudyDayBounds(
      'America/Sao_Paulo',
      '03:30',
      atCustom,
    );

    expect(boundsAt.start.toISOString()).toBe('2026-11-24T06:30:00.000Z');
    expect(boundsAt.end.toISOString()).toBe('2026-11-25T06:29:59.999Z');
  });

  it('deve aplicar fallback seguro quando timezone ou dailyRolloverTime forem inválidos', () => {
    const ref = new Date('2026-11-23T17:00:00.000Z'); // 14:00 em America/Sao_Paulo
    const bounds = service.getStudyDayBounds(
      'Fuso/Inexistente',
      'invalido',
      ref,
    );

    expect(bounds.start.toISOString()).toBe('2026-11-23T07:00:00.000Z');
    expect(bounds.end.toISOString()).toBe('2026-11-24T06:59:59.999Z');
  });

  it('deve manter logicalWeekday=0 (Domingo lógico) na madrugada de segunda antes do rollover (RN06 / RN10)', () => {
    // 2026-11-30 02:30:00 em America/Sao_Paulo (-03:00) = 2026-11-30T05:30:00.000Z (Segunda-feira antes das 04:00)
    const mondayBeforeRollover = new Date('2026-11-30T05:30:00.000Z');
    const contextBefore = service.getStudyCycleContext(
      'America/Sao_Paulo',
      '04:00',
      mondayBeforeRollover,
    );

    expect(contextBefore.logicalWeekday).toBe(0);
    expect(contextBefore.todayBounds.start.toISOString()).toBe(
      '2026-11-29T07:00:00.000Z',
    );
    expect(contextBefore.todayBounds.end.toISOString()).toBe(
      '2026-11-30T06:59:59.999Z',
    );
    expect(contextBefore.yesterdayBounds.start.toISOString()).toBe(
      '2026-11-28T07:00:00.000Z',
    );
    expect(contextBefore.yesterdayBounds.end.toISOString()).toBe(
      '2026-11-29T06:59:59.999Z',
    );

    // 2026-11-30 04:00:00 em America/Sao_Paulo (-03:00) = 2026-11-30T07:00:00.000Z -> vira Segunda (1)
    const mondayAtRollover = new Date('2026-11-30T07:00:00.000Z');
    const contextAt = service.getStudyCycleContext(
      'America/Sao_Paulo',
      '04:00',
      mondayAtRollover,
    );

    expect(contextAt.logicalWeekday).toBe(1);
    expect(contextAt.yesterdayBounds.start.toISOString()).toBe(
      '2026-11-29T07:00:00.000Z',
    );
    expect(contextAt.yesterdayBounds.end.toISOString()).toBe(
      '2026-11-30T06:59:59.999Z',
    );
  });

  it('deve preservar o horário exato de rollover de ontem em transições de Horário de Verão (DST)', () => {
    // Fim do DST em America/New_York (01/11/2026: 04:00 EST = 09:00Z; ontem 31/10 estava em EDT -04:00 -> 04:00 EDT = 08:00Z)
    const fallBackDay = new Date('2026-11-01T15:00:00.000Z');
    const fallBackContext = service.getStudyCycleContext(
      'America/New_York',
      '04:00',
      fallBackDay,
    );

    expect(fallBackContext.logicalWeekday).toBe(0);
    expect(fallBackContext.todayBounds.start.toISOString()).toBe(
      '2026-11-01T09:00:00.000Z',
    );
    expect(fallBackContext.yesterdayBounds.start.toISOString()).toBe(
      '2026-10-31T08:00:00.000Z',
    );
    expect(fallBackContext.yesterdayBounds.end.toISOString()).toBe(
      '2026-11-01T08:59:59.999Z',
    );

    // Início do DST em America/New_York (08/03/2026: 04:00 EDT = 08:00Z; ontem 07/03 estava em EST -05:00 -> 04:00 EST = 09:00Z)
    const springForwardDay = new Date('2026-03-08T15:00:00.000Z');
    const springContext = service.getStudyCycleContext(
      'America/New_York',
      '04:00',
      springForwardDay,
    );

    expect(springContext.todayBounds.start.toISOString()).toBe(
      '2026-03-08T08:00:00.000Z',
    );
    expect(springContext.yesterdayBounds.start.toISOString()).toBe(
      '2026-03-07T09:00:00.000Z',
    );
  });

  it('deve resolver getLogicalDateKey respeitando a virada personalizada e getLocalHour com fallback seguro', () => {
    // 2026-11-24 03:59 em America/Sao_Paulo = dia lógico 2026-11-23
    const beforeRollover = new Date('2026-11-24T06:59:00.000Z');
    // 2026-11-24 04:00 em America/Sao_Paulo = dia lógico 2026-11-24
    const atRollover = new Date('2026-11-24T07:00:00.000Z');

    expect(
      service.getLogicalDateKey(beforeRollover, 'America/Sao_Paulo', '04:00'),
    ).toBe('2026-11-23');
    expect(
      service.getLogicalDateKey(atRollover, 'America/Sao_Paulo', '04:00'),
    ).toBe('2026-11-24');

    expect(service.getLocalHour(beforeRollover, 'America/Sao_Paulo')).toBe(3);
    expect(service.getLocalHour(atRollover, 'Fuso/Invalido')).toBe(4);
  });

  it('deve gerar faixas contíguas getStudyDayRangeBounds para passado (30d), futuro (14d) e travessia DST', () => {
    // Janela de 30 dias passados encerrando hoje (2026-11-24)
    const ref = new Date('2026-11-24T15:00:00.000Z');
    const pastRange = service.getStudyDayRangeBounds(
      'America/Sao_Paulo',
      '04:00',
      -29,
      0,
      ref,
    );

    expect(pastRange.todayDateKey).toBe('2026-11-24');
    expect(pastRange.dateKeys).toHaveLength(30);
    expect(pastRange.dateKeys[0]).toBe('2026-10-26');
    expect(pastRange.dateKeys[29]).toBe('2026-11-24');
    expect(pastRange.start.toISOString()).toBe('2026-10-26T07:00:00.000Z');
    expect(pastRange.end.toISOString()).toBe('2026-11-25T06:59:59.999Z');

    // Janela de 14 dias futuros (0..13) incluindo travessia DST em America/New_York (01/11/2026)
    const nyBeforeDstEnd = new Date('2026-10-30T15:00:00.000Z');
    const futureDstRange = service.getStudyDayRangeBounds(
      'America/New_York',
      '04:00',
      0,
      13,
      nyBeforeDstEnd,
    );

    expect(futureDstRange.todayDateKey).toBe('2026-10-30');
    expect(futureDstRange.dateKeys).toHaveLength(14);
    expect(futureDstRange.dateKeys[13]).toBe('2026-11-12');
    // 30/10 em EDT (-04:00) inicia às 08:00Z; 12/11 pós-DST está em EST (-05:00), encerrando 13/11 08:59:59.999Z
    expect(futureDstRange.start.toISOString()).toBe('2026-10-30T08:00:00.000Z');
    expect(futureDstRange.end.toISOString()).toBe('2026-11-13T08:59:59.999Z');
  });
});
