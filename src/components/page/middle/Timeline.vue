<script setup lang="ts">
import type { YearPostGroup } from '@/types/post'
import cfg from 'blog.config'
import { computed, ref } from 'vue'

const props = defineProps<{
  /** 按年份分组的文章 */
  groups: YearPostGroup[]
  /** 站点 base 前缀,如 '/astro' */
  base: string
}>()

interface YearActivity {
  year: number
  total: number
  months: number[]
}

const activeYear = ref<number | null>(null)

// 年份降序 + 组内按发布日期降序
const sortedGroups = computed<YearPostGroup[]>(() =>
  props.groups
    .toSorted((a, b) => b.year - a.year)
    .map(group => ({
      ...group,
      posts: group.posts.toSorted((a, b) => +new Date(b.date) - +new Date(a.date)),
    })),
)

// 每年 12 个月发文矩阵
const yearActivities = computed<YearActivity[]>(() =>
  sortedGroups.value.map((group) => {
    const months = Array.from<number>({ length: 12 }).fill(0)
    for (const post of group.posts) {
      const m = new Date(post.date).getMonth()
      if (m >= 0 && m < 12)
        months[m] += 1
    }
    return {
      year: group.year,
      total: group.posts.length,
      months,
    }
  }),
)

const maxYearTotal = computed(() =>
  Math.max(1, ...yearActivities.value.map(item => item.total)),
)

// 受活跃度面板筛选后的时间线分组
const visibleGroups = computed<YearPostGroup[]>(() => {
  if (activeYear.value === null)
    return sortedGroups.value
  return sortedGroups.value.filter(g => g.year === activeYear.value)
})

const totalPosts = computed(() =>
  sortedGroups.value.reduce((sum, g) => sum + g.posts.length, 0),
)

const yearSpanText = computed(() => {
  const groups = sortedGroups.value
  if (groups.length === 0)
    return ''
  if (groups.length === 1)
    return `${groups[0].year}`
  return `${groups[groups.length - 1].year} – ${groups[0].year}`
})

function toggleYearFilter(year: number) {
  activeYear.value = activeYear.value === year ? null : year
}

