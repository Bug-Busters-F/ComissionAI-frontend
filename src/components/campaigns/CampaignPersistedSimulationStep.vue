<template>
  <div class="space-y-6">
    <p v-for="(warning, index) in visibleWarnings" :key="index" class="rounded-xl bg-warning-bg p-3 text-sm text-warning-text">{{ userFacingText(warning) }}</p>
    <p v-if="simulation.pageError" role="alert" class="rounded-xl bg-danger-bg p-4 text-sm text-danger-dark">{{ userFacingText(simulation.pageError) }}</p>

    <CampaignSimulationStep
      :form="form"
      :simulation="simulation"
      :server-pagination="pagination"
      :show-decision-actions="false"
      @select-competence="$emit('select-competence', $event)"
      @refresh-competences="$emit('refresh-competences')"
      @run-simulation="$emit('run-simulation')"
      @accept-simulation="$emit('accept-simulation')"
      @change-page="$emit('change-page', $event)"
      @change-page-size="$emit('change-page-size', $event)"
      @back-to-rules="$emit('back-to-rules')"
    >
      <template #add-bases><button v-if="canAddBases" type="button" class="focus-ring mt-3 w-fit rounded-full border border-sage-border px-4 py-2 text-xs font-bold text-brand-dark" :disabled="simulation.isRunning" @click="basesOpen = true">Adicionar bases</button></template>
      <template #after-results><slot name="after-results" /></template>
    </CampaignSimulationStep>
    <CampaignLifecycleDialog :open="basesOpen" title="Adicionar bases" confirm-label="Concluir" :busy="basesBusy" @cancel="closeBases" @confirm="closeBases">
      <CampaignBasesSection v-if="basesOpen" :campanha-id="form.id" :competencia="simulation.selectedCompetencia" @busy-change="basesBusy = $event" @base-associated="$emit('refresh-competences')" @base-uploaded="$emit('refresh-competences')" />
    </CampaignLifecycleDialog>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useSafeAuthStore } from '@/stores/authStore'
import CampaignLifecycleDialog from './CampaignLifecycleDialog.vue'
import { userFacingText, isInformationalSimulationNotice } from '@/services/userFacingText'
import CampaignSimulationStep from '@/components/common/CampaignSimulationStep.vue'
import CampaignBasesSection from '@/components/campaigns/CampaignBasesSection.vue'
import { persistedSimulationPagination } from '@/services/campaignPersistedSimulation'

const props = defineProps({
  form: { type: Object, required: true },
  simulation: { type: Object, required: true }
})

defineEmits([
  'select-competence',
  'refresh-competences',
  'run-simulation',
  'accept-simulation',
  'change-page',
  'change-page-size',
  'back-to-rules'
])

const auth = useSafeAuthStore()
const canAddBases = computed(() => auth.canUploadBases || auth.currentUser?.papel === 'ANALISTA_NEGOCIOS')
const basesOpen = ref(false), basesBusy = ref(false)
function closeBases() { if (!basesBusy.value) basesOpen.value = false }
const visibleWarnings = computed(() =>
  (props.simulation.result?.avisosGerais || []).filter((warning) => !isInformationalSimulationNotice(warning))
)
const pagination = computed(() => persistedSimulationPagination(props.simulation))
</script>
