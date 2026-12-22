const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const source=read('control/assets/windows-access.js');
const page=read('control/index.html');
const block=page.match(/<details class="verify win-access" id="windows-access"[\s\S]*?<\/details>/)?.[0]||'';

const SET={WINDOWS_ACCESS_FORM_ID:'form-1',WINDOWS_TEST_BUILD_URL:'https://example.test/build.zip',WINDOWS_GUIDE_URL:'https://example.test/guide'};
function withConstants(values){
  let out=source;
  for(const [name,value] of Object.entries(values)){
    const next=out.replace(new RegExp(`(const ${name} = ')[^']*(')`),`$1${value}$2`);
    assert.notEqual(next,out,name+' is a named constant');
    out=next;
  }
  return out;
}
const unset=()=>withConstants({WINDOWS_ACCESS_FORM_ID:'SET_A',WINDOWS_TEST_BUILD_URL:'SET_B',WINDOWS_GUIDE_URL:'SET_C'});

function load(code,url,reply){
  const seen=[];
  const node=name=>({hidden:false,disabled:false,value:'',textContent:'',href:'',on:{},offsetWidth:0,flash:[],
    classList:{add(c){this.owner.flash.push('+'+c);},remove(c){this.owner.flash.push('-'+c);}},
    addEventListener(k,f){this.on[k]=f;},focus(){this.focused=true;},scrollIntoView(how){seen.push([name,how.block,how.behavior]);}});
  const parts={};
  for(const name of ['form','email','unlock','links','download','guide','node','status','heroJump','cardJump']){parts[name]=node(name);parts[name].classList.owner=parts[name];}
  parts.heroJump.hidden=parts.cardJump.hidden=true;
  parts.links.hidden=true;
  parts.form.elements={email:parts.email};
  parts.form.querySelector=()=>parts.unlock;
  const map={'[data-windows-gate]':parts.form,'[data-windows-links]':parts.links,'[data-windows-download]':parts.download,'[data-windows-guide]':parts.guide,'[data-windows-node]':parts.node,'[data-windows-status]':parts.status};
  const access={hidden:true,open:false,querySelector:s=>map[s],scrollIntoView(){seen.push(['access']);}};
  const moved=[];
  const calls=[],events=[],win={},told=[],watchers=[],timers=[];
  const u=new URL(url);
  const window={addEventListener(k,f){win[k]=f;},removeEventListener(k,f){if(win[k]===f)delete win[k];},gtag:(...a)=>events.push(a[1])};
  class ResizeObserver{constructor(f){this.f=f;this.on=null;watchers.push(this);}observe(e){this.on=e;}disconnect(){this.on=null;}}
  class Event{constructor(type){this.type=type;}}
  const body={name:'body'};
  const context={window,document:{querySelector:s=>s==='#windows-access'?access:null,querySelectorAll:s=>s==='[data-windows-jump]'?[parts.heroJump,parts.cardJump]:[],body,dispatchEvent(e){told.push(e.type);}},
    location:{hostname:u.hostname,search:u.search,hash:u.hash},history:{replaceState(a,b,to){moved.push(to);context.location.hash=to;}},
    URL,URLSearchParams,AbortController,JSON,Error,Event,ResizeObserver,
    setTimeout(f,ms){timers.push({f,ms,on:true});return timers.length;},clearTimeout(id){if(timers[id-1])timers[id-1].on=false;},
    fetch:async(to,init)=>{calls.push({to,init});return reply();}};
  vm.runInNewContext(code,context);
  const submit=async address=>{parts.email.value=address;await parts.form.on.submit({preventDefault(){}});};
  const click=jump=>{let stopped=false;jump.on.click({preventDefault(){stopped=true;}});return stopped;};
  return {access,parts,calls,events,win,context,submit,seen,moved,click,told,watchers,timers,body};
}
const LIVE='https://www.gotcos.com/control/';

test('a visitor sees nothing while any address is still a placeholder',()=>{
  assert.equal(load(unset(),LIVE,()=>({ok:true})).access.hidden,true);
  for(const name of Object.keys(SET)){
    const p=load(withConstants({...SET,[name]:'SET_LATER'}),LIVE,()=>({ok:true}));
    assert.equal(p.access.hidden,true,name);
    assert.equal(p.parts.form.on.submit,undefined,name);
  }
});

