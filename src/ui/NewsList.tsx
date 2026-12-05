import type { NewsItem } from '../engine/types.ts'
import styles from './ui.module.css'

const TAG: Record<NewsItem['kind'], string> = {
  omen: '前兆',
  followup: '続報',
  result: '結末',
  economy: '景気',
}

export function NewsList({ news }: { news: NewsItem[] }) {
  if (news.length === 0) return <p className={styles.muted}>目立ったニュースはない。</p>
  return (
    <ul className={styles.newsList}>
      {news.map((item, i) => (
        <li
          key={i}
          className={[
            styles.newsItem,
            item.kind === 'omen' ? styles.newsOmen : '',
            item.kind === 'result' ? styles.newsResult : '',
          ].join(' ')}
        >
          <span className={styles.newsTag}>{TAG[item.kind]}</span>
          {item.kind === 'result' ? (
            <>
              <span className={styles.muted}>
                {item.yearsAgo}年前の「{item.omenText}」→{' '}
              </span>
              <strong className={item.tone === 'up' ? styles.up : item.tone === 'down' ? styles.down : ''}>
                {item.text}
              </strong>
            </>
          ) : item.kind === 'followup' ? (
            <>
              {item.text}
              <span className={styles.muted}>（「{item.omenText}」の続報）</span>
            </>
          ) : (
            item.text
          )}
        </li>
      ))}
    </ul>
  )
}
