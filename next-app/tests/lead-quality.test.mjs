import { test } from 'node:test'
import assert from 'node:assert/strict'
import { classify } from '../lib/engine/signals.mjs'

// Hand-labelled fixtures, not a statistical estimate of production accuracy.
// Alerts start at 70. Negative cases must stay out of the buyer queue (45+).
const buyers = [
  ['direct request','CRM','We need a CRM for our five-person agency this week. Any recommendations?'],
  ['switching budget','CRM','We are switching from our CRM because the bill doubled. We have a budget of $80 a month. Any alternatives?'],
  ['first person payment','invoicing','I would pay $30/month for invoicing that handles partial refunds. Can anyone recommend a tool?'],
  ['current vendor','HubSpot','We pay $800/month for HubSpot. Looking for a cheaper replacement before renewal. What do you use?'],
  ['colloquial recommendation','bookkeeping','Anyone got a good bookkeeping app for a tiny shop? I need one before Friday.'],
  ['team migration','analytics','Our team is looking for an analytics tool. We are migrating from Mixpanel this week.'],
  ['explicit purchase','scheduling','I need to buy scheduling software for 12 staff. My budget is $200 a month. Any suggestions?'],
  ['contract renewal','monitoring','Our monitoring contract expires next month. We need an alternative to Datadog. Any recommendations?'],
  ['urgent supplier search','payroll','I am looking for payroll software for 20 employees ASAP. Can anyone recommend one?'],
  ['frustrated buyer','email hosting','I am tired of email hosting downtime. Can anyone recommend a reliable alternative for my business?'],
]
const negatives = [
  ['seller pitch','CRM','Looking for a CRM? Try our CRM for free today. Book a demo.'],
  ['launch','invoicing','We just launched an invoicing tool for freelancers. Sign up now for a free trial.'],
  ['founder validation','CRM','I am building a CRM. Would you pay $20 per month for this? Looking for feedback from founders.'],
  ['hypothetical survey','CRM','We are conducting a survey. How much would you pay for a CRM? We need your feedback.'],
  ['market research','payroll','I am doing market research on payroll. What do you use? I need a few interviews this week.'],
  ['seller quotation','CRM','Our customers told us “I need a CRM and would pay $50/month.” That is why we built Acme.'],
  ['affiliate promotion','CRM','I recommend this CRM to anyone looking for a new tool. Use my affiliate link for $30 off.'],
  ['tutorial','analytics','How to migrate your analytics dashboard in 5 steps. For anyone looking for alternatives to Segment.'],
  ['hiring','analytics','We are hiring an analytics engineer. We need a senior developer ASAP. Budget $120k.'],
  ['job seeker','CRM','I am looking for a job as a CRM consultant. I need a new role this week.'],
  ['resolved','CRM','I was looking for a CRM but I found a solution. Thanks for all the recommendations!'],
  ['solved edit','CRM','I need a CRM. Any recommendations? EDIT: Solved, we went with Pipedrive.'],
  ['no money','scheduling','We are looking for scheduling software but have no budget. Free only.'],
  ['negated payment','monitoring','I need a monitoring tool but I am not willing to pay for it. Any suggestions?'],
  ['off topic','CRM','We need a new coffee machine for our office this week. Our budget is $400. Any suggestions?'],
  ['repost','payroll','RT @sample: I am looking for payroll software. Can anyone recommend a tool?'],
  ['noise','CRM','I need a CRM and I would pay $60. #giveaway'],
]
function evaluate(term, text, age=1, options={}) {
  const date = new Date(Date.now() - age*86400000).toISOString()
  return classify({id:'case',source:'Reddit',title:text.slice(0,100),excerpt:text,date}, { terms:[term], ...options })
}
for (const [label,term,text] of buyers) {
  test('buyer · '+label,()=>{
    const item=evaluate(term,text)
    assert.ok(item.score>=70, 'Expected hot lead, got '+item.score+' · '+item.why)
    assert.ok(item.proof && text.includes(item.proof), 'Evidence must be verbatim')
  })
}
for (const [label,term,text] of negatives) {
  test('negative · '+label,()=>{
    const item=evaluate(term,text)
    assert.ok(item.score<45, 'Expected below 45, got '+item.score+' · '+item.why)
    if (['no money','negated payment'].includes(label)) assert.ok(!item.tags.includes('Would pay'))
  })
}
for(const [label,age,ceiling] of [['future',-1,44],['older than a week',9,69],['archive',45,19]]){
  test('freshness · '+label,()=>{
    const item=evaluate('CRM',buyers[0][2],age)
    assert.ok(item.score<=ceiling && item.scoreCeiling<=ceiling)
  })
}
test('respect phrase exclusions',()=>{
  const item=evaluate('CRM',buyers[0][2],1,{exclude:['five-person agency']})
  assert.equal(item.score,0)
})
test('reported spend is not a new budget',()=>{
  const item=evaluate('CRM','We currently pay $400/month for our CRM. This is too expensive.')
  assert.ok(!item.tags.includes('Would pay'))
})


test('posts that miss the search topic are flagged off-topic', () => {
  const recent = new Date().toISOString()
  const offTopic = classify({title:'docs-lookup agent cannot resolve renamed handbook URLs', excerpt:'docs-lookup agent cannot resolve renamed handbook URLs', date:recent},
    {terms:'child handbook', offer:'child handbook'})
  assert.equal(offTopic.offTopic, true)
  const onTopic = classify({title:'Handbook for my child', excerpt:'Does anyone have a handbook for my child starting school? I need one this week.', date:recent},
    {terms:'child handbook', offer:'child handbook'})
  assert.equal(onTopic.offTopic, false)
})
