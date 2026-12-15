<script setup>
defineProps({
  stage: { type: String, default: 'natural' },
  labels: Boolean,
})
</script>

<template>
  <svg :viewBox="labels ? '0 0 320 314' : '0 0 300 314'" aria-hidden="true">
    <g transform="translate(150 157)">
      <template v-if="stage === 'natural'">
        <ellipse rx="140" ry="151" fill="#c62828"/>
        <ellipse rx="126" ry="137" fill="#ff9963"/>
      </template>
      <g v-for="side in [-1, 1]" :key="side" :transform="'scale(' + side + ' 1)'">
        <path v-if="stage !== 'washed'" fill="#ffc030" d="M1 -111 C138 -120 142 122 1 112Z"/>
        <path fill="#ffe5a0" stroke="#ad7333" stroke-width="2" d="M6 -94 C117 -105 117 103 6 94Z"/>
        <path fill="#667a45" d="M15 -79 C95 -83 101 86 15 79Z"/>
        <path fill="#99a45f" d="M15 -79 Q66 -50 15 79Z"/>
      </g>
    </g>
    <g v-if="labels" fill="#281d19">
      <path d="M216 32H320 M237 84L264 94H320 M248 136L280 157H320 M229 188L273 220H320 M187 216L257 282H320" fill="none" stroke="#503320" stroke-width="1.7"/>
      <circle cx="216" cy="32" r="4"/>
      <circle cx="237" cy="84" r="4"/>
      <circle cx="248" cy="136" r="4"/>
      <circle cx="229" cy="188" r="4"/>
      <circle cx="187" cy="216" r="4"/>
    </g>
  </svg>
</template>
