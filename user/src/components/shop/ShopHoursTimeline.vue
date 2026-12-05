<script setup lang="ts">
import { getShopHoursTimelineRange, type ShopWeeklyHours } from '@shokujii/common/utils/shopProfile.js'

/**
 * 店舗ページの営業時間（#963）。曜日ごとに営業している時間帯を横向きのバーで見せ、今日の曜日を目立たせる。
 * 幅が広いときはバーと時刻を横に並べ、狭いときはバーの下に時刻を置く。
 */
const props = defineProps<{
  weeklyHours: ShopWeeklyHours[]
  /** 今日の曜日（0: 日曜〜6: 土曜） */
  todayDayOfWeek: number
}>()

const MILLIS_PER_HOUR = 60 * 60 * 1000

const timeline = computed(() => {
  const { startHour, endHour } = getShopHoursTimelineRange(props.weeklyHours)
  const span = endHour - startHour
  const toPercent = (hour: number): number => ((hour - startHour) / span) * 100
  // 目盛りは 12 時間以内なら 2 時間おき、それより長いと 3 時間おき
  const step = span <= 12 ? 2 : 3
  const ticks: { hour: number; label: number; left: number }[] = []
  for (let hour = Math.ceil(startHour / step) * step; hour <= endHour; hour += step) {
    ticks.push({ hour, label: hour % 24, left: toPercent(hour) })
  }
  const rows = props.weeklyHours.map((day) => ({
    ...day,
    isToday: day.dayOfWeek === props.todayDayOfWeek,
    bars: day.slots.map((slot) => {
      const left = toPercent(slot.start / MILLIS_PER_HOUR)
      return { key: slot.start, left, width: toPercent(slot.end / MILLIS_PER_HOUR) - left }
    }),
  }))
  return { ticks, rows }
})
</script>

<template>
  <div class="hours-timeline">
    <div class="hours-timeline__row hours-timeline__row--axis" aria-hidden="true">
      <span />
      <div class="hours-timeline__body">
        <div class="hours-timeline__axis">
          <span
            v-for="tick in timeline.ticks"
            :key="tick.hour"
            class="hours-timeline__tick"
            :style="{ insetInlineStart: `${tick.left}%` }"
          >
            {{ tick.label }}
          </span>
        </div>
      </div>
    </div>
    <ol class="hours-timeline__rows">
      <li
        v-for="(day, index) in timeline.rows"
        :key="day.dayOfWeek"
        class="hours-timeline__row"
        :class="{ 'is-today': day.isToday, 'is-closed': day.bars.length === 0 }"
        :style="{ '--row-index': index }"
      >
        <span class="hours-timeline__day" :title="day.isToday ? $t('shop_page.hours_today') : undefined">
          {{ $t(`day_of_week_short[${day.dayOfWeek}]`) }}
        </span>
        <div class="hours-timeline__body">
          <div class="hours-timeline__track" aria-hidden="true">
            <span
              v-for="tick in timeline.ticks"
              :key="tick.hour"
              class="hours-timeline__grid"
              :style="{ insetInlineStart: `${tick.left}%` }"
            />
            <span
              v-for="bar in day.bars"
              :key="bar.key"
              class="hours-timeline__bar"
              :style="{ insetInlineStart: `${bar.left}%`, inlineSize: `${bar.width}%` }"
            />
          </div>
          <span class="hours-timeline__text">
            {{ day.ranges.length > 0 ? day.ranges.join(' / ') : $t('shop_page.closed_day') }}
          </span>
        </div>
      </li>
    </ol>
  </div>
</template>

<style lang="scss" scoped>
.hours-timeline {
  container-type: inline-size;
}

.hours-timeline__rows {
  padding: 0;
  margin: 0;
  list-style: none;
}

.hours-timeline__row {
  display: grid;
  align-items: center;
  border-radius: 10px;
  column-gap: 12px;
  grid-template-columns: 1.75rem 1fr;
  padding-block: 6px;
  padding-inline: 8px;
}

.hours-timeline__row--axis {
  padding-block: 0 2px;
}

.hours-timeline__body {
  display: grid;
  align-items: center;
  gap: 4px 16px;
  grid-template-columns: 1fr;
}

/* 幅に余裕があるときはバーと時刻を横に並べる */
@container (min-width: 460px) {
  .hours-timeline__body {
    grid-template-columns: 1fr 14rem;
  }
}

.hours-timeline__day {
  display: grid;
  border-radius: 50%;
  block-size: 1.75rem;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: 0.875rem;
  font-weight: 700;
  place-items: center;
}

.hours-timeline__axis {
  position: relative;
  block-size: 1rem;
}

.hours-timeline__tick {
  position: absolute;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: 0.6875rem;
  font-variant-numeric: tabular-nums;
  line-height: 1rem;
  transform: translateX(-50%);
}

.hours-timeline__track {
  position: relative;
  overflow: hidden;
  border-radius: 999px;
  background: rgba(var(--v-theme-on-surface), 0.06);
  block-size: 10px;
}

.hours-timeline__grid {
  position: absolute;
  background: rgba(var(--v-theme-surface), 0.9);
  inline-size: 1px;
  inset-block: 0;
}

.hours-timeline__bar {
  position: absolute;
  border-radius: 999px;
  animation: hours-timeline-grow 520ms cubic-bezier(0.22, 1, 0.36, 1) both;
  animation-delay: calc(var(--row-index) * 45ms);
  background: rgba(var(--v-theme-primary), 0.45);
  inset-block: 0;
  transform-origin: left center;
}

.hours-timeline__text {
  font-size: 0.875rem;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

/* 今日: 行を淡く色付けし、曜日を塗りつぶした丸にしてバーを濃くする */
.is-today {
  background: rgba(var(--v-theme-primary), 0.07);

  .hours-timeline__day {
    background: rgb(var(--v-theme-primary));
    color: rgb(var(--v-theme-on-primary));
  }

  .hours-timeline__bar {
    background: rgb(var(--v-theme-primary));
  }

  .hours-timeline__text {
    font-weight: 700;
  }
}

/* 定休日: 斜線のトラックと薄い文字 */
.is-closed {
  .hours-timeline__track {
    background: repeating-linear-gradient(
      -45deg,
      rgba(var(--v-theme-on-surface), 0.08) 0 4px,
      rgba(var(--v-theme-on-surface), 0.02) 4px 8px
    );
  }

  .hours-timeline__day,
  .hours-timeline__text {
    color: rgba(var(--v-theme-on-surface), var(--v-disabled-opacity));
  }
}

@keyframes hours-timeline-grow {
  from {
    opacity: 0;
    transform: scaleX(0);
  }
}

@media (prefers-reduced-motion: reduce) {
  .hours-timeline__bar {
    animation: none;
  }
}
</style>
