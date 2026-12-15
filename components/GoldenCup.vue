<script setup>
import { computed, ref } from 'vue'

const beverage = ref(960)
const tds = ref(1.25)
const extraction = computed(() => tds.value * beverage.value / 60)
const x = value => (value - 14) / 12 * 100 + '%'
const y = value => (value - 0.9) / 0.7 * 100 + '%'
const goldenCup = {
  left: x(18), right: `calc(100% - ${x(22)})`,
  bottom: y(1.15), top: `calc(100% - ${y(1.35)})`,
}
const percent = value => value.toFixed(2).replace('.', ',') + ' %'
function reset() {
  beverage.value = 960
  tds.value = 1.25
}
</script>

<template>
  <div class="golden-demo">
    <div class="graph" role="img"
      :aria-label="'Батч-брю. Крепость ' + percent(tds) + ', выход экстракции ' + percent(extraction)">
      <b class="vertical">TDS, %</b>
      <div class="plot">
        <div class="target" :style="goldenCup"></div>
        <span v-for="tick in [14, 18, 22, 26]" :key="tick" class="x-tick" :style="{ left: x(tick) }">{{ tick }}</span>
        <span v-for="tick in [0.9, 1.15, 1.35, 1.6]" :key="tick" class="y-tick" :style="{ bottom: y(tick) }">{{ tick.toFixed(2).replace('.', ',') }}</span>
        <span class="dot" :style="{ left: x(extraction), bottom: y(tds) }"></span>
      </div>
      <b class="horizontal">Выход экстракции, %</b>
    </div>
    <div class="measurements">
      <h2>Батч из 60 г кофе</h2>
      <label>Масса напитка <b>{{ beverage }} г</b>
        <input @click.stop @keydown.stop v-model.number="beverage" type="range" min="860" max="1020" step="5" aria-label="Масса напитка в граммах">
      </label>
      <label>Крепость (TDS) <b>{{ percent(tds) }}</b>
        <input @click.stop @keydown.stop v-model.number="tds" type="range" min="1" max="1.5" step="0.01" aria-label="Крепость в процентах">
      </label>
      <output aria-live="polite">EY {{ percent(extraction) }}</output>
      <button type="button" @click.stop="reset" @keydown.enter.stop @keydown.space.stop>Сбросить</button>
    </div>
  </div>
</template>

<style scoped>
.golden-demo { display: grid; grid-template-columns: 474px 1fr; gap: 48px; margin-top: 24px; }
.graph { position: relative; font: 17px/1.2 Arial, sans-serif; font-variant-numeric: tabular-nums; }
.plot { position: absolute; inset: 36px 12px 62px 52px; border-left: 2px solid; border-bottom: 2px solid; }
.target { position: absolute; background: #b6cb89; border: 2px solid #536e38; }
.x-tick, .y-tick { position: absolute; }
.x-tick { top: calc(100% + 9px); transform: translateX(-50%); }
.y-tick { right: calc(100% + 9px); transform: translateY(50%); }
.x-tick::before, .y-tick::before { content: ''; position: absolute; background: #281d19; }
.x-tick::before { left: 50%; top: -10px; height: 6px; width: 1px; }
.y-tick::before { right: -9px; top: 50%; height: 1px; width: 6px; }
.vertical { position: absolute; left: 51px; }
.horizontal { position: absolute; bottom: 0; left: 52px; right: 12px; text-align: center; }
.dot { position: absolute; transform: translate(-50%, 50%); width: 19px; height: 19px; background: #b72220; border-radius: 50%; border: 3px solid #fff1d8; }
.measurements { font-size: 20px; }
.golden-demo .measurements h2 { font-size: 33px; margin: 0 0 18px; }
.measurements b { float: right; }
.measurements label { display: block; margin-top: 14px; }
.measurements input { display: block; width: 100%; margin-top: 7px; }
.measurements output { display: inline-block; margin-top: 18px; color: #a82620; font: bold 32px Georgia, serif; }
.measurements button { float: right; margin-top: 22px; }
</style>
