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
  const node=()=>({hidden:false,disabled:false,value:'',textContent:'',href:'',on:{},addEventListener(k,f){this.on[k]=f;},focus(){this.focused=true;}});
  const parts={form:node(),email:node(),unlock:node(),links:node(),download:node(),guide:node(),status:node()};
  parts.links.hidden=true;
  parts.form.elements={email:parts.email};
  parts.form.querySelector=()=>parts.unlock;
  const map={'[data-windows-gate]':parts.form,'[data-windows-links]':parts.links,'[data-windows-download]':parts.download,'[data-windows-guide]':parts.guide,'[data-windows-status]':parts.status};
  const access={hidden:true,open:false,querySelector:s=>map[s],scrollIntoView(){}};
  const calls=[],events=[],win={};
  const u=new URL(url);
  const window={addEventListener(k,f){win[k]=f;},gtag:(...a)=>events.push(a[1])};
  const context={window,document:{querySelector:s=>s==='#windows-access'?access:null},location:{hostname:u.hostname,search:u.search,hash:u.hash},
    URL,URLSearchParams,AbortController,setTimeout,clearTimeout,JSON,Error,
    fetch:async(to,init)=>{calls.push({to,init});return reply();}};
  vm.runInNewContext(code,context);
  const submit=async address=>{parts.email.value=address;await parts.form.on.submit({preventDefault(){}});};
  return {access,parts,calls,events,win,context,submit};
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
