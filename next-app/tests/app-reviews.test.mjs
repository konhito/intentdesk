import { test } from 'node:test'
import assert from 'node:assert/strict'
import { reviewsFrom } from '../lib/engine/appstore.mjs'
import { classify } from '../lib/engine/signals.mjs'

const now = Date.parse('2026-12-12T00:00:00Z')
const app = {trackId:1, trackName:'Good Inside: Parenting', trackViewUrl:'https://apps.apple.com/app/id1'}
const entry = (id,rating,title,content,date) => ({id:{label:String(id)}, author:{name:{label:'mom'+id}},
  'im:rating':{label:String(rating)}, title:{label:title}, content:{label:content}, updated:{label:date}})

test('keeps recent complaints and wishes, drops happy and old reviews', () => {
  const feed = {feed:{entry:[
    entry(1,2,'Too expensive','I wish the sleep plans covered toddlers. $15 a month is too much.','2026-12-01T10:00:00-07:00'),
    entry(2,5,'Love it','Great app, thank you!','2026-12-02T10:00:00-07:00'),
    entry(3,5,'Almost perfect','Please add a potty training guide.','2026-12-03T10:00:00-07:00'),
    entry(4,1,'Old','Crashes all the time.','2026-03-01T10:00:00-07:00')
  ]}}
  const rows = reviewsFrom(app, feed, now)
  assert.deepEqual(rows.map(r=>r.id), ['appreview-1-1','appreview-1-3'])
  assert.equal(rows[0].source, 'App Reviews')
  assert.equal(rows[0].author, 'Good Inside: Parenting · 2★')
  assert.equal(rows[0].link, app.trackViewUrl)
  assert.equal(rows[0].topicMatch, true)
})

test('a review of a matching app is on topic even without the search words', () => {
  const [row] = reviewsFrom(app, {feed:{entry:[entry(1,2,'Meh','I wish it had more help for my picky eater.','2026-12-10T10:00:00Z')]}}, now)
  const scored = classify({...row, excerpt:row.text}, {terms:'toddler parenting'})
  assert.equal(scored.offTopic, false)
})
