<template>
  <div class="event-overview-layout">
    <!--
      イベント管理の概要タブの配置（#2549）。
      md 以上: 左にカードと操作ボタン、右に設定内容を並べる 2 カラム。
      md 未満: カード → 操作ボタン → 設定内容の順で縦 1 列。
    -->
    <div class="event-overview-layout__card">
      <slot name="card" />
    </div>
    <div class="event-overview-layout__actions">
      <slot name="actions" />
    </div>
    <div class="event-overview-layout__summary">
      <slot name="summary" />
    </div>
  </div>
</template>

<style scoped>
.event-overview-layout {
  display: grid;
  grid-template-areas:
    'card'
    'actions'
    'summary';
  grid-template-columns: minmax(0, 1fr);
  gap: 1.5rem;
  padding-block: 0.75rem;
}

.event-overview-layout__card {
  grid-area: card;
}

.event-overview-layout__actions {
  grid-area: actions;
}

.event-overview-layout__summary {
  grid-area: summary;
  min-width: 0;
}

/* 1 列のとき、カードと操作ボタンが横に広がりすぎないよう幅を抑えて中央に置く */
@media (max-width: 959px) {
  .event-overview-layout__card,
  .event-overview-layout__actions {
    justify-self: center;
    width: 100%;
    max-width: 26rem;
  }
}

@media (min-width: 960px) {
  .event-overview-layout {
    grid-template-areas:
      'card summary'
      'actions summary';
    grid-template-columns: 22.5rem minmax(0, 1fr);
    grid-template-rows: auto 1fr;
    column-gap: 2rem;
    align-items: start;
  }
}
</style>
