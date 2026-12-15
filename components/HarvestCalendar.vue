<script setup>
const months = ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек']
const harvests = [
  { origin: 'Гватемала', place: 'Уэуэтенанго', start: 1, end: 4 },
  { origin: 'Бразилия', place: 'Серрадо', start: 5, end: 9 },
  { origin: 'Эфиопия', place: 'Иргачефф', start: 10, end: 12 },
  { origin: 'Колумбия', place: 'Уила, основной сбор', start: 10, end: 2 },
]
function inSeason(month, { start, end }) {
  return start <= end ? month >= start && month <= end : month >= start || month <= end
}
</script>

<template>
  <div class="calendar">
    <div class="months">
      <span></span>
      <span v-for="month in months" :key="month">{{ month }}</span>
    </div>
    <div v-for="crop in harvests" :key="crop.origin" class="calendar-row">
      <div>
        <b>{{ crop.origin }}</b>
        <small>{{ crop.place }}</small>
      </div>
      <div class="track" :aria-label="months[crop.start - 1] + ' — ' + months[crop.end - 1]" role="img">
        <span v-for="n in 12" :key="n" :class="{ ripe: inSeason(n, crop) }" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.calendar { margin: 30px 0 24px; }
.months, .calendar-row {
  display: grid;
  grid-template-columns: 196px repeat(12, 1fr);
  align-items: center;
}
.months { text-align: center; font-size: 17px; color: #70452c; margin-bottom: 6px; }
.calendar-row { height: 65px; line-height: 1.15; }
.calendar-row > div:first-child { grid-column: 1; }
.calendar-row small { display: block; font-size: 17px; margin-top: 3px; }
.track {
  grid-column: 2 / -1;
  display: grid;
  grid-template-columns: repeat(12, 1fr);
  gap: 2px;
}
.track span { height: 29px; background: #eed9b7; }
.track .ripe { background: #b52a25; }
</style>
