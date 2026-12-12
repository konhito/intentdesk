function add(container, tag, text = '', className = '') {
  const node = document.createElement(tag)
  node.className = className
  node.textContent = text
  container.append(node)
  return node
}

function action(container, label, handler) {
  const button = add(container, 'button', label)
  button.type = 'button'
  button.onclick = handler
  return button
}

function angle(item) {
  const subject = item.term === 'Linked post' ? 'this discussion' : item.term
  const questions = {
    Switching: 'Which feature would make you stay, even if the alternative was cheaper?',
    Workaround: 'What step still needs a spreadsheet? Describe what you tried to automate and what broke.',
    Pricing: 'What did the last price increase change about how you use the product?',
    Discontinued: 'Which part of the discontinued product would you keep if you could only save one?',
    'Feature gap': 'What specific task would this feature unlock? Walk through the steps today.',
    Pain: 'Which part of the process failed first? Share one fix and its tradeoffs.'
  }
  const tag = item.tags.find(name => questions[name])
  return subject + ' · ' + (questions[tag] || 'What did you try first, and what surprised you about the result?')
}

export function brand(view, items, state, save, api, services) {
  const profile = state.profile
  const drafts = state.brandPosts ??= {}
  const settings = add(view,'div','','panel')
  const style = add(settings,'details')
  add(style,'summary','Your voice & perspective')
  function field(container, label, value, onEdit, tag = 'textarea') {
    const input = add(add(container,'label',label),tag)
    input.value = value || ''
    input.oninput = () => {
      onEdit(input.value)
      save()
    }
    return input
  }
  field(style,'Tone and language',profile.tone,v=>profile.tone=v,'input')
  const samples = field(style,'Approved writing samples · separate with a blank line',
    (profile.samples || []).join('\n\n'),v=>{
      profile.samples = v.split(/\n\s*\n/).map(s=>s.trim()).filter(Boolean).slice(-5)
    })
  add(style,'small','The latest five samples guide AI drafts.')
  if (!services.AI) add(settings,'small','Set OPENROUTER_API_KEY or OPENAI_API_KEY to generate optional drafts. You can write and save posts here now.')

  const summary = add(settings,'p')
  function updateSummary() {
    const posts = Object.values(drafts)
    const published = posts.filter(post=>post.published)
    summary.textContent = [posts.filter(p=>p.text?.trim() && !p.published).length+' drafts',
      published.length+' published',published.filter(p=>p.outcome?.trim()).length+' with outcomes'].join(' · ')
  }
  updateSummary()
  const controls = add(view,'div','','tools')
  const list = add(view,'div')
  const authors = new Map()
  for (const item of items) {
    if (item.author) authors.set(item.author,(authors.get(item.author)||0)+1)
  }
  const top = [...authors].sort((a,b)=>b[1]-a[1]).slice(0,30)
  const people = add(controls,'select')
  people.ariaLabel = 'Contributor or community'
  people.add(new Option('All contributors and communities',''))
  for (const [name,count] of top) people.add(new Option(name+' ('+count+')',name))
  const filter = add(controls,'select')
  filter.ariaLabel = 'Post status'
  for(const name of ['All ideas','Drafts','Published','With outcomes']) filter.add(new Option(name,name))

  function showPost(item) {
    const box = add(list,'article')
    const record = drafts[item.id] || {}
    function update(key,value) {
      record[key]=value
      drafts[item.id]=record
      state.saved[item.id] ??= item
      updateSummary()
    }
    add(box,'small',[item.source||'HN',item.author,item.date?.slice(0,10)].filter(Boolean).join(' · '))
    const link=add(box,'a',item.title+' ↗')
    link.href=item.link||'https://news.ycombinator.com/item?id='+item.id
    link.target='_blank'
    link.rel='noopener noreferrer'
    add(box,'p',angle(item))
    const context=add(box,'details')
    add(context,'summary','Source excerpt & conversation notes')
    add(context,'p',item.excerpt)
    if(state.notes[item.id]) add(context,'p',state.notes[item.id])
    field(box,'Your take or first-hand experience',record.take,v=>update('take',v),'input')
    const draft=field(box,'Post draft',record.text ?? state.ai[item.id]?.post,v=>update('text',v))
    const tools=add(box,'div','','tools')
    const status=add(box,'small')
    status.role='status'
    const suggestion=add(box,'div')
    function preview() {
      suggestion.replaceChildren()
      const post=state.ai[item.id]?.post
      if(!post || post===draft.value) return
      add(suggestion,'p',post)
      action(suggestion,'Replace draft with suggestion',()=>{
        draft.value=post
        draft.oninput()
        suggestion.replaceChildren()
      })
    }
    if(services.AI){
      const generate=action(tools,'Suggest post',async()=>{
        generate.disabled=true
        status.textContent='Preparing a suggestion…'
        try {
          const result=await api('assist',{offer:state.offer,audience:profile.audience,tone:profile.tone,
            samples:profile.samples,excerpt:item.excerpt,personalExperience:record.take})
          if(!result.post?.trim()) throw Error('No draft returned')
          state.ai[item.id]=result
          if(!draft.value.trim()){
            draft.value=result.post
            draft.oninput()
          }
          save()
          preview()
          status.textContent='Review before sharing.'
        } catch(error) {status.textContent=error.message}
        finally {generate.disabled=false}
      })
    }
    preview()
    action(tools,'Copy post',async()=>{
      if(!draft.value.trim()) return status.textContent='Write a draft first.'
      try {
        await navigator.clipboard.writeText(draft.value)
        status.textContent='Copied'
      } catch {draft.select();status.textContent='Copy the selected draft manually.'}
    })
    action(tools,'Keep as writing sample',()=>{
      if(!draft.value.trim()) return status.textContent='Write a draft first.'
      profile.samples=[...new Set([...(profile.samples||[]),draft.value.trim()])].slice(-5)
      samples.value=profile.samples.join('\n\n')
      save()
      status.textContent='Writing sample saved'
    })
    action(tools,record.published?'Move to drafts':'Mark published',()=>{
      if(!draft.value.trim() && !record.published) return status.textContent='Write a draft first.'
      update('text',draft.value)
      update('published',record.published?'':new Date().toISOString())
      save()
      render()
    })
    if(record.published){
      add(box,'small','Marked published '+new Date(record.published).toLocaleDateString())
      field(box,'Published URL',record.url,v=>update('url',v),'input')
      field(box,'What conversation or opportunity followed?',record.outcome,v=>update('outcome',v))
    }
  }
  function render(limit=8) {
    list.replaceChildren()
    const rows=items.filter(item=>{
      if(people.value && item.author!==people.value) return false
      const post=drafts[item.id]
      if(filter.value==='Drafts') return !post?.published && post?.text?.trim()
      if(filter.value==='Published') return post?.published
      if(filter.value==='With outcomes') return post?.published && post.outcome?.trim()
      return true
    })
    if(!rows.length) add(list,'p',items.length?'No matches for these filters.':'Run a scan to find conversations worth writing about.')
    rows.slice(0,limit).forEach(showPost)
    if(rows.length>limit) action(list,'Show more',()=>render(limit+8))
  }
  people.onchange=filter.onchange=()=>render()
  render()
}

