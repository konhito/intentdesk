import {analyzeCompetitorSwitch, competitorReplyTemplate} from './competitors.mjs'

export const patterns = {
  'Seeking options': /\b(?:any (?:good )?(?:recs?|suggestions|recommendations)|in (?:the )?market for|on the hunt for|shopping (?:for|around)|evaluating|shortlisting|searching for|trying to find|seeking|looking (?:for|to buy)|recommend me|recommend (?:one|something)|what(?:['’]s| is) everyone using|(?:what|which) (?:are|do) (?:people|you|y['’]?all|folks|others)|who (?:do|are) you using|anyone (?:recommend|tried)|can (?:anybody|someone) suggest|need (?:better|new|something|recommendations)|looking for|anyone (?:using|know)|recommendations? for|recommend (?:a|an)|need (?:a|an|some|help|to find)|alternatives? (?:for|to)|any recommendations?|what (?:do you|are you)|any suggestions|is there (?:a|any)|how (?:can|do) (?:i|we)|does anyone|which tool|can (?:anyone|someone|you) recommend)\b/i,
  Switching: /\b(?:switching|switch(?:ing|ed)? (?:from|to|off|away from)|leaving|ditch(?:ing|ed)?|move (?:away|off)|(?:moving|move|migrating|migrate) (?:away )?(?:from|off)|replacement for|replace (?:a|the|our|my)|get off|looking to replace|moving (?:off|away)|cheaper than|alternatives? (?:to|for))\b/i,
  Pain: /eating up|takes? (?:me |us )?(?:hours|\d+ (?:hours?|hrs?|minutes?))|losing (?:time|money|hours|clients)|sick of|drowning in|nightmare|driving (?:me|us) (?:crazy|nuts)|price (?:hike|increase|doubled)|keeps? (?:dropping|timing out|losing)|too expensive|frustrat|struggl|painful|wish there|tired of|broken|unreliable|hate |keeps? (?:breaking|failing|crashing)|wasting|wastes?|hours? (?:a|per) (?:week|day)|can['’]t (?:get|find)|outgrown|fed up|doesn['’]t work|stuck (?:on|with)|overpaying/i,
  'Would pay': /(?<!\w)(?:(?:i|we)(?:['’]d| would| will| could| can|['’]ll) (?:(?:happily|gladly|definitely|absolutely|easily) )?(?:pay|spend|buy|subscribe)|(?:i['’]m|we['’]re|i am|we are|our team is|^)(?:\s*)(?:willing|happy|ready|prepared|open) to (?:pay|paying|buy|spend|subscribe)|(?:(?:[$₹£€]|USD|INR|EUR|GBP)\s*[1-9][\d,.]*[km]?\s+(?:monthly |annual )?budget)|(?:my|our|the)?\s*budget(?:ed)?\s*(?:(?:is|of|around|about|up to|under|max|roughly|for this|per month)\s*|[:=~]\s*){0,3}(?:[$₹£€]|USD|INR|EUR|GBP)?\s*[1-9]\d*)\b/i,
  'Currently paying': /\b(?:i|we)(?:['’]m|['’]re| am| are)? (?:already |currently )?(?:paying|spending|pay |spend )/i,
  Workaround: /workaround|spreadsheet|manually|excel\b|wrote a script|google sheets/i,
  Discontinued: /sunset|discontinued|abandoned|shut(?:ting)? down|unmaintained/i,
  'Feature gap': /feature request|missing|doesn['’]t support|wish |please add|lacks? /i,
  Churn: /cancel(?:l)?ed|stopped using|left for|unsubscribed/i,
  Pricing: /price|pricing|expensive|cheaper|bill doubled|per month/i,
  Launch: /launch|released|announcing|show hn/i,
  Urgent: /\b(?:urgent(?:ly)?|asap|immediately|by tomorrow|deadline|this week|by friday|by monday|by tonight|today|this (?:month|quarter)|next (?:week|month|monday)|before (?:renewal|friday|launch)|within (?:a|one|two|\d+) (?:days?|hours?|weeks?)|in \d+ days?)\b/i,
  Objection: /won['’]t pay|wouldn['’]t pay|not (?:willing|ready|able) to pay|no (?:available )?budget|zero budget|(?:budget(?: is)?[: ]+[$₹£€]?0\b)|(?:can[’\x27]t|cannot|will not|would not) pay|too hard to switch|free alternative|(?:only (?:free|open.source)|free only|must be free|has to be free|no paid|can['’]t afford|can['’]t pay|don['’]t want to pay)|failed startup|no demand|already (?:does|solves)|chatgpt can/i
}

function phrases(input) {
  const list = Array.isArray(input) ? input : String(input || '').split(',')
  return list.map(s => String(s).toLowerCase().trim()).filter(Boolean)
}
const firsthand = /\b(?:i|me|we|us|our|my|mine)\b/i
const amount = /(?:(?:[$₹£€]|USD|INR|EUR|GBP)\s*\d[\d,]*(?:\.\d+)?[km]?\b|\b\d[\d,]*(?:\.\d+)?[km]?\s*(?:dollars?|rupees?|USD|INR|EUR|GBP)\b)(?:\s*(?:\/|per )\s*(?:month|mo|week|year|yr|day)\b)?/i
const sentencesOf = text => text.split(/(?<=[.!?])\s+|\n+/).map(s=>s.trim()).filter(Boolean)
function paymentEvidence(text){
  for(const sentence of sentencesOf(text)){
    const match=patterns['Would pay'].exec(sentence)
    if(!match || /(?:\b(?:no|not|never)\s+(?:willing|going|ready|happy|prepared|budget|paying|pay)\b|(?:would|can|will) (?:not|never) pay|\b(?:whether|if) (?:i|we) would pay|\bspend\s+\d+\s+(?:hours?|days?|minutes?|weeks?|months?)\b|won['’]t|wouldn['’]t|[$₹£€]0\b|zero budget|no budget|budget tracker|budget app|budget template|budget planner|would you pay|who would pay)/i.test(sentence)) continue
    const tail=sentence.slice(match.index)
    const budget=tail.match(amount)?.[0] || match[0].match(/\d[\d,]*/)?.[0]
    return {paymentProof:sentence,budget}
  }
  return {}
}
const tagsFor = text => Object.keys(patterns).filter(tag => tag==='Would pay' ? !!paymentEvidence(text).paymentProof : patterns[tag].test(text))
const ignored = new Set('about from help helps build tool tools using with your this that they their teams need looking more makes software users service other product into want online for the and you can any are how with would what has alternative alternatives some recommendations recommend good best there our need use small businesses business'.split(' '))
function words(text){
  return (text.toLowerCase().match(/[a-z0-9]{3,}|ai\b/g)||[]).filter(w=>!ignored.has(w))
}
const weights = {'Seeking options':32, Switching:23, Pain:25, 'Would pay':32,
  Workaround:13, 'Feature gap':12, Urgent:12, Churn:9, Discontinued:8}
function strength(tags) {
  return tags.reduce((sum,tag)=>sum+(weights[tag]||0),0)
}
function bestSentence(text,keywords) {
  const sentences = sentencesOf(text)
  let best = ''
  let bestWeight = -1
  for(const sentence of sentences){
    const weight = strength(tagsFor(sentence)) + (firsthand.test(sentence)?8:0)
      + (amount.test(sentence)?5:0) + (keywords.some(w=>sentence.toLowerCase().includes(w))?10:0)
    if(weight>bestWeight){
      best=sentence.trim()
      bestWeight=weight
    }
  }
  return best
}

export function classify(item,context={}) {
  const text = String(item.excerpt || item.text || item.title || '')
  const full = !item.title || text.includes(item.title) ? text : item.title+' '+text
  const lower = full.toLowerCase()
  const tags = tagsFor(full)
  if(!paymentEvidence(text).paymentProof && tags.includes('Would pay'))tags.splice(tags.indexOf('Would pay'),1)
  const has = name=>tags.includes(name)
  let {paymentProof,budget}=paymentEvidence(text)
  const mentionedAmount=text.match(amount)?.[0]
  if(mentionedAmount) tags.push('Amount')
  if(item.comments===0 && text.includes('?')) tags.push('Unanswered')
  const keywords = phrases(context.terms).filter(t=>!t.startsWith('http'))
  const offerWords = [...new Set(words(context.offer||''))]
  const audienceWords=words(context.audience||'')
  const tokens = new Set(lower.match(/[a-z0-9]+/g)||[])
  const matched = keywords.find(k=>{
    const parts=words(k)
    if(!parts.length) return lower.includes(k)
    return parts.every(w=>tokens.has(w)||tokens.has(w+'s'))
  })
  const overlap = offerWords.filter(w=>tokens.has(w)||tokens.has(w+'s'))
  const switchInfo = analyzeCompetitorSwitch(item, context.rivals || context.competitors, context)
  const competitorRelevant = switchInfo.matchedCompetitors.length > 0 && (has('Switching') || has('Churn') || has('Seeking options') || has('Pain') || has('Pricing') || has('Feature gap') || has('Discontinued') || switchInfo.reasons.length > 0)
  const relevant = item.topicMatch || matched || competitorRelevant || overlap.length>=Math.min(2,offerWords.length||2) || (!keywords.length&&!offerWords.length)
  const audienceMatch=audienceWords.some(w=>tokens.has(w)||tokens.has(w+'s'))
  const age = (Date.now()-Date.parse(item.date))/86400000
  const exclusions = phrases(context.exclude).some(k=>lower.includes(k))
  const job = item.source==='Jobs' || /\b(?:we['’]re hiring|now hiring|who is hiring|job opening|hiring (?:a|an|for|now)|hiring[: ]|full.time (?:role|position)|join (?:our|my) team|looking to hire|apply (?:today|here|now)|job description|salary range|job listing|apply now|looking for (?:a |an )?(?:job|senior|developer|engineer|designer)|send (?:your )?resume)\b/i.test(full)
  const promotion = /show hn:|product hunt launch|(?:i|we)(?:['’]ve| have| just)? (?:shipped|launched|released|created|built) (?!a (?:workaround|script|spreadsheet))|(?:use|redeem) code|limited.time offer|early access now|join (?:my|our|the) waitlist|grab (?:my|your) free|start your free trial|sign up now|use (?:my |our )?(?:promo |discount )?code|check out (?:my|our)|try (?:it|our) for free/i.test(full)
  const pitch = /\b(?:dm (?:me|us)|book (?:a |your )?(?:call|demo)|try (?:our|my)|get started|sign up|start for free|our (?:platform|tool|solution) (?:offers|does|handles|supports|solves|helps|can)|we (?:offer|provide|help)|(?:founder|co.founder|creator|maker) (?:of|at|here)|(?:i|we) (?:sell|recommend)|(?:happy|glad) to (?:help|demo)|(?:our|my) (?:tool|app|product) (?:does|is|can|solves|handles)|give .{1,28} a try|you should try|check us out|feel free to (?:dm|contact)|(?:i|we) can (?:help|build)|reach out to (?:me|us)|promo code|link in bio|affiliate|if you(?:['’]re| are) looking for)\b/i.test(text)
  const seller = /^\s*(?:are you )?looking for\b.{0,135}\?/i.test(text) && /https?:\/\/|\b(?:try|discover|introducing|meet)\b/i.test(text)
  const noise = /^\s*RT @/i.test(text) || /\b(?:giveaway|airdrop|sponsored)\b/i.test(text)
  const resolved = /\b(?:no longer looking|found (?:a|the) solution|already solved|problem solved|solved (?:it|this|my)|(?:edit|update)[: ]+(?:fixed|solved|resolved|found)|found (?:one|what (?:we|i) needed)|we went with|ended up (?:choosing|using|going with)|issue (?:is )?(?:fixed|resolved)|figured it out|got it working)\b/i.test(text)
  const survey=/\b(?:would you pay|how much would (?:you|people)|would anyone (?:buy|pay|use)|would people pay|market research|take (?:our|my|this) survey|conducting (?:a )?(?:survey|research)|fill out (?:our|my|this) survey|validating (?:my|a|an)|interviewing (?:users|founders|people)|building (?:a|an) .{0,60} feedback|seeking feedback|user interviews|thinking (?:of|about) building)\b/i.test(full)
  const testimonial=/\b(?:our (?:customers?|clients?|users?) (?:were|are|say|said|needed|wanted|told|love|asked)|one of our (?:customers|clients|users)|customer (?:story|testimonial|success)|case study|client testimonial|changed my life|highly recommend|game.changer|success story|best (?:tool|software) (?:i|we)['’]ve used)\b/i.test(full)
  const explicitAsk = /(?:\b(?:we|i|our team)(?:['’]m|['’]re| am| are)? (?:looking for|need|want to replace|want to buy|shopping for|searching for|trying to find|evaluating|seeking|after a|on the hunt for|in the market for)|\b(?:can (?:anyone|somebody|someone) recommend|any (?:good )?(?:recommendations|recs|suggestions)|what (?:do you use|are you (?:all )?using)|recommendations for))\b/i.test(text)
  const tutorial = /\b(?:in this (?:tutorial|guide|video|post|article)|tutorial[: ]|step.by.step|complete guide to|how to .{1,80} (?:in \d+ (?:steps|minutes)|a guide)|here['’]s how (?:i|we|you)|learn how to|top \d+|best \d+)\b/i.test(full) || /\b(?:tutorial|step.by.step guide|beginner['’]?s guide|how to |walkthrough|ultimate guide|in this article)\b/i.test(item.title||'') && !text.includes('?')
  const personal=firsthand.test(full)
  const specific=/\b(?:\d+[ -]?(?:people|person|users?|employees?|teammates?|clients?|seats?|agents?|hours?|hrs?|days?|mins?|minutes?|tickets?|invoices?|requests?|transactions?|customers?|members?|reps?)|team of \d+|must (?:support|have|work|integrate)|needs? to (?:support|handle|integrate|work)|integrat(?:es?|ion) with|sync(?:s)? with|compatible with|without (?:losing|breaking)|every (?:day|week|month|morning))\b/i.test(full)
  const choosing=/\b(?:evaluating|shortlist(?:ing|ed)?|comparing|procurement|buying|trialling|choosing between|want to replace|need to replace|looking to (?:buy|replace|switch)|ready to (?:pay|buy)|recommend (?:a|an)|considering switching|switching away)\b/i.test(full)
  if((choosing||explicitAsk)&&!has('Seeking options'))tags.push('Seeking options')
  if(specific)tags.push('Specific requirement')
  if((job||noise||promotion||pitch||seller||survey||testimonial||tutorial)&&has('Would pay')){
    tags.splice(tags.indexOf('Would pay'),1)
    paymentProof=undefined
    budget=undefined
  }
  const disqualified = job || noise || resolved || promotion || pitch || seller || survey || testimonial || tutorial || exclusions
  const switchingOpportunity = switchInfo.isSwitchingOpportunity && !disqualified && !has('Objection')
  const seeking=has('Seeking options') || has('Switching') || has('Would pay')
  const reasons=tags.filter(t=>weights[t]).slice(0,4)
  let score=Math.min(54,strength(tags))
  if(score){
    if(explicitAsk) score+=10
    if(specific){score+=8;reasons.push('specific requirement')}
    if(choosing) score+=5
    if(audienceMatch&&relevant)score+=3
    if(personal) {score+=15;reasons.push('first-hand language')}
    if(matched || overlap.length) score+=8
    if(budget) score+=7
    if(has("Currently paying") && has("Switching")) score+=6
    if(switchingOpportunity && switchInfo.matchedCompetitors.length){score+=6;reasons.push('switching from '+switchInfo.matchedCompetitors[0])}
    if(age>=0&&age<1)score+=8
    else if(age>=1&&age<3)score+=5
    else if(age>=3&&age<7)score+=2
    if(has('Unanswered')) score+=7
    if(has('Pain') && personal) score+=9
  }
  let scoreCeiling=100
  function limit(cap,why,hard=true){
    if(hard) scoreCeiling=Math.min(scoreCeiling,cap)
    score=Math.min(score,cap)
    reasons.push(why)
  }
  if(!seeking) limit(has('Pain')?69:44,'no clear purchase request',false)
  if(!personal&&!explicitAsk&&!choosing&&!budget)limit(58,'no clear first-hand intent',false)
  if(has('Switching')&&!explicitAsk&&!choosing&&!personal&&!has('Pain'))limit(38,'comparison without buyer context')
  if(survey)limit(12,'research or survey')
  if(testimonial)limit(12,'testimonial or seller case study')
  if(has('Objection')) limit(44,'possible objection')
  if(!Number.isFinite(age)||age<0) limit(44,'unverified date')
  else if(age>=30) limit(18,'older than 30 days')
  else if(age>=7) limit(59,'over a week old')
  if(job) limit(8,'hiring or job post')
  if(noise || resolved) limit(5,'repost, giveaway or resolved')
  if(promotion || pitch || seller) limit(10,'likely self-promotion')
  if(tutorial) limit(12,'educational content')
  if(!relevant) limit(9,'weak topic match')
  if(exclusions) limit(0,'excluded phrase')
  score=Math.min(100,score)
  const tier=score>=70?'Hot':score>=45?'Warm':score>=20?'Watch':'Low fit'
  const proof=bestSentence(text,keywords)
  const why=reasons.join(' · ') || 'No clear problem or purchase signal'
  const reply=paymentProof?'What would a solution have to deliver for it to be worth that investment?':
    switchingOpportunity && switchInfo.matchedCompetitors.length?competitorReplyTemplate(switchInfo.matchedCompetitors[0],switchInfo.reasons):
    has('Switching')?'What would you need to keep from your current setup to make switching worthwhile?':
    has('Workaround')?'Which manual step takes the most time, and how often do you repeat it?':
    has('Pricing')?'What usage level does that price cover, and which features do you actually need?':
    has('Feature gap')?'How are you handling that missing feature today?':
    has('Urgent')?'What needs to be working by the deadline, and what can wait?':
    'What have you tried so far, and where did it fall short?'
  return {...item,tags,budget,paymentProof,mentionedAmount,score,scoreCeiling,tier,proof,why,reply,offTopic:!relevant,
    competitors:switchInfo.matchedCompetitors,switchReasons:switchInfo.reasons,switchingOpportunity}
}
export const sites={'Product Hunt':'producthunt.com',Peerlist:'peerlist.io','Chrome Store':'chromewebstore.google.com',
  G2:'g2.com',Capterra:'capterra.com','App Store':'apps.apple.com','Google Play':'play.google.com',
  'Indie Hackers':'indiehackers.com',Jobs:'jobs.lever.co'}




