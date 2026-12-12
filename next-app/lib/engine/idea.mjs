// Suggest editable search seeds locally. Never send the idea or submit a search here.
const topics = [
  [/\b(?:invoices?|invoicing|late payments?|unpaid bills?)\b/, ['unpaid invoices','late payments','invoice reminders']],
  [/\b(?:appointments?|no[- ]shows?|patient bookings?)\b/, ['appointment reminders','no shows','appointment scheduling']],
  [/\b(?:customer support|support tickets?|help ?desk)\b/, ['support tickets','help desk','support backlog']],
  [/\b(?:meeting notes?|meeting transcripts?|summari[sz]\w* meetings?)\b/, ['meeting notes','meeting transcription','meeting summary']],
  [/\b(?:social listening|leads?|prospects?|find(?:ing)? (?:new |more )?(?:clients|customers|buyers))\b/, ['lead generation','find customers','social listening']],
  [/\b(?:social media|schedule posts?|content calendar|post scheduling)\b/, ['social media scheduling','content calendar','schedule posts']],
  [/\b(?:crm|customer relationship management)\b/, ['CRM','CRM alternatives','contact management']],
  [/\b(?:job applications?|job hunting|job search)\b/, ['job applications','application tracker','job search']],
  [/\b(?:expenses?|receipts?|bookkeeping)\b/, ['expense tracking','receipt scanning','bookkeeping']],
  [/\b(?:inventory|stockouts?|stock levels?)\b/, ['inventory tracking','stock levels','inventory management']],
  [/\b(?:outages?|downtime|uptime)\b/, ['uptime monitoring','downtime alerts','status page']],
  [/\b(?:pull requests?|code reviews?)\b/, ['code review','pull requests','review backlog']],
  [/\b(?:subscriptions?|recurring charges)\b/, ['subscription tracking','recurring charges','unused subscriptions']]
]
const stop = new Set(('i me my we our us you your they their them he she it its this that the a an is am are be was will would can should could do does to and or if of by as at from on with into in for through using use uses have has about who which where how what why when some just really very more better most want wants need needs like love lets let people someone anyone everyone something users user business businesses small companies teams startups founders freelancers developers creators customers clients product products idea ideas startup saas software website platform system tool tools solution service app application simple easy easily smart new best free ai powered based build building make making create creating help helps helping find finding get getting manage managing track tracking automate automates save saves time faster').split(' '))
export function ideaTerms(idea) {
  if(typeof idea!=='string') return []
  const text=idea.slice(0,1500).toLowerCase().replace(/https?:\/\/\S+/g,' ').replace(/[’']s\b/g,'')
  const found=topics.filter(([pattern])=>pattern.test(text))
  if(found.length){
    // Include the secondary workflow before filling with related phrasing.
    return [...new Set(found.flatMap(([,terms])=>terms[0]).concat(found[0][1]))].slice(0,3)
  }
  const chunks=[]
  let run=[]
  function flush(){
    if(run.length)chunks.push(run)
    run=[]
  }
  for(const token of text.match(/[\p{L}\p{N}][\p{L}\p{N}+#-]*|[^\s]/gu)||[]){
    if(stop.has(token)||token.length>30||!/\p{L}/u.test(token)||/^(.)\1+$/u.test(token)||token.length<2){flush();continue}
    run.push(token)
    if(run.length===3)flush()
  }
  flush()
  const phrases=chunks.map(group=>group.join(' ')).sort((a,b)=>b.split(' ').length-a.split(' ').length)
  return [...new Set(phrases)].slice(0,3)
}
