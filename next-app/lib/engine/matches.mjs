// One conversation per thread, even when several comments match.
export function bestMatches(items, days, limit, now = Date.now()) {
  const threads = new Map()
  for (const item of items) {
    const age = now - Date.parse(item.date)
    if (!(age >= 0 && age < days * 86400000 && item.score >= 45) ||
        item.offTopic || item.tags?.includes('Objection')) continue
    const key = (item.source || 'HN') + ':' + (item.threadId || item.id)
    const previous = threads.get(key)
    if (!previous || item.score > previous.score ||
        (item.score === previous.score && item.date > previous.date)) threads.set(key, item)
  }
  return [...threads.values()].sort((a,b) => b.score - a.score || b.date.localeCompare(a.date)).slice(0,limit)
}
