<script setup>
import { onUnmounted, ref, watch } from 'vue'
import { useSlideContext } from '@slidev/client'

const { $nav } = useSlideContext()
const examples = [
  { id: 'first', name: 'Первый крэк', sound: 'Громкие, отчётливые хлопки, как у попкорна.' },
  { id: 'second', name: 'Второй крэк', sound: 'Если продолжить нагрев, слышен более частый и тихий треск.' },
]
const playing = ref('')
const error = ref(false)
let player

function stop() {
  player?.pause()
  player = undefined
  playing.value = ''
}

async function toggle(id) {
  const same = playing.value === id
  stop()
  if (same) return
  error.value = false
  const clip = new Audio(import.meta.env.BASE_URL + 'audio/' + id + '-crack.wav')
  player = clip
  playing.value = id
  clip.onended = () => { if (player === clip) stop() }
  try {
    await clip.play()
  } catch {
    if (player === clip) {
      stop()
      error.value = true
    }
  }
}

watch(() => $nav.value.currentSlideNo, stop)
onUnmounted(stop)
</script>

<template>
  <div class="methods examples">
    <section v-for="example in examples" :key="example.id">
      <h2>{{ example.name }}</h2>
      <p>{{ example.sound }}</p>
      <button type="button" :aria-label="(playing === example.id ? 'Остановить' : 'Послушать') + ' — ' + example.name"
        @click.stop="toggle(example.id)" @keydown.space.stop @keydown.enter.stop>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="12" fill="currentColor" />
          <path :d="playing === example.id ? 'M8 8H16V16H8Z' : 'M9 6L18 12L9 18Z'" fill="#fff1d8"/>
        </svg>
        {{ playing === example.id ? 'Остановить' : 'Послушать имитацию' }}
      </button>
    </section>
  </div>
  <div v-if="error" role="alert">Не удалось воспроизвести звук.</div>
</template>

<style scoped>
.examples button {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  padding: 5px 0;
  color: #a82620;
  font: bold 18px/1.3 Arial, sans-serif;
  cursor: pointer;
}
button svg { width: 30px; }
button:hover { color: #611914; }
button:focus-visible { outline: 2px solid currentColor; outline-offset: 4px; }
[role="alert"] { font-size: 16px; }
</style>
