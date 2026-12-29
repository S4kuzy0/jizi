'use strict';
(function(J){
  // Only text, source identifiers and choices belong to a work. Personal
  // scans live in a separate database and never travel with the draft.
  const key='jizi.studio.v1',clone=v=>JSON.parse(JSON.stringify(v));
  const member=(v,list)=>list.includes(v)?v:list[0];
  const str=(v,n=160)=>typeof v==='string'?Array.from(v).slice(0,n).join(''):'';
  const value=(v,lo,hi,def=0)=>Number.isFinite(v)?J.clamp(v,lo,hi):def;
  const validPaper=p=>typeof p==='string'&&(['rice','cream','white','clear'].includes(p)||/^#[a-f0-9]{6}$/i.test(p));
  function state(input){
    if(!input||typeof input.text!=='string'||Array.from(input.text).length>1600)throw Error('题字应在 1,600 字符以内。');
    const o=input.options||{},edits={},design=J.design(input.design||{});
    const options={
      book:str(o.book)||'auto',artist:str(o.artist)||'auto',script:str(o.script)||'auto',
      mode:member(o.mode,['script','strict','works']),preferMi:o.preferMi!==false,useStyles:!!o.useStyles,
      breaks:member(o.breaks,['phrase','pause','flow']),limit:Math.round(value(o.limit,0,28)),
      tracking:value(o.tracking,-17,40),gutterOffset:value(o.gutterOffset,-34,66),margin:value(o.margin,35,140,73),
      alignment:member(o.alignment,['top','center']),rhythm:o.rhythm!==false,
      manner:member(o.manner,['natural','calm','open','cursive']),format:design.format,
      strategy:member(o.strategy,['auto','single','flow']),edition:Math.floor(value(o.edition,0,10000000))
    };
    for(const [n,entry] of Object.entries(input.edits||{})){
      if(!/^(0|[1-9]\d{0,3})$/.test(n)||Number(n)>=1600||!entry)continue;
      const e={};
      if(entry.id)e.id=str(entry.id,200);
      if(entry.locked&&e.id)e.locked=true;
      if(entry.size!=null)e.size=value(entry.size,.58,1.65,1);
      if(entry.x!=null)e.x=value(entry.x,-36,36);
      if(entry.y!=null)e.y=value(entry.y,-36,36);
      if(Object.keys(e).length)edits[n]=e;
    }
    return {text:input.text,options,design,edits,paper:validPaper(input.paper)?input.paper:'rice',
      vector:input.vector!==false,restored:!!input.restored};
  }
  function unpack(record){
    if(record?.type!=='jizi-work'||record.version!==1)throw Error('请使用「作品夹」导出的 .jizi-work.json 文件。');
    return state(record.work);
  }
  const pack=work=>({type:'jizi-work',version:1,work:state(work)});
  function journal(storage,now=Date.now){
    let data={draft:null,versions:[],favorites:[],gaps:[]};
    let okay=!!storage,corrupt=false;
    const seen=new Set();
    try{
      const raw=storage?.getItem(key);
      if(raw){
        const saved=JSON.parse(raw);
        if(saved.draft)data.draft={work:state(saved.draft.work),date:+saved.draft.date||0};
        data.versions=saved.versions.slice(0,24).map(v=>({title:str(v.title,36),date:+v.date||0,work:state(v.work)}));
        data.favorites=saved.favorites.filter(id=>typeof id==='string').slice(0,600);
        data.gaps=saved.gaps.filter(v=>typeof v.ch==='string'&&Array.from(v.ch).length===1&&
          typeof v.script==='string'&&Number.isSafeInteger(v.count)&&v.count>0).slice(0,400);
      }
    }catch{okay=false;corrupt=true}
    function persist(){
      if(!storage||corrupt)return false;
      try{storage.setItem(key,JSON.stringify(data));okay=true}
      catch{okay=false}
      return okay;
    }
    let cursor=-1,history=[],lastTime=0,group='',initialDraft=!!data.draft;
    const current=()=>history[cursor]?.work;
    function add(title,work){
      if(data.versions.length>=24)throw Error('已存 24 稿。请先导出并移除不用的版本。');
      data.versions.unshift({title:str(title.trim(),36)||'未题名',date:now(),work:clone(work)});
    }
    function autosave(){
      if(initialDraft&&data.draft&&JSON.stringify(data.draft.work)!==history[cursor].serial){
        if(data.versions.length>=24)return false;
        add('上次草稿',data.draft.work);
      }
      initialDraft=false;data.draft={date:now(),work:current()};return persist();
    }
    function record(input,channel=''){
      const work=state(input),serial=JSON.stringify(work);
      if(serial===history[cursor]?.serial)return false;
      const time=now();
      const coalesce=channel&&group===channel&&cursor>0&&cursor===history.length-1&&time-lastTime<720;
      history.splice(cursor+(coalesce?0:1));
      history.push({work,serial});
      if(history.length>65)history.shift();
      cursor=history.length-1;group=channel;lastTime=time;
      if(cursor>0)autosave();
      return true;
    }
    function move(n){
      const next=cursor+n;
      if(next<0||next>=history.length)return null;
      cursor=next;group='';autosave();return clone(current());
    }
    function favorite(id){
      const index=data.favorites.indexOf(id);
      if(index>=0)data.favorites.splice(index,1);
      else{
        if(data.favorites.length>=600)throw Error('已收藏 600 个字例，请先移除一些。');
        data.favorites.unshift(id);
      }
      persist();return index<0;
    }
    function track(plan){
      // Count uncovered original positions once per completed text and
      // script per session, including a same-script dictionary supplement.
      if(!plan?.main?.real||!plan.tokens.length||plan.mode!=='script'||plan.main.isolated)return false;
      const script=plan.main.script;
      const gaps=plan.tokens.filter(t=>!t.g||!t.g.real);
      const fingerprint=JSON.stringify([script,plan.tokens.map(t=>t.ch).join('')]);
      if(!gaps.length||seen.has(fingerprint))return false;
      if(seen.size>=240)seen.delete(seen.values().next().value);
      seen.add(fingerprint);
      for(const t of gaps){
        let value=data.gaps.find(e=>e.script===script&&e.ch===t.ch);
        if(!value){value={ch:t.ch,script,count:0};data.gaps.push(value)}
        value.count++;value.date=now();
      }
      data.gaps.sort((a,b)=>b.count-a.count||b.date-a.date);
      data.gaps.length=Math.min(data.gaps.length,400);persist();return true;
    }
    return {
      record,move,favorite,track,save(title,work){add(title,state(work));persist()},
      acceptDraft(){initialDraft=false},clearDraft(){initialDraft=false;data.draft=null;persist()},
      remove(i){if(i>=0&&i<data.versions.length){data.versions.splice(i,1);persist()}},
      clearGaps(){data.gaps=[];seen.clear();persist()},
      get back(){return cursor>0},get forward(){return cursor<history.length-1},
      get persisted(){return okay},get blocked(){return corrupt},get pending(){return initialDraft},
      get draft(){return data.draft},get versions(){return data.versions},
      get favorites(){return data.favorites},get gaps(){return data.gaps}
    };
  }
  Object.assign(J,{journal,workState:state,packWork:pack,unpackWork:unpack});
})(globalThis.Jizi);
