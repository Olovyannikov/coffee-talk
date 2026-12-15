<script setup>
const berries = [
  { x: 113, y: 138, color: '#728d3e' },
  { x: 270, y: 158, color: '#bb242a' },
  { x: 417, y: 131, color: '#f39935' },
  { x: 570, y: 152, color: '#bb242a' },
  { x: 733, y: 128, color: '#728d3e' },
]
</script>

<template>
  <svg viewBox="-5 -3 870 262" role="img" aria-label="На ветке пять ягод. Первая и пятая зелёные, вторая и четвёртая красные, третья оранжевая.">
    <path d="M5 53 Q390 97 855 40" stroke="#57361b" stroke-width="9" stroke-linecap="round" fill="none"/>
    <g fill="#205441">
      <path d="M160 66 Q88 -15 7 15 Q66 76 160 66 M254 67 Q292 -13 395 10 Q337 75 254 67"/>
      <path d="M482 70 Q454 11 362 17 Q408 78 482 70 M607 65 Q694 -19 780 16 Q710 75 607 65"/>
    </g>
    <g v-for="(berry, i) in berries" :key="i" :transform="'translate(' + berry.x + ' 0)'">
      <path :d="'M0 ' + berry.y + ' L18 ' + [64,69,71,66,53][i]" stroke="#405431" stroke-width="7" />
      <ellipse :cy="berry.y" rx="45" ry="51" :fill="berry.color"/>
      <path :d="'M-26 ' + (berry.y - 6) + ' q4 -17 18 -22'" fill="none" stroke="#ffedbe" stroke-width="7" stroke-linecap="round"/>
      <text y="239" text-anchor="middle" fill="#281d19" font-family="Georgia, serif" font-size="24">{{ i + 1 }}</text>
    </g>
  </svg>
</template>
