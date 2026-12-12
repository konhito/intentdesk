import { test } from 'node:test'
import assert from 'node:assert/strict'
import { decodeEntities, profileFromHtml } from '../lib/engine/website.mjs'

test('decodes hex, decimal and named character references', () => {
  assert.equal(decodeEntities('the world&#x27;s most sacred flowers'), "the world's most sacred flowers")
  assert.equal(decodeEntities('nature&#39;s &quot;wisdom&quot; &amp; bees'), 'nature\'s "wisdom" & bees')
  assert.equal(decodeEntities('pollination &amp; rural livelihoods'), 'pollination & rural livelihoods')
  assert.equal(decodeEntities('Tom&rsquo;s caf&#233; &mdash; open'), 'Tom’s café — open')
})

test('decodes once, keeps unknown or invalid codes as written', () => {
  assert.equal(decodeEntities('&amp;#x27;'), '&#x27;')
  assert.equal(decodeEntities('&bogus; &#xD800; &#0;'), '&bogus; &#xD800; &#0;')
  assert.equal(decodeEntities('AT&T and R&D'), 'AT&T and R&D')
})

test('website profile text comes out decoded', () => {
  const html = '<html><head><title>Sacred Flowers</title><meta name="description" content="A journey through the world&#x27;s flowers &amp; pollinators"></head><body><h1>Guardians of flowers</h1><p>Protecting pollinators for gardeners and farmers.</p></body></html>'
  const profile = profileFromHtml(html)
  assert.equal(profile.offer, "A journey through the world's flowers & pollinators")
  assert.ok(!/&#x27;|&amp;/.test(profile.copy))
})
