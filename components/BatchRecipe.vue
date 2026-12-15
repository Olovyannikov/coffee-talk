<script setup>
import { computed, ref } from 'vue'

const dose = ref(60)
const water = ref(1020)
const number = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 })
const field = ref('dose')
const valid = computed(() => Number.isFinite(dose.value) && dose.value > 0 && Number.isFinite(water.value) && water.value > 0)

function update(source, e) {
  field.value = source
  const n = e.target.valueAsNumber
  const next = Number.isFinite(n) && n > 0 ? n : null
  if (source === 'dose') {
    dose.value = n
    water.value = next === null ? null : next * 17
  } else {
    water.value = n
    dose.value = next === null ? null : next / 17
  }
}
function display(source, n) {
  if (!Number.isFinite(n)) return ''
  return source === field.value ? n : Math.round(n * 10) / 10
}
</script>

<template>
  <div class="batch-inputs" @click.stop>
    <label>Молотый кофе, г
      <input type="number" inputmode="decimal" min="0.1" step="any" :value="display('dose', dose)" @input="update('dose', $event)" @keydown.stop>
    </label>
    <span aria-hidden="true">× 17 =</span>
    <label>Вода, г
      <input type="number" inputmode="decimal" min="0.1" step="any" :value="display('water', water)" @input="update('water', $event)" @keydown.stop>
    </label>
  </div>
  <div class="processing-note" aria-live="polite">
    <template v-if="!valid">Введите массу больше нуля.</template>
    <template v-else-if="field === 'water'">Для {{ number.format(water) }} г воды возьмите {{ number.format(dose) }} г кофе.</template>
    <template v-else>Измените дозу или введите массу воды из программы кофеварки.</template>
  </div>
</template>

<style scoped>
.batch-inputs { display: flex; align-items: flex-end; gap: 30px; margin-top: 56px; }
.batch-inputs input {
  display: block;
  width: 276px;
  margin-top: 10px;
  border-bottom: 3px solid #a82620;
  background: transparent;
  color: #a82620;
  font: bold 60px/1.3 Georgia, serif;
}
.batch-inputs input:focus-visible { outline: 2px solid #a82620; outline-offset: 4px; }
.batch-inputs span { font: bold 44px/1.8 Georgia, serif; }
</style>
