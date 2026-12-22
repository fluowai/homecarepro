export interface TissGuideItem {
  guideNumber: string;
  beneficiaryCardNumber: string;
  beneficiaryName: string;
  procedureCode: string; // TUSS
  procedureDescription: string;
  executionDate: string; // YYYY-MM-DD
  quantity: number;
  unitPrice: number;
  professionalCouncilNumber?: string;
  hasCheckInProof?: boolean;
  hasSignature?: boolean;
}

export interface TissBatchInput {
  batchNumber: string;
  providerCnpj: string;
  ansRegistryCode: string;
  tissVersion?: string;
  guides: TissGuideItem[];
}

export interface TissValidationIssue {
  guideNumber: string;
  severity: 'error' | 'warning';
  code: string;
  message: string;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Pre-audits guides before XML generation to reduce health-insurance glosas.
 */
export function validateTissBatch(batch: TissBatchInput): TissValidationIssue[] {
  const issues: TissValidationIssue[] = [];

  if (!batch.batchNumber.trim()) {
    issues.push({
      guideNumber: 'BATCH',
      severity: 'error',
      code: 'BATCH_NUMBER_REQUIRED',
      message: 'Número do lote é obrigatório.',
    });
  }

  for (const g of batch.guides) {
    if (!g.beneficiaryCardNumber.trim()) {
      issues.push({
        guideNumber: g.guideNumber,
        severity: 'error',
        code: 'MISSING_CARD_NUMBER',
        message: 'Número da carteirinha do beneficiário ausente.',
      });
    }
    if (!g.procedureCode.trim()) {
      issues.push({
        guideNumber: g.guideNumber,
        severity: 'error',
        code: 'MISSING_TUSS_CODE',
        message: 'Código TUSS do procedimento ausente.',
      });
    }
    if (g.quantity <= 0 || g.unitPrice < 0) {
      issues.push({
        guideNumber: g.guideNumber,
        severity: 'error',
        code: 'INVALID_AMOUNT',
        message: 'Quantidade deve ser maior que zero e valor unitário não negativo.',
      });
    }
    if (g.hasCheckInProof === false) {
      issues.push({
        guideNumber: g.guideNumber,
        severity: 'warning',
        code: 'NO_CHECKIN_PROOF',
        message: 'Atendimento sem comprovação de check-in/GPS (risco de glosa).',
      });
    }
    if (g.hasSignature === false) {
      issues.push({
        guideNumber: g.guideNumber,
        severity: 'warning',
        code: 'NO_SIGNATURE',
        message: 'Guia sem assinatura/aceite do responsável (risco de glosa).',
      });
    }
  }

  return issues;
}

/**
 * Generates a simplified ANS TISS XML envelope (mensagemTISS) for batch export.
 */
export function generateTissXml(batch: TissBatchInput): string {
  const version = batch.tissVersion || '4.01.00';
  const now = new Date();
  const dateStr = now.toISOString().slice(0, 10);
  const timeStr = now.toISOString().slice(11, 19);

  const guidesXml = batch.guides
    .map((g) => {
      const total = (g.quantity * g.unitPrice).toFixed(2);
      return [
        '        <ans:guiaSP-SADT>',
        `          <ans:numeroGuiaPrestador>${escapeXml(g.guideNumber)}</ans:numeroGuiaPrestador>`,
        `          <ans:numeroCarteira>${escapeXml(g.beneficiaryCardNumber)}</ans:numeroCarteira>`,
        `          <ans:nomeBeneficiario>${escapeXml(g.beneficiaryName)}</ans:nomeBeneficiario>`,
        '          <ans:procedimentoExecutado>',
        `            <ans:dataExecucao>${escapeXml(g.executionDate)}</ans:dataExecucao>`,
        `            <ans:codigoProcedimento>${escapeXml(g.procedureCode)}</ans:codigoProcedimento>`,
        `            <ans:descricaoProcedimento>${escapeXml(g.procedureDescription)}</ans:descricaoProcedimento>`,
        `            <ans:quantidadeExecutada>${g.quantity}</ans:quantidadeExecutada>`,
        `            <ans:valorUnitario>${g.unitPrice.toFixed(2)}</ans:valorUnitario>`,
        `            <ans:valorTotal>${total}</ans:valorTotal>`,
        '          </ans:procedimentoExecutado>',
        '        </ans:guiaSP-SADT>',
      ].join('\n');
    })
    .join('\n');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<ans:mensagemTISS xmlns:ans="http://www.ans.gov.br/padroes/tiss/schemas">',
    '  <ans:cabecalho>',
    '    <ans:identificacaoTransacao>',
    '      <ans:tipoTransacao>ENVIO_LOTE_GUIAS</ans:tipoTransacao>',
    `      <ans:dataRegistroTransacao>${dateStr}</ans:dataRegistroTransacao>`,
    `      <ans:horaRegistroTransacao>${timeStr}</ans:horaRegistroTransacao>`,
    '    </ans:identificacaoTransacao>',
    `    <ans:origem><ans:CNPJ>${escapeXml(batch.providerCnpj)}</ans:CNPJ></ans:origem>`,
    `    <ans:destino><ans:registroANS>${escapeXml(batch.ansRegistryCode)}</ans:registroANS></ans:destino>`,
    `    <ans:Padrao>${escapeXml(version)}</ans:Padrao>`,
    '  </ans:cabecalho>',
    '  <ans:prestadorParaOperadora>',
    '    <ans:loteGuias>',
    `      <ans:numeroLote>${escapeXml(batch.batchNumber)}</ans:numeroLote>`,
    '      <ans:guiasTISS>',
    guidesXml,
    '      </ans:guiasTISS>',
    '    </ans:loteGuias>',
    '  </ans:prestadorParaOperadora>',
    '</ans:mensagemTISS>',
  ].join('\n');
}