test('the public site ignores the preview flag',async()=>{
  assert.equal(load(unset(),LIVE+'?preview=windows-gate',()=>({ok:true})).access.hidden,true);
  const p=load(withConstants(SET),LIVE+'?preview=windows-gate',()=>({ok:true}));
  await p.submit('a@example.test');
  assert.deepEqual([p.calls.length,p.parts.download.href],[1,SET.WINDOWS_TEST_BUILD_URL]);
});

test('a local address never posts, even with every address set',async()=>{
  assert.equal(load(withConstants(SET),'http://127.0.0.1:8000/control/',()=>({ok:true})).access.hidden,true);
  const p=load(withConstants(SET),'http://localhost:8000/control/?preview=windows-gate',()=>({ok:true}));
  assert.equal(p.access.hidden,false);
  await p.submit('a@example.test');
  assert.deepEqual([p.calls.length,p.events.length,p.parts.links.hidden,p.parts.form.hidden],[0,0,false,true]);
  assert.deepEqual([p.parts.download.href,p.parts.guide.href],['#windows-access',SET.WINDOWS_GUIDE_URL]);
  p.click(p.parts.cardJump);
  assert.equal(p.events.length,0,'a local preview counts no click');
  assert.match(p.parts.status.textContent,/^Local preview\./);
});

test('the failure preview keeps the form and shows no download',async()=>{
  const p=load(unset(),'http://localhost:8000/control/?preview=windows-gate-fail',()=>({ok:true}));
  await p.submit('a@example.test');
  assert.deepEqual([p.calls.length,p.parts.links.hidden,p.parts.form.hidden,p.parts.unlock.disabled,p.parts.email.value],[0,true,false,false,'a@example.test']);
  assert.match(p.parts.status.textContent,/couldn’t confirm your email/);
});

test('an accepted email posts once, only the address, and then shows both links',async()=>{
  const p=load(withConstants(SET),LIVE+'?utm_source=x&secret=y',()=>({ok:true}));
  assert.equal(p.access.hidden,false);
  assert.equal(p.parts.download.href,'','no address before the email');
  await p.submit('  a@example.test ');
  assert.equal(p.calls.length,1);
  assert.equal(p.calls[0].to,'https://api.hsforms.com/submissions/v3/integration/submit/2474026/form-1');
  assert.deepEqual(JSON.parse(p.calls[0].init.body),{fields:[{name:'email',value:'a@example.test'}],
    context:{pageUri:'https://www.gotcos.com/control/?utm_source=x#windows-access',pageName:'gotcos.com · COS Control · Windows test build'}});
  assert.deepEqual([p.parts.download.href,p.parts.guide.href,p.parts.links.hidden,p.parts.form.hidden,p.parts.email.value],[SET.WINDOWS_TEST_BUILD_URL,SET.WINDOWS_GUIDE_URL,false,true,'']);
  assert.deepEqual(p.events,['windows_access_lead']);
});

test('a refused or unreachable HubSpot gives no download and lets the visitor try again',async()=>{
  for(const reply of [()=>({ok:false}),()=>{throw new Error('offline');}]){
    const p=load(withConstants(SET),LIVE,reply);
    await p.submit('a@example.test');
    assert.deepEqual([p.calls.length,p.parts.links.hidden,p.parts.form.hidden,p.parts.download.href,p.parts.unlock.disabled,p.events.length],[1,true,false,'',false,0]);
  }
});

test('a link to the form opens it',()=>{
  const p=load(withConstants(SET),LIVE+'#windows-access',()=>({ok:true}));
  assert.equal(p.access.open,true);
  const q=load(withConstants(SET),LIVE,()=>({ok:true}));
  assert.equal(q.access.open,false);
  q.context.location.hash='#windows-access';q.win.hashchange();
  assert.equal(q.access.open,true);
});

