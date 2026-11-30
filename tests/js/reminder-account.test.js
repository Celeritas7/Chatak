// SEC1-A: actual Chatak Component + scoped client factory + shared scripts.
// Inject only native data fixtures, Auth and transport; no hosted requests.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'../..'),fixtureRoot=path.join(root,'.github/fixtures/sec1');
const manifest=JSON.parse(fs.readFileSync(path.join(fixtureRoot,'manifest.json'),'utf8'));
const html=fs.readFileSync(path.join(root,'index.html'),'utf8'),apiSource=fs.readFileSync(path.join(root,'js/chatak-api.js'),'utf8');
const original=html.match(/<script type="text\/x-dc"[^>]*>([\s\S]*?)<\/script>/)[1];
const script=original.replace("import('./js/chatak-api.js?v=sec1-reminders')","window.fixtureImport()");
assert.notEqual(script,original,'inject only the actual API module import');
const factorySource=apiSource.match(/export (function createReminderClient\(accessToken\) \{[\s\S]*?\n\})/)[1];
const A='fixture-owner-a',B='fixture-owner-b';
const session=(owner,revision=1)=>owner?{user:{id:owner,email:owner+'@example.test'},access_token:'synthetic:'+owner+':'+revision}:null;
const deferred=()=>{let resolve,reject;const promise=new Promise((r,j)=>{resolve=r;reject=j;});return {promise,resolve,reject};};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(predicate,label){for(let i=0;i<300;i++){const x=predicate();if(x)return x;await sleep(10);}assert.fail('Timed out: '+label);}
const panel=w=>w.document.querySelector('[data-akatsuki-broadcast-panel]')?.shadowRoot;
const feed=w=>w.document.querySelector('[data-akatsuki-broadcast]')?.shadowRoot;
const button=(root,text)=>[...(root?.querySelectorAll('button')||[])].find(b=>b.textContent===text);
const due=(owner,id,title)=>({user_id:owner,id,title,category:'general',state:'scheduled',show_at:new Date(Date.now()-5000).toISOString(),due_at:new Date(Date.now()-5000).toISOString()});

