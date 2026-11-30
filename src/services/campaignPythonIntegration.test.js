import { describe, it, expect, vi } from 'vitest'
import { effectScope, reactive } from 'vue'
import { createCampaignProposalLifecycle } from './campaignProposalLifecycle'
import { campaignFixture, savedResponse, programFixture } from './campaignLifecycleTestFixtures'
import { createCampaignLifecycleApi } from './campaignLifecycleApi'
import { normalizeBackendCampaignResponse } from './campaignProposalMappers'
import { programLineDiff } from './campaignProgramReview'

const clone = value => JSON.parse(JSON.stringify(value))
function setup(permissions = {}) {
  const campaign = reactive(campaignFixture()); campaign.propostas = campaign.propostas.slice(0, 1)
  let saved = savedResponse(campaign), program = programFixture()
  const scenario = { totalVendas: '1000', totalComissaoBase: '20', totalComissaoProposta: '40', deltaComissao: '20', deltaPercentual: '100', comissaoProjetada: '40', deltaProjetado: '20', enquadramento: { dentroDoOrcamento: true, excedenteOrcamento: 0 } }
  const result = { id: 'sim-1', protocolo: 'protocol', campanhaId: 42, competencia: '2025-07', executadoViaPython: true, versaoProgramaPython: 1, checksumPython: 'a'.repeat(64), totalVendasRecortadas: 1, fatorProjecao: '1', diasInclusivos: 30, cenario80: scenario, cenario100: scenario, cenario120: scenario, cenario150: scenario, vendas: [], analise: { assinaturaPrograma: 'a'.repeat(64), orcamento: 100000, statusSugestoes: 'OK', calibracoes: [{ cenario: '150%', status: 'ENQUADRADA', alteracoes: [{ regraId: 101, campo: 'taxa', antes: '0.035', depois: '0.03' }] }] } }
  const api = {
    load: vi.fn(async () => clone(saved)), save: vi.fn(async () => clone(saved)),
    program: vi.fn(async () => clone(program)), programHistory: vi.fn(async () => [clone(program)]),
    approveProgram: vi.fn(async (id, payload) => { program = {...program, statusAprovacao: 'APROVADO', validoParaExecucao: true, aprovadoPor: 'Revisor do servidor' }; return clone(program) }),
    rejectProgram: vi.fn(async () => { program = {...program, statusAprovacao: 'REJEITADO', validoParaExecucao: false }; return clone(program) }),
    saveProgram: vi.fn(async (id, payload) => { program = {...program, codigoFonte: payload.codigoFonte, versaoPrograma: 2, statusAprovacao: 'PENDENTE_REVISAO', validoParaExecucao: false }; return clone(program) }),
    updateBudget: vi.fn(async (id, payload) => { saved = {...saved, orcamento: payload.orcamento, orcamentoConfirmado: true }; return { campanhaId: id, orcamento: payload.orcamento, orcamentoConfirmado: true } }),
    cut: vi.fn(async () => ({ competencia: '2025-07', totalVendasRecortadas: 1, totalVendasComImpedimento: 0, impedimentosGerais: [] })),
    simulatePython: vi.fn(async () => clone(result)), simulate: vi.fn(),
    accept: vi.fn(),
    sales: vi.fn(async () => ({ simulacaoId: 'sim-1', paginaAtual: 0, totalElementos: 0, totalPaginas: 1, vendas: [] })),
    applyCalibration: vi.fn(async () => { program = {...programFixture(), versaoPrograma: 2, statusAprovacao: 'PENDENTE_REVISAO', validoParaExecucao: false }; saved = {...saved, revisaoControle: 8, ultimaEtapa: 2, etapaMaisAvancada: 2 }; saved.regras[0].taxa = '0.03'; return clone(program) })
  }
  const scope = effectScope()
  const flow = scope.run(() => createCampaignProposalLifecycle({ campaign, api, canReviewProgram: () => true, canSimulate: () => true, ...permissions }))
  return { campaign, api, flow, scope, result }
}
async function prepared(s) { expect(await s.flow.load(42)).toBe(true); expect(await s.flow.selectCompetence('2025-07')).toBe(true) }

