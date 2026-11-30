import { describe, it, expect } from 'vitest'
import { createSSRApp } from 'vue'
import { renderToString } from '@vue/server-renderer'
import CampaignProgramReview from './CampaignProgramReview.vue'
import { programFixture } from '@/services/campaignLifecycleTestFixtures'

describe('Avaliação técnica opcional', () => {


  it('shows the executable source, declared premises, status and server reviewer', async () => {
    const html = await renderToString(createSSRApp(CampaignProgramReview, { model: {current:programFixture(42,{aprovadoPor:'Revisor real'}),history:[],changed:false},editable:true }))
    expect(html).toContain('def calcular_comissao'); expect(html).toContain('Taxa fixa'); expect(html).toContain('Revisor real'); expect(html).toContain('Aprovado na avaliação técnica')
  })
  it('permite avaliar um programa íntegro ainda pendente de revisão', async () => {
    const html = await renderToString(createSSRApp(CampaignProgramReview, {model:{current:programFixture(42,{statusAprovacao:'PENDENTE_REVISAO',validoParaExecucao:true}),history:[]},editable:true}))
    expect(html).toContain('Aguardando revisão')
    expect(html).toMatch(/<button[^>]*(?<!disabled)>Aprovar este programa<\/button>/)
    expect(html).not.toMatch(/<button[^>]*disabled[^>]*>Aprovar este programa/)
  })
  it('provides consultation without approval buttons for other profiles', async () => {
    const html = await renderToString(createSSRApp(CampaignProgramReview, {model:{current:programFixture(),history:[]},editable:false}))
    expect(html).not.toContain('Aprovar este programa'); expect(html).toContain('readonly'); expect(html).toContain('Copiar código')
  })
  it('permite preparar dados a negócios sem oferecer edição ou aprovação do programa', async () => {
    const html = await renderToString(createSSRApp(CampaignProgramReview, { model: {current:programFixture(),history:[]}, editable:false, canPrepare:true, needsPreparation:true }))
    expect(html).toContain('Validar dados e preparar revisão')
    expect(html).not.toContain('Salvar nova revisão'); expect(html).not.toContain('Aprovar este programa')
    expect(html).toContain('bg-brand-dark-hover'); expect(html).toContain('text-brand')
    const technical = await renderToString(createSSRApp(CampaignProgramReview, { model: {current:programFixture(),history:[]}, editable:true, needsPreparation:true }))
    expect(technical).not.toContain('Validar dados e preparar revisão')
    expect(technical).toContain('Após a correção por negócios')
    expect(technical).toContain('readonly')
  })

})