async function fixture(){
  const {Window}=await import('happy-dom'),w=new Window({url:'https://chatak-fixture.test/'});
  const calls=[],clients=[],listeners=new Set(),pending=[],errors=[],native=[];
  let auth=session(A),sessionRead=null,roleRead=null,watchRead=null,logoutRead=null,hold=null,failRole=false,reloads=0;
  const rows={[A]:[],[B]:[]},product={id:'soap-a',name:'Fixture soap'};
  const install=(file)=>{
    const bytes=fs.readFileSync(path.join(fixtureRoot,file.path));
    assert.equal(bytes.length,file.bytes);
    assert.equal(crypto.createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),file.gitBlobSha);
    w.eval(bytes.toString('utf8'));
  };
  for(const file of manifest.files)install(file);
  const change=(owner,revision=1,event=owner?'SIGNED_IN':'SIGNED_OUT')=>{
    auth=session(owner,revision);for(const cb of [...listeners])cb(event,auth);
  };
  const nativeDb={auth:{onAuthStateChange(cb){listeners.add(cb);return {data:{subscription:{unsubscribe(){listeners.delete(cb);}}}};}}};
  function transport(tokenFn,options){
    const invoke=async(name,args,mode)=>{
      // Resolve the callback after a controllable asynchronous boundary, like
      // a client obtaining its access token before dispatch.
      if(hold?.key==='token:'+name){const h=hold;hold=null;h.seen.resolve();await h.release.promise;}
      const token=await tokenFn(),owner=token.split(':')[1];
      const call={name,args,mode,token,owner};calls.push(call);
      let data=name==='akatsuki_broadcast_feed'?rows[owner]||[]:null;
      if(name==='akatsuki_broadcasts')data=[];
      if(mode==='list'&&data===null)data=[];
      if(name==='akatsuki_app_task_save')data='saved-occurrence';
      if(name==='akatsuki_broadcast_done')rows[owner]=(rows[owner]||[]).filter(r=>r.id!==args.p_id);
      const result={data:structuredClone(data),error:null};
      if(hold?.key===name){const h=hold;hold=null;pending.push(h);h.seen.resolve(call);await h.release.promise;}
      return result;
    };
    const client={rpc:(name,args={})=>invoke(name,args,'rpc'),from(table){
      const filters=[];const q={select(){return q;},eq(k,v){filters.push([k,v]);return q;},in(){return q;},is(){return q;},not(){return q;},order(){return q;},limit(){return q;},
        maybeSingle:()=>invoke(table,filters,'single'),then:(resolve,reject)=>invoke(table,filters,'list').then(resolve,reject)};
      return q;
    }};
    clients.push({client,tokenFn,options});return client;
  }
  // Use the production createReminderClient factory, with a synthetic createClient.
  const create=w.eval('(function(createClient,CHATAK_CONFIG,isConfigured){'+factorySource+'\nreturn createReminderClient;})')(
    (_url,_key,options)=>transport(options.accessToken,options),{url:'https://fixture.invalid',anonKey:'fixture'},()=>true);
  const api={db:nativeDb,createReminderClient:create,
    session:async()=>sessionRead?sessionRead.promise:auth,
    getRole:async()=>roleRead?roleRead.promise:(failRole?null:{role:'editor'}),
    signOut:async()=>{if(logoutRead)return logoutRead.promise;change(null);return {error:null};},
    getStores:async()=>[],getWatchlist:async()=>watchRead?watchRead.promise:[product],getHistory:async()=>[]};
  w.CHATAK_CONFIG={url:'https://fixture.invalid',anonKey:'fixture'};
  w.fixtureImport=async()=>api;
  w.DCLogic=class{constructor(){this.props={};}setState(p,cb){this.state={...this.state,...(typeof p==='function'?p(this.state):p)};cb?.();}forceUpdate(){}};
  w.React={createRef:()=>({current:null})};
  const Component=w.eval(script+'\nComponent');
  const c=new Component();
  c.reloadAfterAccountChange=()=>{reloads++;};
  for(const method of ['loadMatrix','loadCompare','loadNotifier','pushRefresh'])c[method]=()=>{native.push(method);};
  c.adapt=p=>({dd:{id:p.id,name:p.name}});
  const arm=key=>{assert.equal(hold,null);hold={key,seen:deferred(),release:deferred()};return hold;};
  return {w,c,api,calls,clients,listeners,rows,product,errors,native,change,arm,
    setSessionRead:d=>{sessionRead=d;},setRoleRead:d=>{roleRead=d;},setWatchRead:d=>{watchRead=d;},
    setLogoutRead:d=>{logoutRead=d;},denyRole:()=>{failRole=true;},get reloads(){return reloads;},
    async close(){c.stopReminderLifecycle();hold?.release.resolve();for(const p of pending)p.release.resolve();await w.happyDOM.abort();}};
}
test('SEC1 Chatak admission, one scoped transport and same-owner refresh; product identity and ordinary native state preserved',async()=>{
  const f=await fixture(),{w,c,product,clients,calls}=f;
  try{
    await c.loadLive();
    assert.equal(c.state.live.status,'ready');assert.equal(clients.length,1);assert.equal(f.listeners.size,1);
    const ticket=c.reminderTicket(),h=c._reminderFeed;
    assert(c.reminderProductCurrent(ticket,product));assert(!c.reminderProductCurrent(ticket,{id:'sample-id'}));
    assert.equal(await clients[0].tokenFn(),'synthetic:'+A+':1');
    assert.equal(clients[0].options.auth.persistSession,false);assert.equal(clients[0].options.auth.autoRefreshToken,false);
    assert.equal(clients[0].options.global.headers['x-akatsuki-app'],'chatak');
    await c.openProductReminder(ticket,product);
    const root=panel(w),save=await until(()=>button(root,'Add task'),'editor');
    const title=root.querySelector('input[placeholder="What needs doing"]');title.value='Unsaved draft';
    f.change(A,2,'TOKEN_REFRESHED');
    assert(c.reminderCurrent(ticket));assert.equal(c._reminderFeed,h);assert.equal(clients.length,1);assert.equal(panel(w),root);assert.equal(title.value,'Unsaved draft');
    assert.equal(await clients[0].tokenFn(),'synthetic:'+A+':2');
    save.click();await until(()=>calls.some(x=>x.name==='akatsuki_app_task_save'),'current save');
    const call=calls.find(x=>x.name==='akatsuki_app_task_save');
    assert.equal(call.token,'synthetic:'+A+':2');assert.equal(call.args.p_source_task_id,'product:soap-a');assert.equal(call.args.p_source_app,'chatak');
    assert.equal(call.args.p_title,'Unsaved draft');assert.equal(call.args.p_expected_id,null);
    assert.equal(f.reloads,0);assert.deepEqual(f.native,['loadMatrix','loadCompare','loadNotifier','pushRefresh']);
    assert.equal(c._live.products[0].dd.id,'soap-a');
  }finally{await f.close();}
});

test('SEC1 direct account replacement fences delayed feed, retained editor and token retrieval; only actual owner change reloads',async()=>{
  const f=await fixture(),{w,c,product,clients,calls,rows}=f;
  try{
    rows[A]=[due(A,'a-occurrence','Owner A private')];rows[B]=[due(B,'b-occurrence','Owner B private')];
    const oldFeed=f.arm('akatsuki_broadcast_feed');
    await c.loadLive();await oldFeed.seen.promise;
    const ticket=c.reminderTicket();await c.openProductReminder(ticket,product);
    const root=panel(w),save=await until(()=>button(root,'Add task'),'old editor');
    root.querySelector('input[placeholder="What needs doing"]').value='Owner A intent';
    // Token retrieval can also be delayed before a request is dispatched.
    const oldToken=f.arm('token:akatsuki_app_task_save');
    save.click();await oldToken.seen.promise;
    f.change(B);
    assert.equal(c.reminderCurrent(ticket),false);assert.equal(panel(w),undefined);assert.equal(feed(w),undefined);
    assert.equal(c._reminderFeed,null);assert.equal(c._taskPanel,null);assert.equal(c._session,null);
    oldToken.release.resolve();oldFeed.release.resolve();
    await assert.rejects(clients[0].tokenFn(),/account changed/);
    await sleep(40);assert.equal(feed(w),undefined);assert.equal(panel(w),undefined);assert.equal(calls.some(x=>x.name==='akatsuki_app_task_save'),false);
    save.click();await c.openProductReminder(ticket,product);assert.equal(panel(w),undefined);
    assert.equal(calls.some(x=>x.owner===B),false);
    await until(()=>f.reloads===1,'replacement reload');
    // Even A→B→A before the reload cannot resurrect the old epoch.
    f.change(A,3);assert.equal(c.reminderCurrent(ticket),false);await c.loadLive();assert.equal(clients.length,1);
    assert.equal(f.reloads,1);
  }finally{await f.close();}
});

