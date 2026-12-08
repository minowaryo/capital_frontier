import type { EventId, NewsItem } from '../engine/types.ts'
import { omenImage } from './omenImages.ts'
import { Badge, OmenThumb, type BadgeTone } from './parts.tsx'
import styles from './ui.module.css'

// Partial so new kinds from the engine fall back to a neutral badge instead of breaking the build.
const TAG: Partial<Record<NewsItem['kind'], { label: string; tone: BadgeTone }>> = {
  omen: { label: '前兆', tone: 'omen' },
  followup: { label: '続報', tone: 'neutral' },
  result: { label: '結末', tone: 'result' },
  economy: { label: '景気', tone: 'neutral' },
  trend: { label: '時代', tone: 'accent' },
  shift: { label: '時代の転換', tone: 'accent' },
  rumor: { label: '噂', tone: 'neutral' },
  personal: { label: '人生', tone: 'neutral' },
  land: { label: 'ほかの土地', tone: 'accent' },
}

const FALLBACK = { label: 'ニュース', tone: 'neutral' as BadgeTone }

/**
 * This turn's headlines (ui-guidelines §4 NewsItem). `yearsLeft` maps pending events to the
 * years until their result, shown on the right of omens and follow-ups (from pendingEvents()).
 */
export function NewsList({ news, yearsLeft = {} }: { news: NewsItem[]; yearsLeft?: Partial<Record<EventId, number>> }) {
  if (news.length === 0) return <p className={styles.muted}>目立ったニュースはない。</p>
  return (
    <ul className={styles.newsList}>
      {news.map((item, i) => (
        <li
          key={i}
          className={`${styles.newsItem} ${item.kind === 'omen' ? styles.newsOmen : ''} ${item.kind === 'omen' && omenImage(item.eventId) ? styles.newsPic : ''}`}
        >
          {item.kind === 'omen' ? <OmenThumb image={omenImage(item.eventId)} /> : null}
          <Badge tone={(TAG[item.kind] ?? FALLBACK).tone}>{(TAG[item.kind] ?? FALLBACK).label}</Badge>
          <span className={styles.newsText}>
            {item.kind === 'result' ? (
              <>
                <strong className={item.tone === 'up' ? styles.up : item.tone === 'down' ? styles.down : ''}>
                  {item.tone === 'up' ? '▲ ' : item.tone === 'down' ? '▼ ' : ''}
                  {item.text}
                </strong>
                <span className={styles.newsSub}>
                  {item.yearsAgo}年前の前兆「{item.omenText}」の結末
                </span>
              </>
            ) : item.kind === 'followup' || item.kind === 'rumor' ? (
              <>
                {item.text}
                <span className={styles.newsSub}>
                  「{item.omenText}」の{item.kind === 'rumor' ? '噂（外れることもある）' : '続報'}
                </span>
              </>
            ) : (
              item.text
            )}
          </span>
          {(item.kind === 'omen' || item.kind === 'followup' || item.kind === 'rumor') && item.eventId && yearsLeft[item.eventId] !== undefined ? (
            <span className={styles.countdown}>あと{yearsLeft[item.eventId]}年</span>
          ) : (
            <span />
          )}
        </li>
      ))}
    </ul>
  )
}
