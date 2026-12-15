<script setup>
// USDA, Coffee: World Markets and Trade, July 2026, p. 8.
// Bean Exports, 2025/26, thousand 60 kg bags.
const exporters = [
  ['Бразилия', 34000],
  ['Вьетнам', 25100],
  ['Колумбия', 11700],
  ['Индонезия', 7844],
  ['Эфиопия', 6940],
  ['Уганда', 6700],
]
const maximum = Math.max(...exporters.map(([, volume]) => volume))
const millions = new Intl.NumberFormat('ru-RU', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
})
</script>

<template>
  <div class="exports-chart">
    <div v-for="[country, volume] in exporters" :key="country" class="country">
      <span>{{ country }}</span>
      <span class="bar" :style="{ width: (100 * volume / maximum) + '%' }" />
      <strong>{{ millions.format(volume / 1000) }}</strong>
    </div>
  </div>
</template>

<style scoped>
.exports-chart {
  display: grid;
  gap: 12px;
  margin-top: 32px;
}
.country {
  display: grid;
  grid-template-columns: 152px 1fr 70px;
  align-items: center;
  font-size: 24px;
  line-height: 1.3;
}
.bar {
  height: 22px;
  background: #697942;
}
.country:first-child .bar { background: #c62828; }
.country strong {
  text-align: right;
  font-variant-numeric: tabular-nums;
}
</style>
