# Fluxo simplificado da campanha

- Proposta → interpretação/edição das regras → simulação e aceite → conferência e ativação.
- A avaliação do programa é opcional e aparece somente ao analista de código, inclusive nos detalhes. Administrador, negócios, gerente e auditor não recebem a área de código.
- Alterar regras ou o programa executável exige nova simulação. Apenas aprovar ou rejeitar a avaliação técnica não altera etapas nem invalida um resultado.
- Orçamento, alternativas de adequação e detecção de anomalias foram retirados.
- Na simulação, “Adicionar bases” fica no cartão da competência e abre o envio/vínculo em modal. As permissões de envio foram preservadas.
- Permanecem as validações de público, dados, integridade do cálculo, aceite da simulação, aprovação gerencial e fechamento de competência.

## Conferência local

A campanha “Demonstração — Comissão VERMELHO 2026” está ativa, com simulação de outubro e apuração de novembro de 2026. Nos detalhes, consulte a simulação e os resultados. Em Dados, novembro possui cálculo concluído. As bases e o roteiro reproduzível estão em `ComissionAI-backend/demo`.

Dados sintéticos, cálculos reais: R$ 5.000,00 na campanha e R$ 5.400,00 na competência. Quatro vendas recebem 5%; duas fora do público mantêm 2%.

## Integração

Utiliza os mesmos serviços de autenticação, campanhas, importação, simulação e apuração. O backend deve estar na versão deste fluxo; revisão técnica e orçamento deixaram de bloquear as operações também no servidor. Não há fallback de sucesso nem substituição por resultados demonstrativos no modo API.
