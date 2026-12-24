const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const root=path.join(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const source=read('assets/windows-access.js');
const home=read('index.html'),page=read('control/index.html'),guide=read('control/windows/index.html');
const PAGES={'/':home,'/control/':page};

const SET={WINDOWS_ACCESS_FORM_ID:'form-1',WINDOWS_GUIDE_URL:'https://example.test/guide'};
function withConstants(values){
  let out=source;
  for(const [name,value] of Object.entries(values)){
    const next=out.replace(new RegExp(`(const ${name} = ')[^']*(')`),`$1${value}$2`);
    assert.notEqual(next,out,name+' is a named constant');
    out=next;
  }
  return out;
}
const unset=()=>withConstants({WINDOWS_ACCESS_FORM_ID:'SET_A',WINDOWS_GUIDE_URL:'SET_C'});
const constant=name=>source.match(new RegExp(`const ${name} = '([^']*)';`))[1];

// A small fake document. It reads the real pages and the dialog the script writes, so the buttons are the real ones.
const VOID=new Set(['area','base','br','col','embed','hr','img','input','link','meta','source','track','wbr']);
const camel=s=>s.replace(/-(\w)/g,(_,c)=>c.toUpperCase());
class El{
  constructor(tag,doc){
    this.tag=tag;
    // Kept out of sight: a failing assert prints what it was given, and one element would print the whole page, for minutes.
    for(const [k,value] of Object.entries({doc,at:{},kids:[],up:null,on:{},value:'',readOnly:false,scrollTop:0,style:{}}))Object.defineProperty(this,k,{value,writable:true});
  }
  getAttribute(k){return k in this.at?this.at[k]:null;}
  setAttribute(k,v){this.at[k]=String(v);}
  removeAttribute(k){delete this.at[k];}
  get className(){return this.at.class||'';} set className(v){this.at.class=v;}
  get classList(){const names=()=>new Set(this.className.split(/\s+/).filter(Boolean)),set=s=>{this.className=[...s].join(' ');};
    return {contains:c=>names().has(c),add(c){set(names().add(c));},remove(c){const s=names();s.delete(c);set(s);}};}
  get hidden(){return 'hidden' in this.at;} set hidden(v){if(v)this.at.hidden='';else delete this.at.hidden;}
  get disabled(){return 'disabled' in this.at;} set disabled(v){if(v){this.at.disabled='';if(this.doc.activeElement===this)this.doc.activeElement=this.doc.body;}else delete this.at.disabled;}
  get href(){return this.at.href||'';} set href(v){this.at.href=v;}
  get textContent(){return this.kids.map(k=>typeof k==='string'?k:k.textContent).join('');} set textContent(v){this.kids=v===''?[]:[v];}
  set innerHTML(v){this.kids=[];parse(v,this,this.doc);}
  append(...els){for(const e of els){if(e.up)e.up.kids=e.up.kids.filter(k=>k!==e);e.up=this;this.kids.push(e);}}
  *all(){for(const k of this.kids)if(typeof k!=='string'){yield k;yield* k.all();}}
  matches(sel){return sel.split(',').some(one=>{
    const m=one.trim().match(/^([a-z0-9]*)((?:[.#][\w-]+|\[[^\]]+\])*)$/i);assert.ok(m,'a selector the fake document cannot read: '+one);
    return (!m[1]||m[1]===this.tag)&&[...m[2].matchAll(/([.#])([\w-]+)|\[([\w-]+)(?:(\$?=)"([^"]*)")?\]/g)].every(([,mark,name,key,how,value])=>
      mark==='.'?this.classList.contains(name):mark==='#'?this.at.id===name:key in this.at&&(!how||(how==='='?this.at[key]===value:this.at[key].endsWith(value))));});}
  closest(sel){for(let e=this;e;e=e.up)if(e.matches(sel))return e;return null;}
  querySelectorAll(sel){return [...this.all()].filter(e=>e.matches(sel));}
  querySelector(sel){return this.querySelectorAll(sel)[0]||null;}
  addEventListener(k,f){(this.on[k]||=[]).push(f);}
  // Closed, the sheet cannot take the cursor, except in the third of a second while it slides out.
  focus(){if(this.disabled||this.closest('[hidden]'))return;if(this.closest('.wx-sheet')&&!this.doc.sliding&&!this.doc.documentElement.classList.contains('wx-on'))return;this.doc.activeElement=this;}
  blur(){if(this.doc.activeElement===this)this.doc.activeElement=this.doc.body;}
  scrollIntoView(){this.doc.scrolled.push(this.at.id||this.tag);}
}
function parse(html,into,doc,scripts=true){
  let at=into,i=0;
  const text=s=>{if(s)at.kids.push(s);};
  while(i<html.length){
    const lt=html.indexOf('<',i);
    if(lt<0){text(html.slice(i));break;}
    text(html.slice(i,lt));
    if(html.startsWith('<!--',lt)){i=html.indexOf('-->',lt)+3;continue;}
    const m=/^<(\/?)([a-zA-Z][\w-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/.exec(html.slice(lt,lt+20000));
    if(!m){const gt=/^<!/.test(html.slice(lt,lt+2))?html.indexOf('>',lt)+1:lt+1;i=gt;continue;}
    const tag=m[2].toLowerCase();i=lt+m[0].length;
    if(m[1]){let e=at;while(e&&e!==into&&e.tag!==tag)e=e.up;if(e&&e!==into)at=e.up;continue;}
    const el=new El(tag,doc);
    for(const a of m[3].matchAll(/([^\s=\/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g))el.at[a[1]]=a[2]??a[3]??a[4]??'';
    at.append(el);
    // With scripts on, a browser keeps what is inside noscript as plain text, so nothing in there is an element.
    if(['script','style','textarea','title'].includes(tag)||(tag==='noscript'&&scripts)){const end=html.indexOf('</'+tag,i);el.kids.push(html.slice(i,end));i=html.indexOf('>',end)+1;continue;}
    if(!VOID.has(tag)&&!m[3].endsWith('/'))at=el;
  }
}
function documentOf(html,scripts=true){
  const doc={scrolled:[],on:{}};
  const top=new El('#document',doc);parse(html,top,doc,scripts);
  doc.documentElement=top.querySelector('html');doc.head=top.querySelector('head');doc.body=top.querySelector('body');doc.activeElement=doc.body;
  doc.querySelector=s=>top.querySelector(s);doc.querySelectorAll=s=>top.querySelectorAll(s);
  doc.createElement=t=>new El(t,doc);
  doc.addEventListener=(k,f)=>{(doc.on[k]||=[]).push(f);};
  return doc;
}

function load(code,url,reply=()=>({ok:true}),store={}){
  const u=new URL(url),doc=documentOf(PAGES[u.pathname]);
  const calls=[],events=[],moved=[],win={},timers=[];
  const location={hostname:u.hostname,pathname:u.pathname,search:u.search,hash:u.hash};
  const context={document:doc,location,URL,URLSearchParams,AbortController,JSON,Error,
    window:{addEventListener(k,f){win[k]=f;},scrollTo(){doc.scrolled.push('window');},gtag:(...a)=>events.push(a[1])},
    history:{replaceState(a,b,to){moved.push(to);location.hash=to.startsWith('#')?to:'';}},
    localStorage:{getItem(k){if(store.refuses)throw new Error('refused');return k in store?store[k]:null;},setItem(k,v){if(store.refuses)throw new Error('refused');store[k]=v;}},
    setTimeout(f,ms){timers.push({ms,on:true});return timers.length;},clearTimeout(id){if(timers[id-1])timers[id-1].on=false;},
    fetch:async(to,init)=>{calls.push({to,init});return reply();}};
  vm.runInNewContext(code,context);
  const part=name=>doc.querySelector('[data-wx-'+name+']');
  function fire(target,type,more={}){
    const event={type,target,defaultPrevented:false,preventDefault(){this.defaultPrevented=true;},...more};
    let last;
    for(let e=target;e;e=e.up)for(const f of e.on[type]||[])last=f(event);
    for(const f of doc.on[type]||[])f(event);
    event.last=last;
    return event;
  }
  return {doc,part,calls,events,moved,win,store,timers,location,fire,
    jumps:doc.querySelectorAll('[data-windows-jump]'),
    open:()=>doc.documentElement.classList.contains('wx-on'),
    active:()=>doc.activeElement,
    click:(el,more)=>fire(el,'click',{detail:1,...more}),
    key:(key,more)=>fire(doc.activeElement,'keydown',{key,...more}),
    pick(name,value){this.click(doc.querySelector('[data-wx-'+name+'="'+value+'"]'));},
    // The two questions before the email, answered by someone at home with a plan.
    answer(){this.pick('owner','mine');this.pick('plan','yes');},
    page:()=>doc.querySelectorAll('[data-wx-q]').filter(q=>!q.hidden).map(q=>q.getAttribute('data-wx-q')).join(),
    heading:n=>doc.querySelectorAll('[data-wx-q]')[n-1].querySelector('h3'),
    submit:async address=>{part('email').value=address;await fire(part('form'),'submit').last;},
    locked:()=>['node','guide'].map(n=>!!part(n).closest('[hidden]')||!part(n).href)};
}
const LIVE='https://www.gotcos.com/control/',HOME='https://www.gotcos.com/';
const LOCKED=[true,true],UNLOCKED=[false,false];
const FULL='email,firstname,windows_pc_owner,windows_claude_plan';
const live=(url=LIVE,reply,store)=>load(withConstants(SET),url,reply,store);
const words=s=>s.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
const CSS=source.match(/const CSS = `([\s\S]*?)`;/)[1],HTML=source.match(/const HTML = `([\s\S]*?)`;/)[1];

test('a visitor sees no button while any address is still a placeholder',()=>{
  for(const values of [{WINDOWS_ACCESS_FORM_ID:'SET_A',WINDOWS_GUIDE_URL:'SET_C'},...Object.keys(SET).map(name=>({...SET,[name]:'SET_LATER'}))]){
    const p=load(withConstants(values),LIVE+'#windows-access');
    assert.deepEqual([p.jumps.map(j=>j.hidden),p.part('sheet'),p.open()],[[true,true],null,false]);
  }
});

test('the public site ignores the preview flag',async()=>{
  assert.equal(load(unset(),LIVE+'?preview=windows-gate').part('sheet'),null);
  const p=live(LIVE+'?preview=windows-gate');
  await p.submit('a@example.test');
  assert.deepEqual([p.calls.length,p.part('guide').href],[1,SET.WINDOWS_GUIDE_URL]);
});

test('preview mode posts nothing, counts nothing; a plain local address shows no sign-up',async()=>{
  const off=live('http://127.0.0.1:8000/control/');
  assert.deepEqual([off.part('sheet'),off.jumps.map(j=>j.hidden)],[null,[true,true]]);
  for(const at of ['control/','']){
    const p=live('http://localhost:8000/'+at+'?preview=windows-gate');
    p.click(p.jumps[0]);
    await p.submit('a@example.test');
    assert.deepEqual([p.calls.length,p.events.length,p.locked()],[0,0,UNLOCKED]);
    assert.equal(p.part('guide').href,SET.WINDOWS_GUIDE_URL);
    assert.match(p.part('local').textContent,/^Local preview\./);
    p.click(p.part('guide'));
    assert.deepEqual([p.open(),p.events.length],[true,0],'opening the guide from the preview is not counted');
  }
});

test('the failure preview keeps the form and shows no steps, even for someone who unlocked before',async()=>{
  const p=load(unset(),'http://localhost:8000/control/?preview=windows-gate-fail',undefined,{cos_windows_access:'1'});
  await p.submit('a@example.test');
  assert.deepEqual([p.calls.length,p.locked(),p.part('submit').disabled,p.part('email').value],[0,LOCKED,false,'a@example.test']);
  assert.match(p.part('say').textContent,/did not go through/);
});

test('every Windows button on both pages is shown and opens the dialog, at the first question, and the page is left where it is',()=>{
  for(const [url,labels] of [[LIVE,['Get the Windows guide','Get the Windows guide']],[HOME,['Get it for Windows']]]){
    const p=live(url);
    assert.deepEqual(p.jumps.map(j=>j.textContent),labels);
    assert.deepEqual(p.jumps.map(j=>j.hidden),labels.map(()=>false));
    assert.equal(p.open(),false,'nothing opens by itself');
    for(const jump of p.jumps){
      const before=p.events.length,went=p.click(jump);
      assert.deepEqual([went.defaultPrevented,p.open(),p.active()===p.heading(1),p.page(),p.location.hash],[true,true,true,'1','#windows-access']);
      assert.deepEqual(p.events.slice(before),['windows_access_jump']);
      p.click(p.part('x'));
    }
    assert.deepEqual(p.doc.scrolled,[]);
  }
});

test('any other link to #windows-access opens it too, and a click for a new tab is left to the browser',()=>{
  const p=live(HOME),link=p.doc.querySelectorAll('a[href$="#windows-access"]').find(a=>a.href==='/control/#windows-access');
  assert.ok(link,'the homepage still links to the sign-up in its text');
  for(const held of [{metaKey:true},{ctrlKey:true},{shiftKey:true},{button:1}])assert.deepEqual([p.click(link,held).defaultPrevented,p.open()],[false,false]);
  assert.deepEqual([p.click(link).defaultPrevented,p.open(),p.location.hash],[true,true,'#windows-access']);
  const q=live(HOME),other=q.doc.querySelectorAll('a[href]').find(a=>a.href==='/control/#install');
  assert.deepEqual([q.click(other).defaultPrevented,q.open()],[false,false]);
});

test('the address #windows-access opens it on load on both pages, without moving the page, and closing takes it out of the address',()=>{
  for(const [url,plain] of [[LIVE,'/control/'],[HOME,'/']]){
    const p=live(url+'?utm_source=x#windows-access');
    assert.deepEqual([p.open(),p.active()===p.heading(1),p.doc.scrolled,p.moved,p.events],[true,true,[],[],[]]);
    // With scripts on no element has that name, so the browser has nothing to scroll to.
    assert.equal(p.doc.querySelector('#windows-access'),null);
    p.click(p.part('x'));
    assert.deepEqual([p.open(),p.location.hash,p.moved],[false,'',[plain+'?utm_source=x']]);
    assert.equal(p.active(),p.doc.body,'nothing opened it, so the cursor does not stay in the closed dialog');
    p.location.hash='#windows-access';p.win.hashchange();
    assert.equal(p.open(),true,'the address typed by hand');
    const q=live(url+'#install');q.win.hashchange();
    assert.equal(q.open(),false);
  }
});

test('a bad address posts nothing, says so and puts the cursor back',async()=>{
  for(const bad of ['','   ','sam','sam@','sam@example','@example.test','sam smith@example.test']){
    const p=live();p.click(p.jumps[0]);p.answer();
    await p.submit(bad);
    assert.deepEqual([p.calls.length,p.locked(),p.events,p.store],[0,LOCKED,['windows_access_jump'],{}],JSON.stringify(bad));
    assert.match(p.part('say').textContent,/does not look like an email address/);
    assert.deepEqual([p.part('email').getAttribute('aria-invalid'),p.active()===p.part('email')],['true',true]);
    await p.submit('sam@example.test');
    assert.deepEqual([p.calls.length,p.part('email').getAttribute('aria-invalid')],[1,null],'the next try goes out');
  }
});

test('a good address posts once, with the two answers and no empty name, and then unlocks and is remembered',async()=>{
  const p=live(LIVE+'?utm_source=x&secret=y');
  p.click(p.jumps[1]);p.answer();
  assert.deepEqual([p.locked(),p.part('guide').href],[LOCKED,''],'no address before the email');
  await p.submit('  a@example.test ');
  assert.equal(p.calls.length,1);
  assert.equal(p.calls[0].to,'https://api.hsforms.com/submissions/v3/integration/submit/2474026/form-1');
  assert.equal(p.calls[0].init.method,'POST');
  assert.deepEqual(JSON.parse(p.calls[0].init.body),{fields:[{name:'email',value:'a@example.test'},{name:'windows_pc_owner',value:'mine'},{name:'windows_claude_plan',value:'yes'}],
    context:{pageUri:'https://www.gotcos.com/control/?utm_source=x#windows-access',pageName:'gotcos.com · COS Control · Windows test build'}});
  assert.deepEqual([p.locked(),p.part('email').value,p.store],[UNLOCKED,'',{cos_windows_access:'1'}]);
  assert.deepEqual(p.events,['windows_access_jump','windows_access_lead']);
  assert.deepEqual([p.page(),p.active()===p.heading(4)],['4',true],'the cursor goes to the page with the steps');
  assert.equal(p.timers.find(t=>t.ms===12000).on,false,'the time limit is cleared');
  p.click(p.part('guide'));
  assert.equal(p.events.at(-1),'windows_guide_open');
  // A sign-up on the homepage says so, by the page's path, so the two pages can be told apart in HubSpot.
  const h=live(HOME+'?utm_campaign=z&other=1');
  h.click(h.jumps[0]);h.answer();
  await h.submit('b@example.test');
  assert.equal(JSON.parse(h.calls[0].init.body).context.pageUri,'https://www.gotcos.com/?utm_campaign=z#windows-access');
});

test('while it sends, the button is off and says Sending, and a second press sends nothing',async()=>{
  let answer;const p=live(LIVE,()=>new Promise(f=>{answer=f;}));
  p.click(p.jumps[0]);p.answer();
  assert.equal(p.part('submit').textContent,'Get the guide');
  const first=p.submit('a@example.test');
  assert.deepEqual([p.part('submit').disabled,p.part('submit').textContent,p.part('email').readOnly],[true,'Sending',true]);
  p.submit('a@example.test'); // not awaited: a second request would wait here for good
  assert.deepEqual([p.calls.length,p.locked()],[1,LOCKED]);
  p.click(p.heading(3).up.querySelector('[data-wx-back]'));
  assert.equal(p.page(),'3','Back waits until it is sent');
  p.key('Escape');p.doc.sliding=true;
  answer({ok:true});await first;
  assert.deepEqual([p.locked(),p.open(),p.active()===p.jumps[0]],[UNLOCKED,false,true],'closed while sending: it unlocks and leaves the cursor alone');
});

test('a refused or unreachable HubSpot does not unlock, says so, and lets the visitor try again',async()=>{
  for(const reply of [()=>({ok:false}),()=>{throw new Error('offline');}]){
    const p=live(LIVE,reply);p.click(p.jumps[0]);p.answer();
    await p.submit('a@example.test');
    assert.deepEqual([p.calls.length,p.locked(),p.part('guide').href,p.store],[1,LOCKED,'',{}]);
    assert.equal(p.part('say').textContent,'That did not go through. Check the address and try again.');
    assert.deepEqual([p.part('submit').disabled,p.part('submit').textContent,p.part('email').readOnly,p.part('email').value],[false,'Get the guide',false,'a@example.test']);
    assert.deepEqual([p.events,p.active()===p.part('email')],[['windows_access_jump'],true]);
  }
});

test('someone who unlocked before sees the steps at once, on either page',()=>{
  for(const url of [LIVE,HOME]){
    const p=live(url+'#windows-access',undefined,{cos_windows_access:'1'});
    assert.deepEqual([p.locked(),p.active()===p.heading(4),p.calls.length,p.events],[UNLOCKED,true,0,[]]);
  }
  assert.deepEqual(live(LIVE,undefined,{cos_windows_access:'0'}).locked(),LOCKED);
});

test('a browser that refuses storage still signs up and unlocks',async()=>{
  const p=live(LIVE,undefined,{refuses:true});
  p.click(p.jumps[0]);await p.submit('a@example.test');
  assert.deepEqual([p.calls.length,p.locked()],[1,UNLOCKED]);
});

test('Escape, the X and a click on the dimmed page close it and give the cursor back to the button that opened it',()=>{
  const p=live();
  for(const [name,shut] of [['Escape',()=>p.key('Escape')],['X',()=>p.click(p.part('x'))],['dimmed page',()=>p.click(p.part('scrim'))]])for(const jump of p.jumps){
    p.click(jump);assert.equal(p.open(),true);
    shut();
    assert.deepEqual([p.open(),p.active()===jump,p.location.hash],[false,true,''],name);
  }
  const moves=p.moved.length;p.key('Escape');
  assert.equal(p.moved.length,moves,'Escape does nothing while it is closed');
  p.click(p.jumps[0]);p.click(p.part('scrim'),{detail:2});
  assert.equal(p.open(),true,'the second click of a double click on the button does not close it');
  p.click(p.doc.querySelector('.wx-lede'));
  assert.equal(p.open(),true,'a click inside does not close it');
});

test('Tab and Shift+Tab stay inside, before and after the email',async()=>{
  const p=live();
  const ends=(first,last)=>{
    last.focus();assert.equal(p.key('Tab').defaultPrevented,true);assert.equal(p.active(),first);
    assert.equal(p.key('Tab',{shiftKey:true}).defaultPrevented,true);assert.equal(p.active(),last);
    for(const stray of [p.doc.body,p.part('sheet')]){
      p.doc.activeElement=stray;p.key('Tab');assert.equal(p.active(),first);
      p.doc.activeElement=stray;p.key('Tab',{shiftKey:true});assert.equal(p.active(),last);
    }
  };
  p.click(p.jumps[0]);
  p.part('ok').focus();
  ends(p.part('x'),p.part('summary'));
  p.answer();
  assert.equal(p.key('Tab').defaultPrevented,false,'in the middle the browser moves the cursor');
  ends(p.part('x'),p.part('summary'));
  await p.submit('a@example.test');
  ends(p.part('x'),p.part('summary'));
  p.key('Escape');
  assert.equal(p.key('Tab').defaultPrevented,false,'closed, Tab belongs to the page');
});

test('one question at a time: a work PC has to say IT agreed, Back goes back, and the answers stay chosen',()=>{
  const p=live(),seen=()=>[p.page(),p.part('count').textContent,p.part('fill').style.width];
  p.click(p.jumps[0]);
  assert.deepEqual(seen(),['1','Question 1 of 3','25%']);
  p.pick('owner','work');
  assert.deepEqual([p.page(),p.part('work').hidden,p.active()===p.part('ok')],['1',false,true],'it stops at the note about IT');
  p.click(p.part('ok'));
  assert.deepEqual([...seen(),p.active()===p.heading(2)],['2','Question 2 of 3','50%',true]);
  p.pick('plan','no');
  assert.deepEqual([...seen(),p.active()===p.part('first'),p.part('noplan').hidden],['3','Question 3 of 3','75%',true,false]);
  p.click(p.heading(3).up.querySelector('[data-wx-back]'));p.click(p.heading(2).up.querySelector('[data-wx-back]'));
  assert.deepEqual([p.page(),p.active()===p.heading(1)],['1',true]);
  assert.deepEqual(['mine','work'].map(v=>p.doc.querySelector('[data-wx-owner="'+v+'"]').getAttribute('aria-pressed')),['false','true']);
  p.answer();
  assert.deepEqual([p.part('work').hidden,p.part('noplan').hidden,p.page()],[true,true,'3'],'a changed answer takes its note away');
  p.click(p.part('x'));p.click(p.jumps[0]);
  assert.deepEqual([p.page(),p.active()===p.part('first')],['3',true],'closed and opened again, it goes on where it was');
});

test('the form takes the email only, or all four; with all four the panel asks the name, sends the answers and says so',async()=>{
  assert.equal(constant('WINDOWS_FORM_FIELDS'),FULL,'as the form in HubSpot was read back on 2026-12-23');
  const q=load(withConstants({...SET,WINDOWS_FORM_FIELDS:'email'}),LIVE);
  assert.equal(q.part('named').hidden,true);
  assert.match(q.part('record').textContent,/^We record your email .* Your answers stay in your browser\.$/);
  q.click(q.jumps[0]);q.answer();await q.submit('a@example.test');
  assert.deepEqual(JSON.parse(q.calls[0].init.body).fields,[{name:'email',value:'a@example.test'}],'a form with the email alone gets the email alone');
  const p=live();
  p.click(p.jumps[0]);p.pick('owner','work');p.click(p.part('ok'));p.pick('plan','no');
  assert.deepEqual([p.part('named').hidden,p.active()===p.part('first')],[false,true]);
  assert.match(p.part('record').textContent,/^We record your answers and your email /);
  p.part('first').value=' Sam ';
  await p.submit('a@example.test');
  assert.deepEqual(JSON.parse(p.calls[0].init.body).fields,[{name:'email',value:'a@example.test'},{name:'firstname',value:'Sam'},
    {name:'windows_pc_owner',value:'work'},{name:'windows_claude_plan',value:'no'}]);
  const none=live();
  none.click(none.jumps[0]);none.answer();await none.submit('a@example.test');
  assert.deepEqual(JSON.parse(none.calls[0].init.body).fields.map(f=>f.name),['email','windows_pc_owner','windows_claude_plan'],'an empty name is not sent');
});

test('the warnings can be read before the email, and stand above the install steps after it, in one copy',async()=>{
  const p=live(),care=p.part('care');
  p.click(p.jumps[0]);
  assert.ok(care.closest('.wx-foot')&&!care.closest('[hidden]'),'in the fold-out at every question');
  p.answer();await p.submit('a@example.test');
  assert.deepEqual([p.doc.querySelectorAll('[data-wx-care]').length,care.closest('.wx-foot'),care.closest('[hidden]')],[1,null,null]);
  const order=[...p.part('sheet').all()];
  assert.ok(order.indexOf(care)<order.indexOf(p.part('node')),'before the first button');
  assert.equal(p.part('summary').textContent,'What works and what does not');
});

test('the two steps carry the two addresses, in order',async()=>{
  const p=load(source,LIVE);
  assert.deepEqual(['node','guide'].map(n=>p.part(n).href),['','']);
  await p.submit('a@example.test');
  const buttons=p.part('sheet').querySelectorAll('a').filter(a=>a.classList.contains('wx-btn'));
  assert.deepEqual(buttons.map(a=>[a.textContent,a.href]),[['Get the Node.js installer',constant('WINDOWS_NODE_URL')],
    ['Open the guide',constant('WINDOWS_GUIDE_URL')]]);
  assert.match(constant('WINDOWS_NODE_URL'),/^https:\/\/nodejs\.org\/dist\/v22\.[\d.]+\/node-v22\.[\d.]+-x64\.msi$/);
  assert.ok(guide.includes('href="'+constant('WINDOWS_NODE_URL')+'"'),'the guide and the sign-up name the same installer');
});

function files(){
  const found=[];
  (function walk(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true})){
    if(['.git','node_modules','tests'].includes(e.name))continue;
    const p=path.join(dir,e.name);
    if(e.isDirectory())walk(p);else if(/\.(html|js|cjs|mjs|py|txt|xml|json|md|yml)$/.test(e.name))found.push(path.relative(root,p));
  }})(root);
  return found;
}

test('both pages load the one script once, by the same number, and the old copy is gone',()=>{
  const tag='<script src="/assets/windows-access.js?v=7" defer></script>';
  for(const [name,text] of Object.entries(PAGES))assert.deepEqual([text.split(tag).length-1,text.split('windows-access.js?').length-1],[1,1],name);
  assert.equal(fs.existsSync(path.join(root,'control/assets/windows-access.js')),false);
  // A browser that kept an older number would run the old script against the new page: no sheet at all.
  const users=files().filter(f=>/<script[^>]*windows-access\.js|control\/assets\/windows-access/.test(read(f)));
  assert.deepEqual(users.sort(),['control/index.html','index.html']);
  assert.ok(!/control\/assets\/windows-access|src="assets\/windows-access/.test(home+page));
});

test('it is a real dialog: named by its heading, a status line, every button at least 44px tall',()=>{
  const p=live(),sheet=p.part('sheet');
  assert.deepEqual(['role','aria-modal','tabindex'].map(k=>sheet.getAttribute(k)),['dialog','true','-1']);
  assert.equal(p.doc.querySelector('#'+sheet.getAttribute('aria-labelledby')).textContent,'COS for Windows');
  assert.equal(p.part('say').closest('[role="status"]').tag,'div');
  assert.equal(p.part('x').getAttribute('aria-label'),'Close');
  for(const id of p.part('email').getAttribute('aria-describedby').split(' '))assert.ok(p.doc.querySelector('#'+id),id);
  assert.match(CSS,/\.wx-sheet \.wx-x\{[^}]*width:44px;height:44px/);
  assert.match(CSS,/\.wx-sheet \.wx-btn\{[^}]*min-height:48px/);
  assert.match(CSS,/\.wx-open\{[^}]*height:44px;padding:0 18px;border-radius:10px/);
  assert.match(home,/\.amber-hero \.btn\.primary\{padding:0 18px;height:44px;/,'the homepage button is as tall as the Mac button beside it');
  assert.ok(home.includes('\n.btn{border-radius:10px}'));
  assert.match(CSS,/\.wx-sheet \.wx-pick button\{[^}]*min-height:60px/);
  for(const sel of ['wx-back','wx-foot summary'])assert.match(CSS,new RegExp('\\.wx-sheet \\.'+sel+'\\{[^}]*min-height:44px'));
  for(const b of sheet.querySelectorAll('button'))assert.ok(b.matches('.wx-x,.wx-btn,.wx-back')||b.closest('.wx-pick'));
});

test('it sits above the menu bar, the page behind stands still, and less motion means no slide',()=>{
  const z=(css,sel)=>Number(css.match(new RegExp(sel+'\\{[^}]*z-index:(\\d+)'))[1]);
  for(const text of [home,page])assert.ok(z(CSS,'\\n\\.wx-scrim')>z(text,'\\.nav')&&z(CSS,'\\n\\.wx-sheet')>z(CSS,'\\n\\.wx-scrim'));
  assert.ok(CSS.includes('\nhtml.wx-on body{overflow:hidden}\n'));
  assert.ok(CSS.includes('@media (prefers-reduced-motion:reduce){.wx-sheet,.wx-scrim,.wx-sheet .wx-fill{transition:none!important}}'));
  assert.ok(CSS.includes('@media (max-width:760px){'),'the whole screen on a phone');
});

test('its names and styles stay its own: every class, id and rule starts with wx-, and no section element',()=>{
  for(const m of HTML.matchAll(/\b(?:class|id)="([^"]*)"/g))for(const name of m[1].split(' '))assert.match(name,/^wx-/);
  assert.ok(!/<section|<style|\son\w+=/.test(HTML));
  const rules=[...CSS.replace(/@media[^{]*\{/g,'').matchAll(/([^{}]+)\{[^{}]*\}/g)].flatMap(m=>m[1].trim().split(','));
  assert.ok(rules.length>50);
  for(const rule of rules)assert.match(rule,/^(html)?\.wx-/);
  const used=new Set([...(HTML+source.slice(source.indexOf('const root'))+home).matchAll(/\bwx-[a-z]+/g)].map(m=>m[0]));
  for(const [name] of CSS.matchAll(/(?<=\.)wx-[a-z]+/g))assert.ok(used.has(name),name+' is styled and used');
});

test('what the sheet says: the approved words, the one promise to write that was on the picked design, no em dash and no arrow',()=>{
  const said=words(HTML);
  // The sentences the owner approved for the sign-up on 2026-12-22 stay on it, word for word: what it is, that it has
  // faults, what does not work, what Claude may do, and why a PC with files that must not leak is the wrong PC.
  for(const line of ['COS on Windows is in early testing. It needs Windows 11 on an Intel or AMD PC.',
    'You get a step-by-step guide, not an installer.',
    'Your guide is ready.','Two steps, in order.','If you have the test build, it shows how to move over.',
    'Today: COS chat in your browser. Meetings, voice, tasks and phone are still Mac only.',
    'Where should we write to you?','It is early. We will write when a better Windows version is out.',
    'You chat with COS in your browser, through Claude on your own PC. You need a paid Claude plan.',
    'Expect faults. When we wrote this, it had not been tried with a real Claude account.',
    'Your AI sessions Tasks and routines Meetings Voice Pictures, PDFs and videos Phone access Glasses Notifications Automatic updates',
    'On Windows Claude may read files and search the web, and COS does not let it run commands or change files, unless you set','COS_CLAUDE_TRUST_MODE',
    'Something Claude reads on the web can carry hidden instructions that try to make it read a file and send it somewhere. Do not use COS on a PC with files you could not afford to leak.',
    'On a work laptop, ask IT before you install anything.'])assert.ok(said.includes(line),line);
  // It says it will write, so the line under the form says the email is kept for that too.
  assert.equal(live().part('record').textContent,'We record your answers and your email to unlock the guide and to write to you about new Windows versions.');
  assert.match(HTML,/id="wx-small">[\s\S]*?<a href="\/privacy\/">Privacy policy<\/a><\/p>/);
  assert.ok(!/tester list|tell you about|reach you/i.test(source));
  assert.ok(!/https?:/.test(HTML),'no download address in the markup');
  for(const text of [source,...live().jumps.concat(live(HOME).jumps).map(j=>j.textContent)])assert.ok(!/[\u2013\u2014\u2190-\u21ff\u2794-\u27bf]|&(mdash|ndash|[lr]arr);|->/.test(text));
  assert.ok(guide.includes('Claude may read files and search the web. COS does not let it run commands or change files.'));
  assert.ok(guide.includes('Do not use COS on a PC with files you could not afford to leak.'));
  // The guide keeps the reason too (release gate, 2026-12-22).
  assert.ok(guide.includes('can carry hidden instructions that try to make it read one of your files and send it somewhere.'));
});

test('HubSpot’s tracking script is told to leave the form alone: a copy would record every sign-up twice, as a marketing contact',()=>{
  assert.match(source,/<form class="wx-form"[^>]* data-hs-do-not-collect[ >]/);
});
test('the sign-up posts to its own form, not to the pet gate’s, and says it is the Windows one',()=>{
  const pet=read('control/assets/pet-builder.js').match(/leadFormURL = '([^']*)'/)[1];
  assert.match(constant('WINDOWS_ACCESS_FORM_ID'),/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/);
  assert.ok(!pet.endsWith(constant('WINDOWS_ACCESS_FORM_ID')));
  assert.ok(source.includes("pageName: 'gotcos.com · COS Control · Windows test build'"));
});

test('the guide page stays out of search and only the sign-up links to it',()=>{
  assert.equal(constant('WINDOWS_GUIDE_URL'),'/control/windows/');
  assert.ok(guide.includes('<meta name="robots" content="noindex,follow">'));
  assert.ok(guide.includes('<link rel="canonical" href="https://www.gotcos.com/control/windows/">'));
  assert.deepEqual(files().filter(f=>read(f).includes('/control/windows')).sort(),['assets/windows-access.js','control/windows/index.html']);
});

// COS comes by name from npm since 7.0.204. A line that still names the file of the test build would install the old one.
test('the guide installs COS by name from npm, and nothing offers the file of the test build any more',()=>{
  const line='<div class="cmd"><code>npm.cmd install "@gotcos/glasses-server@windows"</code>';
  assert.equal(guide.split(line).length-1,3,'install, update, and move over from the test build');
  assert.ok(!guide.includes('glasses-server@latest'),'Windows testers get the version made for them');
  for(const text of [source,guide])assert.ok(!/\.tgz|releases\/download|PACKAGE_FILE_NAME|26 MB/.test(text));
  assert.ok(guide.indexOf('id="install"')<guide.indexOf('id="update-cos-later"')&&guide.indexOf('id="update-cos-later"')<guide.indexOf('id="move-over-from-the-test-build"'));
  // Nobody has done these on a PC yet, and the guide says so.
  for(const id of ['update-cos-later','move-over-from-the-test-build']){
    const from=guide.indexOf('id="'+id+'"');
    assert.ok(guide.slice(from,guide.indexOf('</section>',from)).includes('(not yet tried on a PC)'),id);
  }
});

test('the guide explains npm and PowerShell to someone who has used neither',()=>{
  assert.ok(guide.includes('If you have never used npm or PowerShell'));
  assert.ok(guide.indexOf('If you have never used npm or PowerShell')<guide.indexOf('Install (once)'));
  assert.ok(guide.includes('Click Copy, click inside the PowerShell window, press Ctrl+V, then press Enter.'));
});

test('the Windows buttons stand beside Download for Mac on both pages and in the npm card, and links elsewhere still lead here',()=>{
  const jumps=text=>[...text.matchAll(/<a [^>]*href="#windows-access"[^>]* data-windows-jump hidden>/g)].length;
  assert.deepEqual([jumps(home),jumps(page)],[1,2]);
  for(const [text,end] of [[home,'<div class="ah-stage">'],[page,'<div class="cx-stage">']]){
    const hero=text.slice(text.indexOf('<div class="ah-cta">'),text.indexOf(end)),mac=hero.indexOf('>Download for Mac</a>');
    assert.ok(mac>0&&/^>Download for Mac<\/a>\s*<a [^>]*data-windows-jump hidden>/.test(hero.slice(mac)),'right after the Mac button');
  }
  assert.ok(page.includes('[data-windows-jump][hidden]{display:none}'),'.btn sets display, so hidden needs its own rule on /control/');
  for(const p of ['index.html','docs/index.html'])assert.ok(read(p).includes('href="/control/#windows-access"'),p);
  assert.ok(read('llms.txt').includes('https://www.gotcos.com/control/#windows-access'));
});

test('the card is short again: no fold-out, form or steps, and with scripts off the address still names a sentence in it',()=>{
  const card=documentOf(page,false).querySelector('#windows-access');
  assert.equal(card.textContent,'Turn on JavaScript in your browser to get the Windows guide.');
  assert.deepEqual([card.up.tag,card.up.up.className,card.up.up.querySelector('h3').textContent],['noscript','path','Public npm server']);
  assert.equal(card.up.up.querySelectorAll('[data-windows-jump]').length,1);
  assert.equal(page.split('id="windows-access"').length-1,1);
  for(const gone of ['win-access','win-steps','win-flash','data-windows-gate','data-windows-links','cos:windows-access-shown','showNow'])assert.ok(!page.includes(gone)&&!source.includes(gone),gone);
});

test('the two cards share one height: nothing on the page sets it apart any more',()=>{
  assert.equal(page.split('class="paths"').length-1,1);
  const css=[...page.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(m=>m[1]).join('\n');
  const rules=[...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(m=>/\.paths?\b/.test(m[1])&&/align-(items|self|content)|(^|;)\s*(min-|max-)?height/.test(m[2]));
  assert.deepEqual(rules.map(m=>m[0]),[]);
});

// Found in the browser 2026-12-22: the section is light (.paper) and its outline buttons took dark ink,
// so "View on npm" could not be read on the dark card.
test('outline buttons on the dark cards take the card’s light ink',()=>{
  assert.ok(page.includes('.paper .path .btn.ghost{color:var(--fg);border-color:rgba(251,238,221,.42)}'));
  assert.ok(page.includes('.paper .btn.ghost{border-color:rgba(40,27,17,.28);color:var(--paper-ink)}'),'the rule it has to beat is still the one it was written against');
});

// Found in the browser 2026-12-22 at 375 x 812: a grid taller than five screens never shows a fifth of itself,
// the grid's fade-in never ran, and the visitor landed on blank cards.
test('the card grid also fades in when it reaches the middle of the screen, however tall it is',()=>{
  const grid=page.slice(page.indexOf("var grid=document.querySelector('#appliance .bento')"));
  assert.ok(grid.includes("whenSeen(grid,ink,.2);"));
  assert.ok(grid.includes("{rootMargin:'-49% 0px -49% 0px'}).observe(grid);"));
  assert.ok(grid.includes("if(inked)return;inked=true;"),'the two triggers run the fade-in once');
  assert.equal(page.split("AN.utils.set(c,{opacity:0})").length-1,1,'one place hides the tiles, and it is the one with both triggers');
});
