<template>
  <svg viewBox="0 -11 840 219" role="img" aria-label="Слева высокий бурбон, справа компактная катурра с более короткими междоузлиями. Схема без масштаба.">
    <path d="M55 199H785" stroke="#ad7445" stroke-width="2"/>
    <g v-for="(height, tree) in [36, 22]" :key="tree" :transform="'translate(' + (200 + 440 * tree) + ' 198)'">
      <path :d="'M0 0 V' + (-5 * height)" stroke="#654124" stroke-width="6" />
      <g v-for="tier in 5" :key="tier" :transform="'translate(0 ' + (-height * tier) + ') scale(' + (1.15 - tier * 0.145) + ' 1)'">
        <g v-for="side in [-1, 1]" :key="side" :transform="'scale(' + side + ' 1)'">
          <path d="M0 0 Q57 -10 133 7" stroke="#435332" stroke-width="4" fill="none" />
          <path d="M11 -1Q35 -32 85 -12Q48 6 11 -1M70 -2Q131 -20 166 15Q128 24 70 -2" :fill="tier % 2 ? '#24543e' : '#56743a'"/>
          <g v-if="tier < 5" fill="#bd2927">
            <circle cx="23" cy="5" r="7"/><circle cx="40" cy="4" r="7"/><circle cx="56" cy="6" r="7"/>
          </g>
        </g>
      </g>
    </g>
  </svg>
</template>
