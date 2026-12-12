import { test } from 'node:test'
import assert from 'node:assert/strict'
import { rankEvidence } from '../lib/engine/grounding.mjs'

test('drops phrases nobody uses and ranks subreddits by real matches', () => {
  const hits = {
    'bedtime routine chart': [{subreddit:'Parenting'},{subreddit:'Parenting'},{subreddit:'toddlers'}],
    'child handbook': [],
    'toddler tantrums help': [{subreddit:'toddlers'},{subreddit:'toddlers'},{subreddit:'Parenting'},{subreddit:'u_spam'},{subreddit:'acnh'}]
  }
  const result = rankEvidence(hits, ['Mommit','toddlers','Parenting'])
  assert.deepEqual(result.keywords.map(k=>k.phrase), ['toddler tantrums help','bedtime routine chart'])
  assert.equal(result.keywords[0].posts, 5)
  assert.deepEqual(result.dropped, ['child handbook'])
  // Evidence first (most matches, ties keep suggestion order), unseen suggestions after.
  assert.deepEqual(result.subreddits, ['toddlers','Parenting','Mommit'])
})

test('keeps suggestions when Reddit could not be checked', () => {
  const result = rankEvidence({}, ['Parenting'], ['bedtime routine'])
  assert.deepEqual(result.keywords.map(k=>k.phrase), ['bedtime routine'])
  assert.equal(result.keywords[0].posts, undefined)
  assert.deepEqual(result.subreddits, ['Parenting'])
})