describe('FRONT-7 executable program review', () => {
  it('bloqueia aprovação e edição do programa até negócios validar as regras salvas, mas permite devolução com motivo', async () => {
    const s = setup(); await prepared(s)
    s.campaign.propostas[0].metadadosRecebidos.validacaoPendente = true
    s.api.load.mockResolvedValue(savedResponse(s.campaign))
    expect(await s.flow.load(42)).toBe(true)
    expect(await s.flow.reviewProgram('approve', {})).toBe(false)
    expect(s.flow.program.error).toContain('validações atualizadas')
    expect(s.api.approveProgram).not.toHaveBeenCalled()
    expect(await s.flow.reviewProgram('reject', { justificativa: 'Validar regras antes da conferência' })).toBe(true)
    s.scope.stop()
  })

  it('approves the exact displayed checksum without supplying a user identity', async () => {
    const s = setup(); await prepared(s)
    expect(await s.flow.reviewProgram('approve', { justificativa: 'Conferido' })).toBe(true)
    expect(s.api.approveProgram).toHaveBeenCalledWith(42, { checksumEsperado: 'a'.repeat(64), justificativa: 'Conferido' })
    expect(s.flow.program.current.aprovadoPor).toBe('Revisor do servidor'); s.scope.stop()
  })
  it('rejects with a mandatory reason and preserves server identity', async () => {
    const s = setup(); await prepared(s)
    expect(await s.flow.reviewProgram('reject', { justificativa: '' })).toBe(false)
    expect(s.api.rejectProgram).not.toHaveBeenCalled()
    expect(await s.flow.reviewProgram('reject', { justificativa: 'Corrigir faixa' })).toBe(true)
    expect(s.api.rejectProgram).toHaveBeenCalledWith(42, { justificativa: 'Corrigir faixa' })
    expect(s.flow.isCodeApproved.value).toBe(false); s.scope.stop()
  })
  it('blocks approval if a different program arrived after loading the review', async () => {
    const s = setup(); await prepared(s)
    s.api.program.mockResolvedValue(programFixture(42, { checksumSha256: 'b'.repeat(64), versaoPrograma: 2 }))
    expect(await s.flow.reviewProgram('approve', {})).toBe(false)
    expect(s.api.approveProgram).not.toHaveBeenCalled(); expect(s.flow.program.error).toContain('mais recente'); s.scope.stop()
  })
  it('saving code requires a new approval and clears the previous simulation', async () => {
    const s = setup(); await prepared(s); await s.flow.runSimulation()
    expect(await s.flow.reviewProgram('save', { codigoFonte: 'def calcular_comissao(venda):\n    return 2' })).toBe(true)
    expect(s.flow.program.current.statusAprovacao).toBe('PENDENTE_REVISAO'); expect(s.flow.simulation.result).toBeNull(); expect(s.flow.isCodeApproved.value).toBe(false); s.scope.stop()
  })
  it('does not approve or replace code on failure or without technical permissions', async () => {
    const s = setup({ canReviewProgram: () => false }); await prepared(s)
    expect(await s.flow.reviewProgram('save', { codigoFonte: 'x' })).toBe(false); expect(s.api.saveProgram).not.toHaveBeenCalled(); s.scope.stop()
    const t = setup(); await prepared(t); t.api.saveProgram.mockRejectedValue(new Error('Indisponível'))
    expect(await t.flow.reviewProgram('save', { codigoFonte: 'changed' })).toBe(false); expect(t.flow.program.current.codigoFonte).toBe(programFixture().codigoFonte); t.scope.stop()
  })
  it('compares complete text with additions, removals and unchanged context', () => {
    expect(programLineDiff('header\nold\nend', 'header\nnew\nend')).toEqual([{type:'same',text:'header'},{type:'removed',text:'old'},{type:'added',text:'new'},{type:'same',text:'end'}])
  })
})



describe('execução sem orçamento nem revisão obrigatória', () => {
 it('simula com revisão pendente e sem orçamento, usando o executor real', async () => {
  const s = setup(); await prepared(s)
  s.flow.program.current = programFixture(42, {statusAprovacao:'PENDENTE_REVISAO',validoParaExecucao:true})
  s.flow.state.orcamento = null; s.flow.state.orcamentoConfirmado = false
  expect(await s.flow.runSimulation()).toBe(true)
  const payload = s.api.simulatePython.mock.calls[0][1]
  expect(payload).not.toHaveProperty('orcamento'); expect(payload).not.toHaveProperty('calibrar'); expect(payload).not.toHaveProperty('versaoPrograma')
  s.scope.stop()
 })
 it('não inventa sucesso quando o executor falha', async () => {
  const s = setup(); await prepared(s); s.api.simulatePython.mockRejectedValue(new Error('Indisponível'))
  expect(await s.flow.runSimulation()).toBe(false); expect(s.flow.simulation.result).toBeNull(); s.scope.stop()
 })
 it('não aceita resultado sem assinatura de execução', async () => {
  const s = setup(); await prepared(s); s.result.checksumPython = ''
  expect(await s.flow.runSimulation()).toBe(false); expect(s.flow.simulation.result).toBeNull(); s.scope.stop()
 })
})
