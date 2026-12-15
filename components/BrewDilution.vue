<script setup>
import { computed, ref } from 'vue'

const water = ref(0)
const mass = computed(() => 36 + water.value)
const strength = computed(() => (360 / mass.value).toFixed(2).replace('.', ','))
</script>

<template>
  <div class="dilution-demo">
    <div class="mix">
      <label>Добавили воды <b>{{ water }} г</b>
        <input @click.stop @keydown.stop v-model.number="water" type="range" min="0" max="252" step="9" aria-label="Добавлено воды в граммах">
      </label>
      <div class="presets">
        <button v-for="n in [0, 36, 252]" :key="n" type="button" :aria-pressed="water === n" @click.stop="water = n" @keydown.enter.stop @keydown.space.stop>{{ n === 0 ? 'Без воды' : n + ' г' }}</button>
      </div>
      <div class="result" aria-live="polite">
        <span>Крепость<strong>{{ strength }} %</strong></span>
        <span>Выход экстракции<strong>20 %</strong></span>
      </div>
    </div>
    <figure>
      <svg viewBox="0 0 260 215" aria-hidden="true">
        <ellipse cx="132" cy="199" rx="120" ry="12" fill="#d8ad77"/>
        <path d="M37 9V177Q37 194 54 194H206Q223 194 223 177V9" fill="#fff9ee" stroke="#43291e" stroke-width="6" stroke-linecap="round"/>
        <rect x="45" :y="186 - mass * 0.57" width="170" :height="mass * 0.57" rx="6" fill="#9e4c1c"/>
        <rect x="45" :y="186 - mass * 0.57" width="170" :height="mass * 0.57" rx="6" fill="#29170e" :opacity="36 / mass"/>
        <path d="M48 38H68 M48 59H61 M48 80H68 M48 101H61 M48 122H68 M48 143H61 M48 164H68" stroke="#dc9850" stroke-width="4"/>
      </svg>
      <figcaption>В чашке {{ mass }} г</figcaption>
    </figure>
  </div>
  <div class="processing-note">Вода меняет концентрацию. В напитке остаются те же 3,6 г веществ из 18 г кофе.</div>
</template>

<style scoped>
.dilution-demo { display: grid; grid-template-columns: 490px 1fr; gap: 65px; align-items: center; margin-top: 16px; }
.mix { font-size: 21px; }
.mix label b { float: right; }
.mix input { width: 100%; display: block; margin: 10px 0 4px; }
.presets { display: flex; justify-content: space-between; }
.presets button[aria-pressed="true"] { font-weight: bold; color: #a82620; }
.result { margin-top: 32px; display: grid; grid-template-columns: 1fr 1fr; }
.result strong { display: block; font: bold 46px/1.18 Georgia, serif; color: #a82620; letter-spacing: -.04em; }
figure { margin: 0; text-align: center; }
figure svg { display: block; margin: auto; width: 250px; height: 207px; }
figcaption { font-size: 20px; margin-top: 6px; }
</style>