test('SEC1 old save/read acknowledgements after logout are inert, and signed-out transport cannot fall back',async()=>{
  const f=await fixture(),{w,c,product,calls,clients}=f;
  try{
    await c.loadLive();const ticket=c.reminderTicket();
    await c.openProductReminder(ticket,product);const old=panel(w),save=await until(()=>button(old,'Add task'),'editor');
    const ack=f.arm('akatsuki_app_task_save');save.click();const dispatched=await ack.seen.promise;assert.equal(dispatched.owner,A);
    const logout=deferred();f.setLogoutRead(logout);
    const signingOut=c.signOutLive();assert.equal(panel(w),undefined);assert.equal(feed(w),undefined);assert.equal(c.reminderCurrent(ticket),false);
    f.change(null);ack.release.resolve();logout.resolve({error:null});await signingOut;
    await sleep(30);assert.equal(c.state.live.status,'signin');assert.equal(c.state.reminderError,'');
    save.click();await c.openProductReminder(ticket,product);assert.equal(calls.filter(x=>x.name==='akatsuki_app_task_save').length,1);
    await assert.rejects(clients[0].tokenFn(),/account changed/);assert.equal(f.reloads,0);
  }finally{await f.close();}
});

test('SEC1 stale initial session, admission and watchlist responses cannot start or restore a previous scope; denied admission starts no feed',async()=>{
  for(const stage of ['session','role','watch','denied','unmount','failed-logout']){
    const f=await fixture(),{c,w,clients}=f;
    try{
      if(stage==='denied'){f.denyRole();await c.loadLive();assert.equal(clients.length,0);assert.equal(c.state.live.status,'signin');assert.match(c.state.authError,/does not have access/);continue;}
      if(stage==='failed-logout'){
        await c.loadLive();const d=deferred();f.setLogoutRead(d);const p=c.signOutLive();d.resolve({error:{message:'synthetic error'}});await p;
        assert.match(c.state.authError,/could not be confirmed/);assert.equal(c.reminderTicket(),null);await c.loadLive();assert.equal(clients.length,1);continue;
      }
      const d=deferred();
      if(stage==='session')f.setSessionRead(d);
      if(stage==='role'||stage==='unmount')f.setRoleRead(d);
      if(stage==='watch')f.setWatchRead(d);
      const load=c.loadLive();await until(()=>f.listeners.size===1,'Auth observation');
      if(stage==='session'){
        // INITIAL_SESSION from B outranks the older A getSession result.
        f.change(B);d.resolve(session(A));await load;
        assert.equal(c._reminderOwner,B);assert.equal(c._session.user.id,B);assert.equal(clients.length,1);assert.equal(await clients[0].tokenFn(),'synthetic:'+B+':1');
      }else{
        await until(()=>c._reminderOwner===A,'owner A observed');
        if(stage==='watch')await until(()=>clients.length===1,'admitted before watch read');
        if(stage==='unmount')c.componentWillUnmount();else f.change(B);
        d.resolve(stage==='watch'?[{id:'private-a',name:'Private A'}]:{role:'editor'});
        await load;assert.equal(c._reminderFeed,null);assert.equal(panel(w),undefined);assert.equal(feed(w),undefined);
        if(stage!=='watch')assert.equal(clients.length,0);
        if(stage==='unmount')assert.equal(f.listeners.size,0);
        else assert.equal(c._live,null);
      }
    }finally{await f.close();}
  }
});

test('SEC1 no import-time feed; same native client preserved; only scoped product entry uses guard',()=>{
  assert.doesNotMatch(apiSource,/AkatsukiBroadcast\s*\(\s*db/);
  assert.match(apiSource,/export const hub = db &&/);
  assert.match(html,/canRemindProduct: L\.status==='ready' && this\.reminderProductCurrent\(reminderTicket,p\)/);
  assert.match(html,/remindProduct: \(\)=>this\.openProductReminder\(reminderTicket,p\)/);
  assert.match(html,/componentWillUnmount\(\) \{\s*this\.stopReminderLifecycle\(\)/);
  assert.match(html,/document\.addEventListener\('load',this\._reminderAssetReady,true\)/);
  console.log('PASS SEC1 Chatak owner-epoch correction: exact product reminder transport, admission and token refresh, stale feed/save/read/token and native load fencing, explicit logout/unmount and owner replacement');
});