test('the page carries one hidden form, the pet gate’s own words about the email, and links to it',()=>{
  assert.equal(page.split('id="windows-access"').length-1,1);
  assert.match(block,/^<details class="verify win-access" id="windows-access" hidden>/);
  const words='We record your email to unlock the download.';
  assert.equal(page.match(/id="pet-pack-email-help">([^<]*)/)[1].startsWith(words),true);
  assert.equal(block.match(/id="windows-access-email-help">([^<]*)/)[1].trim(),words);
  assert.ok(block.includes('<a href="/privacy/">Privacy policy</a>'));
  assert.ok(!/https?:/.test(block),'no download address in the markup');
  assert.equal(page.split('assets/windows-access.js').length-1,1);
  assert.ok(page.includes('href="#windows-access"'));
  for(const p of ['index.html','docs/index.html'])assert.ok(read(p).includes('href="/control/#windows-access"'),p);
});

test('only the open Windows fold-out lets the two cards differ in height',()=>{
  assert.equal(page.split('class="paths"').length-1,1);
  const css=[...page.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(m=>m[1]).join('\n');
  const rules=[...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(m=>/\.paths?\b/.test(m[1])&&/align-(items|self|content)|(^|;)\s*(min-|max-)?height/.test(m[2]));
  assert.deepEqual(rules.map(m=>m[1].replace(/\/\*[\s\S]*?\*\//g,'').trim()+'{'+m[2]+'}'),['.paths:has(#windows-access[open]){align-items:start}']);
  const pair=page.slice(page.indexOf('class="paths"'),page.indexOf('class="tile t-match"'));
  assert.ok(pair.includes('class="path recommended"')&&pair.includes('id="windows-access"')&&pair.includes('<summary>Verify this download</summary>'));
});

const constant=name=>source.match(new RegExp(`const ${name} = '([^']*)';`))[1];
const guide=read('control/windows/index.html');

test('the sign-up posts to the pet gate’s form and says it is the Windows one',()=>{
  const pet=read('control/assets/pet-builder.js').match(/leadFormURL = '([^']*)'/)[1];
  assert.equal('https://api.hsforms.com/submissions/v3/integration/submit/2474026/'+constant('WINDOWS_ACCESS_FORM_ID'),pet);
  assert.ok(source.includes("pageName: 'gotcos.com · COS Control · Windows test build'"));
});

test('the sign-up says what Claude may do, and what the download is',()=>{
  assert.ok(block.includes('In this build Claude may read files and search the web, and COS does not let it run commands or change files, unless you set <code>COS_CLAUDE_TRUST_MODE</code>.'));
  assert.ok(guide.includes('Claude may read files and search the web. COS does not let it run commands or change files.'));
  // The release gate asked for this warning in both places (2026-12-22).
  assert.ok(block.includes('Something Claude reads on the web can carry hidden instructions that try to make it read a file and send it somewhere. Do not use this build on a PC with files you could not afford to leak.'));
  assert.ok(guide.includes('Do not use this build on a PC with files you could not afford to leak.'));
  assert.ok(block.includes('>Download the package file</a>'));
  assert.ok(block.includes('You get a package file and a step-by-step guide, not an installer.'));
  assert.ok(!/\bzip\b/i.test(block+source));
});

test('the guide page stays out of search and only the sign-up links to it',()=>{
  assert.equal(constant('WINDOWS_GUIDE_URL'),'/control/windows/');
  assert.ok(guide.includes('<meta name="robots" content="noindex,follow">'));
  assert.ok(guide.includes('<link rel="canonical" href="https://www.gotcos.com/control/windows/">'));
  const root=path.join(__dirname,'..'),found=[];
  (function walk(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true})){
    if(['.git','node_modules','tests'].includes(e.name))continue;
    const p=path.join(dir,e.name);
    if(e.isDirectory())walk(p);
    else if(/\.(html|js|txt|xml|json|md)$/.test(e.name)&&fs.readFileSync(p,'utf8').includes('/control/windows'))found.push(path.relative(root,p));
  }})(root);
  assert.deepEqual(found.sort(),['control/assets/windows-access.js','control/windows/index.html']);
});

// Red on purpose until the package file has a name: this branch goes live, so it may not go live half filled.
test('ready to go live: the download address and the guide name the same package file',()=>{
  const url=constant('WINDOWS_TEST_BUILD_URL');
  const m=url.match(/^https:\/\/github\.com\/ukaoma\/cos-starter\/releases\/download\/windows-test-2026-12-22\/([A-Za-z0-9][A-Za-z0-9._-]*\.tgz)$/);
  assert.ok(m,'WINDOWS_TEST_BUILD_URL is not filled in: '+url);
  assert.equal(guide.split('PACKAGE_FILE_NAME').length-1,0,'PACKAGE_FILE_NAME is still in the guide page');
  assert.ok(guide.includes('Downloads\\'+m[1]+'"'),'the guide installs another file than the sign-up offers');
});

// Miles 2026-12-22: the sign-up was hard to see. A button at the top takes the visitor to the email field and lights it up.
const pageJumps=[...page.matchAll(/<a class="[^"]*" href="#windows-access" data-windows-jump hidden>([^<]*)<\/a>/g)];

test('the page has a Windows button at the top and in the card, both hidden until the sign-up can be used',()=>{
  assert.deepEqual(pageJumps.map(m=>m[1]),['Get the Windows test build','Get the Windows test build']);
  assert.equal(page.split('data-windows-jump').length-1,3,'two buttons and one style rule');
  const hero=page.slice(page.indexOf('<div class="ah-cta">'),page.indexOf('<div class="cx-stage">'));
  assert.ok(hero.includes('data-windows-jump'),'one is in the top section, beside Download for Mac');
  assert.ok(hero.indexOf('>Download for Mac</a>')<hero.indexOf('data-windows-jump'),'the Mac button stays first');
  const card=page.slice(page.indexOf('<h3>Public npm server</h3>'),page.indexOf('id="windows-access"'));
  assert.ok(card.includes('data-windows-jump'),'one is in the card, above the fold-out');
  assert.ok(page.includes('[data-windows-jump][hidden]{display:none}'),'.btn sets display, so hidden needs its own rule');
  for(const url of [LIVE,'http://localhost:8000/control/']){
    const off=load(url===LIVE?unset():withConstants(SET),url,()=>({ok:true}));
    assert.deepEqual([off.parts.heroJump.hidden,off.parts.cardJump.hidden,off.parts.heroJump.on.click],[true,true,undefined],url);
  }
  const on=load(withConstants(SET),LIVE,()=>({ok:true}));
  assert.deepEqual([on.parts.heroJump.hidden,on.parts.cardJump.hidden],[false,false]);
});

test('a click on the button opens the fold-out, brings the email field to the middle, lights it and puts the cursor in it',()=>{
  const p=load(withConstants(SET),LIVE,()=>({ok:true}));
  assert.equal(p.click(p.parts.heroJump),true,'the click does not jump to the top of the fold-out');
  assert.equal(p.access.open,true);
  assert.deepEqual(p.seen,[['form','center','instant']],'the form, not the fold-out, which is taller than a screen');
  assert.deepEqual(p.parts.email.flash,['-win-flash','+win-flash']);
  assert.equal(p.parts.email.focused,true);
  assert.deepEqual([p.moved,p.events],[['#windows-access'],['windows_access_jump']]);
  p.click(p.parts.cardJump);
  assert.deepEqual(p.parts.email.flash,['-win-flash','+win-flash','-win-flash','+win-flash'],'a second click pulses again');
  assert.equal(p.moved.length,1,'the address is set once');
});

test('arriving by link lights the field without the cursor, so a phone keeps its keyboard down',()=>{
  const p=load(withConstants(SET),LIVE+'#windows-access',()=>({ok:true}));
  assert.deepEqual(p.seen,[['form','center','instant']]);
  assert.deepEqual([p.parts.email.flash,p.parts.email.focused],[['-win-flash','+win-flash'],undefined]);
});

test('the page jumps to the field and never glides, and the pulse rests for a visitor who asked for less motion',()=>{
  // html has scroll-behavior:smooth, so anything but 'instant' glides some 14,000 px on a phone and lands beside the field.
  assert.ok(/html\{[^}]*scroll-behavior:smooth/.test(page),'the page still glides by default, which is why the jump says instant');
  assert.equal(source.split('scrollIntoView(').length-1,2,'the jump, and the hold that repeats it');
  assert.equal(source.split("scrollIntoView({ block: 'center', behavior: 'instant' })").length-1,2);
  assert.ok(page.includes('@media(prefers-reduced-motion:reduce){.win-access input.win-flash{animation:none}}'));
});

test('after the email the button leads to the three steps, and the first is the installer the guide names',async()=>{
  const p=load(withConstants(SET),LIVE,()=>({ok:true}));
  assert.equal(p.parts.node.href,'','no installer address before the email');
  await p.submit('a@example.test');
  assert.equal(p.parts.node.href,constant('WINDOWS_NODE_URL'));
  assert.equal(p.parts.node.focused,true);
  assert.equal(p.parts.status.textContent,'Your download is ready. Do the three steps in order.');
  p.seen.length=0;p.click(p.parts.cardJump);
  assert.deepEqual(p.seen,[['links','center','instant']]);
  assert.deepEqual([p.parts.email.flash,p.parts.email.focused],[[],undefined],'the hidden field is left alone');
  assert.match(constant('WINDOWS_NODE_URL'),/^https:\/\/nodejs\.org\/dist\/v22\.[\d.]+\/node-v22\.[\d.]+-x64\.msi$/);
  assert.ok(guide.includes('href="'+constant('WINDOWS_NODE_URL')+'"'),'the guide and the sign-up name the same installer');
  const steps=block.match(/<ol class="win-steps" data-windows-links hidden>([\s\S]*?)<\/ol>/)[1];
  assert.deepEqual([...steps.matchAll(/<strong>([^<]*)<\/strong>/g)].map(m=>m[1]),['Install Node.js.','Download COS.','Follow the guide.']);
  assert.deepEqual([...steps.matchAll(/data-windows-(\w+)/g)].map(m=>m[1]),['node','download','guide'],'each step has its own button, in order');
});

test('the guide explains npm and PowerShell to someone who has used neither',()=>{
  assert.ok(guide.includes('If you have never used npm or PowerShell'));
  assert.ok(guide.indexOf('If you have never used npm or PowerShell')<guide.indexOf('Install (once)'));
  assert.ok(guide.includes('Click Copy, click inside the PowerShell window, press Ctrl+V, then press Enter.'));
});

// Found in the browser 2026-12-22: the section is light (.paper) and its outline buttons took dark ink,
// so "View on npm" and the guide button could not be read on the dark card.
test('outline buttons on the dark cards take the card’s light ink',()=>{
  assert.ok(page.includes('.paper .path .btn.ghost{color:var(--fg);border-color:rgba(251,238,221,.42)}'));
  assert.ok(page.includes('.paper .btn.ghost{border-color:rgba(40,27,17,.28);color:var(--paper-ink)}'),'the rule it has to beat is still the one it was written against');
  assert.ok(page.indexOf('.paper .path .btn.ghost{')>0);
  assert.ok(page.includes('.win-steps li a.btn{display:flex;width:fit-content;margin-top:8px;text-decoration:none}'),'a button in a list item is not underlined like a text link');
});

// Found in the browser 2026-12-22 at 375 x 812: with the fold-out open the grid is 4260 px tall, so a fifth of it
// (852 px) never fits on the screen, the grid's fade-in never ran, and the visitor landed on blank cards.
test('the card grid also fades in when it reaches the middle of the screen, however tall it is',()=>{
  const grid=page.slice(page.indexOf("var grid=document.querySelector('#appliance .bento')"));
  assert.ok(grid.includes("whenSeen(grid,ink,.2);"));
  assert.ok(grid.includes("{rootMargin:'-49% 0px -49% 0px'}).observe(grid);"));
  assert.ok(grid.includes("if(inked)return;inked=true;"),'the two triggers run the fade-in once');
  assert.equal(page.split("AN.utils.set(c,{opacity:0})").length-1,1,'one place hides the tiles, and it is the one with both triggers');
});

// The script changed on 2026-12-22 and the page loads it by a numbered address. A browser that kept ?v=1 would run
// the old script against the new page: no button, no steps.
test('the page asks for the newest version of the sign-up script',()=>{
  assert.ok(page.includes('assets/windows-access.js?v=3"'),'the script changed again after the first publish, so the number went up again');
  assert.ok(!/windows-access\.js\?v=[12]"/.test(page));
});

// Seen on the live site at 375 x 812 on 2026-12-22: the jump landed on the field, then pictures and scripts above it
// kept arriving and pushed the form below the fold; and the cards took seconds to draw in around it.
test('the form is held in the middle while the page finishes loading, and let go when the visitor moves the page',()=>{
  for(const kind of ['wheel','touchstart','keydown','pointerdown']){
    const p=load(withConstants(SET),LIVE+'#windows-access',()=>({ok:true}));
    assert.equal(p.watchers.length,1);
    assert.equal(p.watchers[0].on,p.body,'it watches the page growing');
    p.seen.length=0;p.watchers[0].f();p.watchers[0].f();
    assert.deepEqual(p.seen,[['form','center','instant'],['form','center','instant']],'each time the page grows, the form goes back to the middle');
    assert.equal(typeof p.win[kind],'function',kind);
    p.win[kind]();
    assert.equal(p.watchers[0].on,null,kind+' lets go');
    for(const k of ['wheel','touchstart','keydown','pointerdown'])assert.equal(p.win[k],undefined,k+' listener removed');
  }
});

test('the hold ends by itself after 8 seconds, and a second jump does not leave two holds',()=>{
  const p=load(withConstants(SET),LIVE,()=>({ok:true}));
  p.click(p.parts.heroJump);
  const first=p.watchers[0],timer=p.timers.find(x=>x.ms===8000&&x.on);
  assert.ok(first.on&&timer);
  p.click(p.parts.cardJump);
  assert.equal(first.on,null,'the first hold was let go');
  assert.equal(timer.on,false,'and its timer cleared');
  assert.equal(p.watchers.length,2);
  const second=p.timers.filter(x=>x.ms===8000&&x.on);
  assert.equal(second.length,1);
  second[0].f();
  assert.equal(p.watchers[1].on,null,'8 seconds on, it lets go');
  assert.equal(p.win.keydown,undefined);
});

test('a browser without ResizeObserver still jumps, it only does not hold',()=>{
  const p=load(withConstants(SET).replace("typeof ResizeObserver !== 'function'","true"),LIVE,()=>({ok:true}));
  p.click(p.parts.heroJump);
  assert.deepEqual([p.seen.length,p.watchers.length,p.parts.email.focused],[1,0,true]);
  assert.ok(source.includes("if (typeof ResizeObserver !== 'function') return;"));
});

test('a jump tells the card grid to stand still, and the grid shows its cards at once',()=>{
  const p=load(withConstants(SET),LIVE,()=>({ok:true}));
  assert.deepEqual(p.told,[]);
  p.click(p.parts.heroJump);
  assert.deepEqual(p.told,['cos:windows-access-shown']);
  const q=load(withConstants(SET),LIVE+'#windows-access',()=>({ok:true}));
  assert.deepEqual(q.told,['cos:windows-access-shown'],'arriving by link tells it too');
  const grid=page.slice(page.indexOf("var grid=document.querySelector('#appliance .bento')"));
  const show=grid.slice(grid.indexOf('function showNow(){'),grid.indexOf("document.addEventListener('cos:windows-access-shown',showNow);"));
  assert.ok(show.length>0,'the grid listens for exactly that name');
  for(const part of ["inked=true;","finish(tl);","grid.classList.remove('bt-pre');","svgs.forEach(function(x){x.remove();});","e.style.opacity='';"])assert.ok(show.includes(part),part);
  // The sign-up script is deferred and the grid's script is inline, so the grid is listening before the first jump.
  assert.ok(/<script src="assets\/windows-access\.js\?v=\d+" defer><\/script>/.test(page));
});
