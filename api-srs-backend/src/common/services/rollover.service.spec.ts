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
    const bounds = service.getStudyDayBounds('Fuso/Inexistente', 'invalido', ref);

    expect(bounds.start.toISOString()).toBe('2026-11-23T07:00:00.000Z');
    expect(bounds.end.toISOString()).toBe('2026-11-24T06:59:59.999Z');
  });
});
