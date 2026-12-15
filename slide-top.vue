<template>
  <div class="page-number"><SlideCurrentNo /> / <SlidesTotal /></div>
</template>

<style scoped>
.page-number {
  position: absolute;
  right: 23px;
  bottom: 13px;
  z-index: 1;
  pointer-events: none;
  color: #604032;
  font: 16px/1.2 Georgia, serif;
  font-variant-numeric: lining-nums tabular-nums;
}
</style>