function formatMonthDay(iso: string) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime()))
    return iso
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${month}-${day}`
}

function formatCount(count: number) {
  return cfg.WebsiteSettings.text.archiveCount.replace('{count}', String(count))
}

function formatReadingTime(minutes: number) {
  return cfg.WebsiteSettings.text.readingTime.replace('{minutes}', String(minutes))
}

function monthHeatLevel(count: number) {
  if (count <= 0)
    return 0
  if (count === 1)
    return 1
  if (count === 2)
    return 2
  return 3
}
</script>

<template>
  <div v-if="sortedGroups.length === 0" class="timeline-empty">
    {{ cfg.WebsiteSettings.text.emptyPosts }}
  </div>

  <div v-else class="timeline">
    <!-- 顶部写作活跃度面板：12 月色阶矩阵 + 年度柱条联动筛选 -->
    <section class="activity-board" aria-label="写作活跃度">
      <div class="activity-board__head">
        <div>
          <h2 class="activity-board__title">
            写作活跃度
          </h2>
          <p class="activity-board__sub">
            <span>共 {{ formatCount(totalPosts) }}</span>
            <template v-if="yearSpanText">
              <span class="activity-board__sep">·</span>
              <span>{{ yearSpanText }}</span>
            </template>
            <span class="activity-board__sep">·</span>
            <span>{{ activeYear !== null ? `已筛选 ${activeYear} 年` : '点击年份筛选下方时间线' }}</span>
          </p>
        </div>

        <button
          v-if="activeYear !== null"
          class="activity-board__reset"
          type="button"
          @click="activeYear = null"
        >
          查看全部
        </button>
      </div>

      <div class="activity-matrix">
        <div class="activity-matrix__head">
          <span class="activity-matrix__col-year">年份</span>
          <span class="activity-matrix__col-cells">
            <span v-for="m in 12" :key="m" class="activity-matrix__month">
              {{ m }}<span class="activity-matrix__month-unit">月</span>
            </span>
          </span>
          <span class="activity-matrix__col-bar">合计</span>
        </div>

        <button
          v-for="row in yearActivities"
          :key="row.year"
          class="activity-matrix__row"
          :class="{
            'is-selected': activeYear === row.year,
            'is-dimmed': activeYear !== null && activeYear !== row.year,
          }"
          type="button"
          :aria-pressed="activeYear === row.year"
          @click="toggleYearFilter(row.year)"
        >
          <span class="activity-matrix__col-year activity-matrix__year">{{ row.year }}</span>
          <span class="activity-matrix__col-cells">
            <span
              v-for="(cnt, idx) in row.months"
              :key="idx"
              class="activity-matrix__cell"
              :data-level="monthHeatLevel(cnt)"
              :title="`${row.year}年${idx + 1}月：${formatCount(cnt)}`"
            ></span>
          </span>
          <span class="activity-matrix__col-bar">
            <span class="activity-matrix__bar-track">
              <span
                class="activity-matrix__bar-fill"
                :style="{ width: `${Math.round((row.total / maxYearTotal) * 100)}%` }"
              ></span>
            </span>
            <span class="activity-matrix__total">{{ row.total }}</span>
          </span>
        </button>
      </div>
    </section>

    <!-- 微光浮卡时间轴 -->
    <section class="glow-timeline" aria-label="归档时间线">
      <div class="glow-timeline__line" aria-hidden="true"></div>

      <div
        v-for="group in visibleGroups"
        :key="group.year"
        class="glow-timeline__group"
      >
        <div class="glow-timeline__year-row">
          <span class="glow-timeline__year-orb" aria-hidden="true"></span>
          <h3 class="glow-timeline__year-text">
            {{ group.year }}
          </h3>
          <span class="glow-timeline__year-count">{{ formatCount(group.posts.length) }}</span>
        </div>

        <div class="glow-timeline__cards">
          <a
            v-for="post in group.posts"
            :key="post.slug"
            class="glow-timeline__card"
            :href="`${base}/blog/${post.slug}`"
          >
            <span class="glow-timeline__card-dot" aria-hidden="true"></span>
            <div class="glow-timeline__card-head">
              <span class="glow-timeline__card-date">{{ formatMonthDay(post.date) }}</span>
              <span v-if="post.category" class="glow-timeline__card-cat">{{ post.category }}</span>
              <span v-if="post.minutes" class="glow-timeline__card-min">{{ formatReadingTime(post.minutes) }}</span>
            </div>
            <h4 class="glow-timeline__card-title">
              {{ post.title }}
            </h4>
            <p v-if="post.description" class="glow-timeline__card-desc">
              {{ post.description }}
            </p>
          </a>
        </div>
      </div>
    </section>
  </div>
</template>

<style lang="scss" scoped>
.timeline-empty {
  padding: 2.5rem 1.5rem;
  border-radius: var(--radius-large);
  text-align: center;
  color: var(--tips-default);
  background-color: var(--background-card);
  box-shadow: var(--shadow-card);
}

.timeline {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  color: var(--text-default);
}

/* ---------- 写作活跃度面板 ---------- */
.activity-board {
  padding: 1.35rem 1.5rem;
  border-radius: var(--radius-large);
  background-color: var(--background-card);
  box-shadow: var(--shadow-card);

  @media (max-width: 640px) {
    padding: 1rem;
  }
}

.activity-board__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
  margin-bottom: 1rem;
}

.activity-board__title {
  margin: 0;
  font-size: 1.125rem;
  font-weight: 700;
  color: var(--text-default);
}

.activity-board__sub {
  margin: 0.25rem 0 0;
  font-size: 0.8125rem;
  font-variant-numeric: tabular-nums;
  color: var(--tips-default);
}

.activity-board__sep {
  margin: 0 0.35rem;
  opacity: 0.55;
}

.activity-board__reset {
  flex-shrink: 0;
  padding: 0.3rem 0.8rem;
  border: 1px solid var(--btn-border);
  border-radius: 999px;
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--text-default);
  background-color: var(--btn-bg);
  cursor: pointer;
  transition:
    color 0.22s ease,
    border-color 0.22s ease,
    background-color 0.22s ease,
    transform 0.22s cubic-bezier(0.22, 1, 0.36, 1);

  &:hover {
    color: var(--primary);
    border-color: var(--btn-border-hover);
    background-color: var(--background-card);
    transform: translateY(-1px);
  }

  &:active {
    transform: translateY(0) scale(0.985);
  }
}

.activity-matrix {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.activity-matrix__head,
.activity-matrix__row {
  display: grid;
  grid-template-columns: 3.5rem 1fr 6.5rem;
  align-items: center;
  gap: 0.75rem;

  @media (max-width: 640px) {
    grid-template-columns: 2.75rem minmax(0, 1fr) 2rem;
    gap: 0.35rem;
  }
}

.activity-matrix__head {
  padding: 0 0.5rem 0.25rem;
  font-size: 0.6875rem;
  color: var(--tips-default);

  @media (max-width: 640px) {
    padding: 0 0.35rem 0.2rem;
  }
}

.activity-matrix__col-cells {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: 0.3rem;

  @media (max-width: 640px) {
    gap: 0.16rem;
  }
}

.activity-matrix__month {
  text-align: center;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;

  @media (max-width: 640px) {
    font-size: 0.625rem;
  }
}

.activity-matrix__month-unit {
  @media (max-width: 640px) {
    display: none;
  }
}

.activity-matrix__row {
  width: 100%;
  min-height: 2.35rem;
  padding: 0.45rem 0.5rem;
  border: 1px solid transparent;
  border-radius: 0.7rem;
  text-align: left;
  color: var(--text-default);
  background-color: transparent;
  cursor: pointer;
  transition:
    border-color 0.22s ease,
    background-color 0.22s ease,
    opacity 0.22s ease,
    transform 0.22s cubic-bezier(0.22, 1, 0.36, 1);

  @media (max-width: 640px) {
    min-height: 2.5rem;
    padding: 0.4rem 0.35rem;
  }

  &:hover {
    border-color: var(--btn-border-hover);
    background-color: var(--btn-bg);
    transform: translateY(-1px);
  }

  &:active {
    transform: translateY(0) scale(0.995);
  }

  &.is-selected {
    border-color: var(--btn-active-border);
    background-color: var(--btn-active-bg);
  }

  &.is-dimmed {
    opacity: 0.45;
  }
}

.activity-matrix__year {
  font-size: 0.875rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.activity-matrix__cell {
  height: 1.15rem;
  border-radius: 0.3rem;
  background-color: var(--background-surface);

  @media (max-width: 640px) {
    height: 1rem;
    border-radius: 0.22rem;
  }

  &[data-level='1'] {
    background-color: color-mix(in srgb, var(--primary) 34%, var(--background-surface));
  }

  &[data-level='2'] {
    background-color: color-mix(in srgb, var(--primary) 64%, var(--background-surface));
  }

  &[data-level='3'] {
    background-color: var(--primary);
  }
}

.activity-matrix__col-bar {
  display: flex;
  align-items: center;
  gap: 0.45rem;
}

.activity-matrix__bar-track {
  flex: 1;
  height: 0.45rem;
  border-radius: 999px;
  overflow: hidden;
  background-color: var(--background-surface);

  @media (max-width: 640px) {
    display: none;
  }
}

.activity-matrix__bar-fill {
  display: block;
  height: 100%;
  border-radius: 999px;
  background-color: var(--primary);
  transition: width 0.3s ease;
}

.activity-matrix__total {
  flex-shrink: 0;
  min-width: 1.5rem;
  text-align: right;
  font-size: 0.8125rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: var(--primary);
}

/* ---------- 微光浮卡时间轴 ---------- */
.glow-timeline {
  position: relative;
  padding: 1.75rem 1.75rem 1.75rem 3.25rem;
  border-radius: var(--radius-large);
  background-color: var(--background-card);
  box-shadow: var(--shadow-card);

  @media (max-width: 640px) {
    padding: 1.15rem 0.9rem 1.15rem 2rem;
  }
}

.glow-timeline__line {
  position: absolute;
  top: 2.25rem;
  bottom: 2rem;
  left: 1.65rem;
  width: 2px;
  background: linear-gradient(
    to bottom,
    var(--primary) 0%,
    color-mix(in srgb, var(--primary) 45%, transparent) 65%,
    transparent 100%
  );

  @media (max-width: 640px) {
    left: 1rem;
  }
}

.glow-timeline__group + .glow-timeline__group {
  margin-top: 2rem;
}

.glow-timeline__year-row {
  position: relative;
  display: flex;
  align-items: baseline;
  gap: 0.65rem;
  margin-bottom: 1rem;
}

.glow-timeline__year-orb {
  position: absolute;
  left: calc(-1.6rem + 1px);
  top: 0.42rem;
  width: 0.85rem;
  height: 0.85rem;
  transform: translateX(-50%);
  border-radius: 50%;
  background-color: var(--primary);
  box-shadow:
    0 0 0 4px var(--background-card),
    0 0 16px color-mix(in srgb, var(--primary) 65%, transparent);

  @media (max-width: 640px) {
    left: calc(-1rem + 1px);
  }
}

.glow-timeline__year-text {
  margin: 0;
  font-size: 1.45rem;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.02em;
  color: var(--text-default);
}

.glow-timeline__year-count {
  font-size: 0.8125rem;
  font-variant-numeric: tabular-nums;
  color: var(--tips-default);
}

.glow-timeline__cards {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.glow-timeline__card {
  position: relative;
  display: block;
  padding: 0.95rem 1.1rem;
  border-radius: 0.875rem;
  color: var(--text-default);
  background-color: var(--background-surface);
  transition:
    transform 0.22s cubic-bezier(0.22, 1, 0.36, 1),
    background-color 0.22s,
    box-shadow 0.22s;

  &:nth-child(n + 4) {
    content-visibility: auto;
    contain-intrinsic-size: auto none auto 116px;
  }

  &:hover {
    color: var(--text-default);
    transform: translateY(-2px);
    background-color: color-mix(in srgb, var(--primary) 7%, var(--background-surface));
    box-shadow: var(--shadow-card);

    .glow-timeline__card-dot {
      transform: translateX(-50%) scale(1.35);
      background-color: var(--primary);
      box-shadow: 0 0 12px color-mix(in srgb, var(--primary) 70%, transparent);
    }

    .glow-timeline__card-title {
      color: var(--primary);
    }
  }
}

.glow-timeline__card-dot {
  position: absolute;
  left: calc(-1.6rem + 1px);
  top: 1.32rem;
  width: 0.5rem;
  height: 0.5rem;
  transform: translateX(-50%);
  border-radius: 50%;
  background-color: color-mix(in srgb, var(--primary) 55%, var(--background-card));
  box-shadow: 0 0 0 4px var(--background-card);
  transition:
    transform 0.22s,
    background-color 0.22s,
    box-shadow 0.22s;

  @media (max-width: 640px) {
    left: calc(-1rem + 1px);
  }
}

.glow-timeline__card-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 0.35rem;
  font-size: 0.75rem;
  font-variant-numeric: tabular-nums;
  color: var(--tips-default);
}

.glow-timeline__card-date {
  font-weight: 600;
  color: var(--primary);
}

.glow-timeline__card-cat {
  padding: 0.1rem 0.45rem;
  border-radius: 999px;
  color: var(--text-default);
  background-color: var(--background-card);
}

.glow-timeline__card-min {
  margin-left: auto;
  opacity: 0.8;
}

.glow-timeline__card-title {
  margin: 0;
  font-size: 1rem;
  font-weight: 700;
  line-height: 1.45;
  color: var(--text-default);
  transition: color 0.2s;
}

.glow-timeline__card-desc {
  margin: 0.35rem 0 0;
  font-size: 0.8125rem;
  line-height: 1.55;
  color: var(--tips-default);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
</style>
