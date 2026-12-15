<script setup>
import { ref } from 'vue'

defineProps({ file: String, alt: String })
const photoBase = import.meta.env.BASE_URL + 'photos/'
const expanded = ref(false)
const missing = ref(false)
</script>

<template>
  <button
    v-if="!missing"
    type="button"
    class="farm-photo"
    :class="{ expanded }"
    :aria-expanded="expanded"
    :title="expanded ? 'Свернуть' : 'Увеличить фото'"
    @click.stop="expanded = !expanded"
    @keydown.esc.stop="expanded = false"
  >
    <img :src="photoBase + file" :alt="alt" @error="missing = true">
  </button>
</template>

<style scoped>
.farm-photo {
  display: block;
  width: 100%;
  height: 205px;
  padding: 0;
  margin-bottom: 16px;
  cursor: zoom-in;
}
.farm-photo img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.expanded {
  position: absolute;
  inset: 0;
  z-index: 2;
  height: 100%;
  background: #281d19;
  cursor: zoom-out;
}
.expanded img { object-fit: contain; }
</style>
