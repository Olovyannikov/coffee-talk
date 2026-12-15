<script setup>
import { computed, ref, watch } from 'vue'
import families from './flavor-wheel.json'

const props = defineProps({ step: { type: Number, default: 0 } })

// Порядок секторов в статическом SVG, начиная с цветочных нот.
// На 12 часах заканчиваются цветочные ноты и начинаются фруктовые.
const paths = families.flatMap(([family, groups]) =>
  groups.flatMap(([group, ...notes]) => notes.length
    ? notes.map(note => [family, group, note])
    : [[family, group]]))
const top = paths.findIndex(path => path[0] === 'Фрукты')
const raspberry = paths.findIndex(path => path.at(-1) === 'Малина')
const selected = ref(null)
watch(() => props.step, () => { selected.value = null })
const index = computed(() => selected.value ?? (props.step ? raspberry : -1))
const zoomed = computed(() => index.value >= 0)
const path = computed(() => {
  if (selected.value !== null) return paths[index.value] ?? []
  return paths[raspberry].slice(0, props.step + 1)
})

function toggle(event) {
  if (zoomed.value) {
    selected.value = -1
    return
  }
  if (!event.detail) {
    selected.value = raspberry
    return
  }
  const rect = event.currentTarget.getBoundingClientRect()
  const x = (event.clientX - rect.left) / rect.width - 0.5
  const y = (event.clientY - rect.top) / rect.height - 0.5
  const turns = Math.atan2(x, -y) / (Math.PI * 2)
  selected.value = (Math.floor(turns * paths.length) + top + paths.length) % paths.length
}

function move(delta) {
  selected.value = (index.value + delta + paths.length) % paths.length
}

const transform = computed(() => {
  if (!zoomed.value) return 'none'
  // Подписи на левой половине колеса уже повёрнуты на 180° в самом SVG.
  const angle = (index.value + 0.5 - top) * 360 / paths.length - 90
  const left = angle < -90 || angle > 90
  return `scale(3.25) translateX(${left ? 35.5 : -35.5}%) rotate(${(left ? 180 : 0) - angle}deg)`
})
</script>

<template>
  <div class="wheel-copy">
    В центре — группы вкусов, у края — конкретные ноты.
    <ol aria-live="polite">
      <li v-for="(label, i) in path" :key="i">{{ label }}</li>
    </ol>
    <div v-if="zoomed" class="wheel-controls" @keydown.enter.stop @keydown.space.stop>
      <button type="button" aria-label="Предыдущая нота" @click.stop="move(-1)">←</button>
      <button type="button" @click.stop="selected = -1">Всё колесо</button>
      <button type="button" aria-label="Следующая нота" @click.stop="move(1)">→</button>
    </div>
    <div v-else class="wheel-hint">Нажмите на сектор, чтобы увеличить его.</div>
  </div>
  <button type="button" class="wheel-figure" :aria-pressed="zoomed"
    :aria-label="zoomed ? 'Показать всё колесо' : 'Увеличить сектор колеса'"
    @click.stop="toggle" @keydown.esc.stop="selected = -1" @keydown.enter.stop @keydown.space.stop>
    <img src="/coffee-flavor-wheel.svg" alt="Колесо вкусов кофе. Девять групп и 85 дескрипторов"
      :style="{ transform }" draggable="false">
  </button>
</template>

<style scoped>
.wheel-copy { width: 364px; margin-top: 21px; font-size: 21px; text-wrap: pretty; }
.wheel-copy ol {
  margin: 21px 0 0;
  padding: 0;
  list-style: none;
  color: #a82620;
  font: bold 29px/1.2 Georgia, serif;
  letter-spacing: -.04em;
}
.wheel-copy ol li { margin: 0; padding: 0; line-height: 1.18; }
.wheel-copy li + li::before { content: '↳ '; font: 22px Arial, sans-serif; }
.wheel-copy li:nth-child(2) { padding-left: 12px; }
.wheel-copy li:nth-child(3) { padding-left: 24px; }
.wheel-hint, .wheel-controls {
  position: absolute;
  bottom: 56px;
  width: 345px;
  font-size: 19px;
  color: #79241e;
}
.wheel-controls { display: flex; align-items: center; gap: 12px; }
.wheel-controls button { padding: 5px 8px; font-weight: bold; cursor: pointer; }
.wheel-controls button:first-child, .wheel-controls button:last-child { font-size: 28px; }
.wheel-controls button:hover { text-decoration: underline; }
.wheel-figure {
  position: absolute;
  top: 10px;
  right: 20px;
  width: 514px;
  height: 514px;
  overflow: hidden;
  padding: 0;
  cursor: zoom-in;
}
.wheel-figure[aria-pressed="true"] { cursor: zoom-out; border-radius: 50%; }
.wheel-figure img { display: block; width: 100%; height: 100%; pointer-events: none; }
button:focus-visible { outline: 2px solid #79241e; outline-offset: 3px; }
</style>
