import { describe, expect, it } from 'vitest';
import { generateTissXml, validateTissBatch } from './tiss';

describe('tiss', () => {
  it('flags errors and glosa risk warnings in pre-audit', () => {
    const issues = validateTissBatch({
      batchNumber: 'LOTE-001',
      providerCnpj: '12345678000199',
      ansRegistryCode: '123456',
      guides: [
        {
          guideNumber: 'G-1',
          beneficiaryCardNumber: '',
          beneficiaryName: 'Maria Silva',
          procedureCode: '10101012',
          procedureDescription: 'Visita domiciliar',
          executionDate: '2026-12-22',
          quantity: 1,
          unitPrice: 150,
          hasCheckInProof: false,
          hasSignature: false,
        },
      ],
    });

    expect(issues.some((i) => i.code === 'MISSING_CARD_NUMBER' && i.severity === 'error')).toBe(true);
    expect(issues.some((i) => i.code === 'NO_CHECKIN_PROOF' && i.severity === 'warning')).toBe(true);
    expect(issues.some((i) => i.code === 'NO_SIGNATURE' && i.severity === 'warning')).toBe(true);
  });

  it('generates escaped ANS TISS XML', () => {
    const xml = generateTissXml({
      batchNumber: 'LOTE-002',
      providerCnpj: '12345678000199',
      ansRegistryCode: '987654',
      guides: [
        {
          guideNumber: 'G-2',
          beneficiaryCardNumber: '000123456',
          beneficiaryName: 'João & Ana',
          procedureCode: '10101012',
          procedureDescription: 'Atendimento <Domiciliar>',
          executionDate: '2026-12-22',
          quantity: 2,
          unitPrice: 120.5,
        },
      ],
    });

    expect(xml).toContain('<ans:Padrao>4.01.00</ans:Padrao>');
    expect(xml).toContain('<ans:valorTotal>241.00</ans:valorTotal>');
    expect(xml).toContain('João &amp; Ana');
    expect(xml).toContain('Atendimento &lt;Domiciliar&gt;');
  });
});
