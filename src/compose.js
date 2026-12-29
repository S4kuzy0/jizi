'use strict';
(function(scope) {
  const clamp=(v,l,h)=>Math.min(h,Math.max(l,v));
  const han=/^\p{Script=Han}$/u;
  const pause=/[，,、。．.？！!?；;：:…]/u;
  const ignored=/[\s\p{P}\p{Cf}\p{Mn}]/u;
  const explicit={峩:'峨',羗:'羌',爲:'为',臯:'皋',餘:'余',牀:'床',髣:'仿',髴:'佛',迴:'回',
    淩:'凌',膓:'肠',髩:'鬓',旣:'既',弃:'弃',彫:'雕',脩:'修',祇:'祇',祗:'祗',峯:'峰',裏:'里',
    兹:'兹',閒:'闲',閑:'闲',爾:'尔',騑:'騑',栖:'栖',颻:'飖',昇:'升',陞:'升',躭:'耽',勅:'敕',龢:'和',迺:'乃',桼:'漆',鋭:'锐',龝:'秋',煖:'暖',
    帋:'纸',眀:'明',祕:'秘',濛:'蒙'};
  // These readings were checked against the individual images. Folder names
  // alone cannot distinguish e.g. hair from an act of sending something.
  const forms=new Map();
  const samples={
    髮:[59477,59478,129315,102398],發:[53233,53232,123402,123401,95399,95398],
    乾:[54269],幹:[54268,96602],干:[124408,124409,96600],
    后:[53290,123463],後:[53291,110266,95478,95477],
    云:[52627,122729,122728,94677],雲:[52626,94673],
    里:[58879,128741,101732],裡:[58878,128740,101730],
    余:[52748,122867,94830,94828],於:[52622,52623,94670],于:[122726,122725,94671],
    準:[52988,110260,95115],准:[52989,123114,95114],
    只:[53253,123422,95427],隻:[53252,129539,95426],複:[53753,123908,95977,95978],
    製:[53048,110264,95190],制:[53047,123175,95191],
    臺:[57570,57571,127496,100277,100276],台:[53265,53264,123431,123432,95435,95436],
    係:[57141,110305,127083,99789],系:[57140,99788],鐘:[58931,58930,128783,101787],
    面:[59246,59247,129108,102149,102148],麵:[129107],衝:[52977,123103,123102,95100],
    征:[54404,124534,124535,96762],曆:[53202,123362,95361],丑:[52537,122640,94552],
    醜:[52538,94551],鬆:[55286,110294,97754],松:[55287,125424,97755],
    几:[52999,123125,95126],幾:[52998,110262,95127],
    儘:[54086,124241],盡:[54087,129559,96388,96385],鬥:[55048,110291,97496],
    斗:[55049,125207,97497],曲:[55201,125350,125351,97658,97659],
    捨:[54862,125011,97301],舍:[57583,129674,100289,100290],
    才:[54705,124839,97122,97121],纔:[57174,127110,99830],
    採:[54891,125038,97327],采:[58875,58874,128737,101723,101724],
    願:[54620,54621,110284,97009],愿:[124752,97008],薑:[53858,110272,96100],
    姜:[53859,124013,96101],游:[55933,125988,98477],遊:[58740,110301,98476]
  };
  const clericalForms={
    髮:[152501],發:[146525,146526],干:[145674,145675],乾:[110255],後:[146537,146538],
    云:[144928],雲:[146256],裏:[152045],里:[146206],余:[145041],
    複:[149988,149989],復:[147081,147080],製:[149808],制:[145171],
    檯:[150515],臺:[151351,151353],颱:[152378],台:[145298,145297],於:[146253,146252],
    准:[146408],隻:[146532],只:[145291],繫:[151155],系:[146095],係:[148613],
    鐘:[152073,152074],面:[149628],麵:[152301],衝:[149790],沖:[145986,145985],
    征:[145733],徵:[150176,150174],曆:[149835],歷:[150533,150534],丑:[144855],醜:[149697],
    鬆:[150426],松:[147625],几:[145139],幾:[146418],盡:[150077,150076],鬥:[147474],斗:[145831],
    曲:[145855,145856],麴:[152646],捨:[147361],舍:[148868,148869],才:[145788,145787],纔:[151159],
    採:[147387],采:[149477,149478],愿:[150216],願:[150217],姜:[146790],薑:[150003],
    遊:[116336],游:[148015],簽:[151059],籤:[151107]
  };
  // File identifiers in the eleven additional collections. These readings
  // follow the ink when a simplified directory contains alternate characters.
  const collectionForms={
    發:[159325,26548,39696,19994,13334,46581,85876,85877,67787,67786,103472,130517,130518,153536],
    幹:[160246,40709,20943,14292,87327,69270],
    乾:[27450,40708,14293,47497,104606,104605,131530],
    後:[159375,26597,39757,20045,13388,46628,85966,67883,103545,103544,153597],
    雲:[158782,25985,39042,19412,12757,46035,84950,84951,102788,129849,152830],
    裡:[164312,31396,25134,18550,51738,93382,109369],
    裏:[51739,75063,75065],
    複:[159792,26999,40193,20476,13824,47043,86548,68474,68473,104019,131021],
    製:[159159,26381,19812,13158,46418,85609,103268],
    於:[158779,25983,39040,39037,19408,12754,46032,84937,102777],
    準:[159102,39438,19752,13097,46361,85519,67365,103193],
    隻:[159341,26563,39713,20014,13355,46597,103497],
    係:[162751,29894,43490,23514,16931,50134,91109,72911,107572],
    鐘:[164352,31436,45216,25180,18593,51785,93450,93449,75114,109414,109415,135959,157917],
    麵:[164630,25480,25478,18890,18888,52084,93890,75513,109764],
    衝:[159092,26320,39427,19743,13086,46353,85502,67349,67348,103182,130214,153239],
    曆:[159299,26520,39659,19965,19966,13307,46554,85828,67725,103433,130485,153492],
    醜:[158711,25916,38928,19341,12682,45967,84790,102665],
    鬆:[161134,28311,41721,21862,15238,48435],
    幾:[159112,26335,26337,39450,19764,13108,46370,85535,103207,103206],
    盡:[160087,27290,40520,40521,20778,14133,47334,87054,87055,69006,69007,104394,131354,154441],
    儘:[160086,27289,20777,14132,47333,104392],
    鬥:[160938,28104,41474,15034,48236,105436],
    願:[160541,27737,27736,41053,21249,14604,47809,87834,69761,104982,155032],
    薑:[159885,27084,40303,20572,13924,47132,86716,104131],
    遊:[161685,28847,42328,22421,15826,49034,89569,89574,106339],
    簽:[162664,29799,43396,23423,16841,50040,90998,72788,107474,134128]
  };
  for(const group of [samples,clericalForms,collectionForms])for(const [ch,ids] of Object.entries(group))
    for(const id of ids)forms.set(id,ch);
  const ambiguous=new Set('发干后云里余复制台于准只系钟面冲征历丑松几尽斗曲舍才采愿姜游签');
  function preferred(ch,before,after,traditional) {
    if(ch==='发')return /[頭头白黑長长秀毛鬢鬓髩結结鬚须]/.test(before)||/[髻絲丝梢型髮鬓鬢髩]/.test(after)?'髮':'發';
    if(ch==='干'){
      if(/[才骨枝树主能]/.test(before)||/[活部事劲]/.test(after))return '幹';
      if(/[戈将涉預预系杯]/.test(after)||/[若栏闌阑欄]/.test(before))return '干';
      return '乾';
    }
    if(ch==='后')return /[皇太王川君]/.test(before)||/[土妃]/.test(after)?'后':'後';
    if(ch==='云')return /[人亦詩诗子雖虽古]/.test(before)||after==='云'?'云':'雲';
    if(ch==='里')return /[千万萬百十故邻鄰乡鄉村海]/.test(before)||/[程弄]/.test(after)||!before&&!after?'里':'裡';
    if(ch==='余')return /[年之多有其剩所耳餘闰閏]/.test(before)||/[音生晖暉味映日]/.test(after)?'餘':'余';
    if(ch==='于')return '于';
    if(ch==='只')return /[一二三四五六七八九十两兩幾几每那這这]/.test(before)&&!/[有是要能]/.test(after)?'隻':'只';
    if(ch==='复')return /[杂雜写寫制製本印数數]/.test(after)?'複':'復';
    if(ch==='制')return /[造作衣图圖片]/.test(after)||/[研配特定]/.test(before)?'製':'制';
    if(ch==='台')return /[风風]/.test(after)?'颱':'臺';
    if(ch==='系')return /[关關聯联慨]/.test(before)?'係':/[绳繩帶带舟]/.test(after)?'繫':'系';
    if(ch==='钟')return /[情愛爱馗子灵靈]/.test(after)?'鍾':'鐘';
    if(ch==='面')return /[馆館粉条條包]/.test(after)||/[拉拌吃]/.test(before)?'麵':'面';
    if(ch==='冲')return /[洗泡水]/.test(after)?'沖':'衝';
    if(ch==='征')return /[表象特体體]/.test(before)||/[求兆集]/.test(after)?'徵':'征';
    if(ch==='历')return /[日农農月年阴陽阳]/.test(before)||/[法书書]/.test(after)?'曆':'歷';
    if(ch==='丑')return /[乙丁己辛癸子]/.test(before)||/[时時寅]/.test(after)?'丑':'醜';
    if(ch==='松')return /[轻輕放蓬宽寬肉]/.test(before)||/[懈散弛紧緊]/.test(after)?'鬆':'松';
    if(ch==='几')return /[茶案窗]/.test(before)||after==='案'?'几':'幾';
    if(ch==='尽')return /[管量快早]/.test(after)?'儘':'盡';
    if(ch==='斗')return /[战戰奋奮争爭搏格]/.test(before)||/[争爭法志气氣嘴]/.test(after)?'鬥':'斗';
    if(ch==='曲')return '曲';
    if(ch==='舍')return /[弃棄得身去命]/.test(after)||/[不取施]/.test(before)?'捨':'舍';
    if(ch==='才')return '才';
    if(ch==='采')return /[采風风光文神色]/.test(before)||/[色光]/.test(after)?'采':'採';
    if(ch==='愿')return '願';
    if(ch==='姜')return /[生黄黃芥]/.test(before)||/[茶汁]/.test(after)?'薑':'姜';
    if(ch==='游')return /[泳魚鱼水汗]/.test(after)||/[上下中洄浮潜潛]/.test(before)?'游':'遊';
    if(ch==='签')return /[名字署订訂约約证證]/.test(after)?'簽':'籤';
    return traditional;
  }
  function library(data){
    const {books,variants}=data,lookup=new Map(),byId=new Map();
    const simple=c=>explicit[c]||variants[c]?.[0]||c;
    const traditional=c=>variants[c]?.[1]||c;
    function register(book){
      book.real=book.source==='work';
      if(!book.artist||!book.script)throw Error('缺少书家或书体 '+book.key);
      book.ids=new Set();
      if(book.real)book.spacing=manuscriptSpacing(book);
      const masses=[],densities=[];
      for(const r of book.rows){
        const [ch,line,order,x,y,w,h,m,png,edge]=r;
        const src=book.real?book.lines[line]:null;
        const id=book.key+'/'+line+'/'+order;
        const form=book.real?ch:forms.get(line)||ch;
        const item={ch,form,id,book,line,order,x,y,w,h,src,png,m,real:book.real};
        if(edge)item.edge=edge;
        if(byId.has(id))throw Error('字例编号重复 '+id);
        byId.set(id,item);
        masses.push(w*h*scale(item)**2*m[4]/100);densities.push(m[4]);
        const key=simple(ch);
        if(!lookup.has(key))lookup.set(key,[]);
        lookup.get(key).push(item);book.ids.add(key);
      }
      book.density=densities.sort((a,b)=>a-b)[Math.floor(densities.length/2)]||30;
      book.mass=masses.sort((a,b)=>a-b)[Math.floor(masses.length/2)]||1560;
    }
    for(const b of books)register(b);
    const works=books.filter(b=>b.real),styles=books.filter(b=>!b.real);
    function remove(key){
      const b=books.find(b=>b.personal&&b.key===key);
      if(!b)return;
      books.splice(books.indexOf(b),1);works.splice(works.indexOf(b),1);
      for(const [,line,order] of b.rows)byId.delete(key+'/'+line+'/'+order);
      for(const id of b.ids){
        const rest=lookup.get(id).filter(g=>g.book!==b);
        if(rest.length)lookup.set(id,rest);else lookup.delete(id);
      }
    }
    function put(b){
      if(!b.personal||b.source!=='work'||!/^local-[a-z0-9-]+$/.test(b.key))throw Error('个人字帖编号无效。');
      remove(b.key);register(b);works.push(b);books.push(b);
    }
    return {books,works,styles,lookup,byId,simple,traditional,remove,put};
  }
  // Break on hard newlines. When punctuation marks a pause inside a column,
  // keep it as additional white space. Balance long unpunctuated runs.
  function parse(text,{limit=0,breaks='phrase',format='free'}={}){
    const groups=[];let row=[],gap=0,n=0;
    function end(){if(row.length)groups.push(row);row=[];gap=0}
    const chars=Array.from(String(text).normalize('NFC'));
    for(const [at,ch] of chars.entries()){
      if(/[\r\n\u2028\u2029]/.test(ch)){end();continue}
      if(pause.test(ch)){
        if(breaks==='phrase'&&format==='strip'&&!limit)gap=Math.max(gap,.14);
        else if(breaks==='phrase')end();
        else if(breaks==='pause')gap=Math.max(gap,.28);
        continue;
      }
      if(ignored.test(ch)){if(/\s/u.test(ch))gap=Math.max(gap,.21);continue}
      row.push({ch,index:n++,gap:row.length?gap:0,before:chars[at-1]||'',after:chars[at+1]||''});gap=0;
    }
    end();
    if(format==='couplet'&&n>1){
      const all=groups.flat();
      const cut=groups.length===2?groups[0].length:Math.ceil(all.length/2);
      all[cut].gap=0;
      return [all.slice(0,cut),all.slice(cut)];
    }
    // Manual line breaks and explicit limits take precedence over paper.
    // Flat sheets favour short columns; strips favour sustained lines.
    if(!limit&&['fan','scroll','strip'].includes(format)){
      const wide=format!=='strip';
      const target=wide?clamp(Math.round(Math.sqrt(n*.62)),2,14):clamp(Math.round(Math.sqrt(n*6.4)),5,28);
      const segments=[];
      for(const part of groups){
        const count=Math.ceil(part.length/target);
        for(let i=0;i<count;i++){
          const slice=part.slice(Math.round(part.length*i/count),Math.round(part.length*(i+1)/count));
          slice[0].gap=0;segments.push(slice);
        }
      }
      return segments;
    }
    const cap=limit>0?clamp(Math.round(limit),1,28):clamp(Math.round(Math.sqrt(n*1.55)),8,15);
    const columns=[];
    for(const part of groups){
      const verse=!limit&&groups.length===1&&part.every(t=>!t.gap)?
        ({20:5,28:7,40:5,56:7}[part.length]||0):0;
      let a=0;
      while(a<part.length){
        const count=part.length-a;
        const size=verse||(limit?Math.min(count,cap):Math.ceil(count/Math.ceil(count/cap)));
        let stop=a+size;
        if(!limit&&stop<part.length){
          for(let k=0;k<=2;k++){
            const near=[stop+k,stop-k].find(i=>i>a+1&&i<=a+cap&&part[i]?.gap>.2);
            if(near){stop=near;break}
          }
        }
        const col=part.slice(a,stop);col[0].gap=0;columns.push(col);a=stop;
      }
    }
    return columns;
  }
  function follows(a,b){
    return !!(a?.real&&b?.real&&a.book===b.book&&a.line===b.line&&a.order+1===b.order&&
      (!b.book.personal||!b.src[7]?.horizontal&&a.y+a.h<=b.y));
  }
  function inspect(lib,columns){
    for(const col of columns)for(let j=0;j<col.length;j++){
      const t=col[j],key=lib.simple(t.ch);
      const pool=han.test(t.ch)?lib.lookup.get(key)||[]:[];
      const typedTraditional=key!==t.ch;
      const preferredChar=preferred(t.ch,t.before,t.after,lib.traditional(t.ch));
      const intended=typedTraditional?t.ch:preferredChar;
      t.key=key;t.prefer=intended;
      t.uncertain=ambiguous.has(key)||(typedTraditional&&lib.traditional(key)!==t.ch);
      // Resolve a one-to-many mapping before counting manuscript coverage.
      // Do not let a narrower column change which reading is selected.
      t.pool=pool.filter(g=>{
        if(g.book.personal&&g.ch===t.ch)return true;
        if(g.form===intended||intended==='裡'&&g.form==='裏')return true;
        if(key==='于'&&!typedTraditional)return true;
        if(ambiguous.has(key))return false;
        if(!typedTraditional||!g.real&&g.ch===key)return true;
        return lib.traditional(g.ch)===intended||explicit[g.ch]===key;
      });
      t.scripts=new Set(t.pool.filter(g=>g.real&&!g.book.isolated).map(g=>g.book.script));
      t.alternatives=t.uncertain?pool.filter(g=>!t.pool.includes(g)):[];
    }
  }
  // Uncredited imports remain isolated. A dictionary is a style label, never
  // evidence that a glyph belongs to any particular hand or album.
  function sameScript(a,b){
    return !!(a?.real&&b?.real&&!a.isolated&&!b.isolated&&a.script===b.script);
  }
  function compatible(a,b){
    return a===b||sameScript(a,b)&&a.artist===b.artist;
  }
  function sameAlbum(a,b){
    return !!(a?.album&&a.album===b.album&&compatible(a,b));
  }
  function rank(books,columns,mode){
    const strict=mode==='strict',broad=mode==='script';
    const plans=books.map((book,i)=>{
      let hit=0,neighbors=0,region=0,exact=0,coverage=0,handHit=0,albumHit=0;
      const distinct=new Set();
      for(const col of columns){
        let last=[];
        for(const t of col){
          const rows=t.pool.filter(g=>g.book===book);
          if(rows.length){
            hit++;distinct.add(t.key);
            if(rows.some(g=>g.form===t.prefer))exact++;
            if(book.real&&last.length){
              if(!t.gap&&last.some(a=>rows.some(b=>follows(a,b))))neighbors++;
              if(last.some(a=>rows.some(b=>b.src[0]===a.src[0])))region++;
            }
          }
          if(rows.length||!strict&&book.album&&t.pool.some(g=>sameAlbum(book,g.book)))albumHit++;
          const hand=rows.length||!strict&&book.real&&t.pool.some(g=>compatible(g.book,book));
          if(hand)handHit++;
          if(hand||broad&&book.real&&!book.isolated&&t.scripts.has(book.script))coverage++;
          last=rows;
        }
      }
      return {book,hit,coverage,handHit,albumHit,neighbors,region,exact,distinct:distinct.size,i};
    });
    // Choose one script for the whole piece. When coverage ties, keep the
    // strongest hand, then the best single work and its original sequences.
    return plans.sort((a,b)=>Number(b.book.real)-Number(a.book.real)||b.coverage-a.coverage||
      b.handHit-a.handHit||b.hit-a.hit||b.albumHit-a.albumHit||b.neighbors-a.neighbors||
      b.distinct-a.distinct||b.region-a.region||b.exact-a.exact||a.i-b.i);
  }
  function priority(main,book){
    if(book===main)return 0;
    if(sameAlbum(main,book))return 1;
    return compatible(main,book)?2:book.real?3:4;
  }
  // Cover as many remaining positions as possible with one additional hand,
  // then one work by that hand. Never score repeat specimens as extra hits.
  function donors(tokens,main){
    const order=new Map();
    let missing=tokens.filter(t=>t.pool.length&&priority(main,t.pool[0].book)===3);
    while(missing.length){
      const hands=new Map(),books=new Map();
      for(const t of missing){
        const counted=new Set();
        for(const {book:b} of t.pool){
          if(!counted.has(b.artist))hands.set(b.artist,(hands.get(b.artist)||0)+1);
          if(!counted.has(b))books.set(b,(books.get(b)||0)+1);
          counted.add(b.artist);counted.add(b);
        }
      }
      const distance=b=>Math.abs(b.density-main.density)/100+Math.abs(Math.log(b.mass/main.mass));
      const sorted=[...books.keys()].sort((a,b)=>hands.get(b.artist)-hands.get(a.artist)||
        books.get(b)-books.get(a)||distance(a)-distance(b));
      const artist=sorted[0].artist;
      for(const b of sorted)if(b.artist===artist)order.set(b,order.size);
      missing=missing.filter(t=>!t.pool.some(g=>order.has(g.book)));
    }
    return order;
  }
  // Offer one labelled dictionary only for holes in the entire script.
  // The offer cannot change the main manuscript or replace an original.
  function offerFor(tokens,main,mode){
    if(mode!=='script'||!main?.real||main.isolated)return null;
    const counts=new Map();
    for(const t of tokens){
      if(t.scripts.has(main.script))continue;
      const books=new Set(t.pool.filter(g=>!g.real&&g.book.script===main.script).map(g=>g.book));
      for(const b of books)counts.set(b,(counts.get(b)||0)+1);
    }
    const match=[...counts].sort(([a,x],[b,y])=>y-x||
      Number(b.artist===main.artist)-Number(a.artist===main.artist)||
      Math.abs(a.density-main.density)-Math.abs(b.density-main.density))[0];
    return match?{book:match[0],count:match[1]}:null;
  }
  // A different script can only be suggested as a whole-piece change.
  // Never let this hint override the chosen manuscript, script or author.
  function alternative(tokens,plans,main,mode,offer,opt){
    if(mode!=='script'||!main?.real||main.isolated||opt.book&&opt.book!=='auto'||
      opt.script&&opt.script!=='auto')return null;
    let best=plans.find(p=>p.book===main).coverage+(offer?.count||0);
    if(best===tokens.length)return null;
    const seen=new Set([main.script]);
    let choice=null;
    for(const {book,coverage} of plans){
      if(!book.real||book.isolated||!coverage||seen.has(book.script))continue;
      if(opt.artist&&opt.artist!=='auto'&&book.artist!==opt.artist)continue;
      seen.add(book.script);
      const fill=offerFor(tokens,book,mode);
      if(fill&&coverage+fill.count>best){
        best=coverage+fill.count;
        choice={script:book.script,total:best,original:coverage,count:fill.count};
        if(best===tokens.length)break;
      }
    }
    return choice;
  }
  // A preference, not an artist filter. Keep every script available and
  // never credit a manuscript that contributes no original to this text.
  const matches=(filter,value)=>!filter||filter==='auto'||filter===value;
  function chooseSource(plans,opt,script){
    const candidates=plans.filter(({book})=>matches(opt.artist,book.artist)&&matches(script,book.script));
    const pinned=candidates.find(p=>p.book.key===opt.book);
    if(pinned)return pinned;
    const best=candidates.find(p=>p.book.real);
    if(!best)return candidates.length===1?candidates[0]:null;
    if(opt.strategy==='single'||opt.strategy==='flow'){
      // Do not sacrifice coverage. For 行气 only count neighbours that can
      // actually appear together, including when a character has variants.
      const flow=opt.strategy==='flow';
      return candidates.filter(p=>p.book.real).sort((a,b)=>b.coverage-a.coverage||
        (flow?b.sequence-a.sequence:0)||b.hit-a.hit||b.handHit-a.handHit||
        b.neighbors-a.neighbors||b.region-a.region||b.exact-a.exact)[0];
    }
    if(opt.preferMi===false||opt.artist&&opt.artist!=='auto')return best;
    // Among Mi Fu's manuscripts prefer the hand contributing most original
    // characters, then coverage and contiguous text. Break ties with 蜀素帖.
    const mi=candidates.filter(p=>p.book.real&&p.book.artist==='米芾'&&p.hit);
    return mi.sort((a,b)=>b.handHit-a.handHit||b.coverage-a.coverage||b.hit-a.hit||
      b.neighbors-a.neighbors||Number(b.book.key==='shusu')-Number(a.book.key==='shusu'))[0]||best;
  }
  function scoreSequences(plans,columns){
    for(const p of plans){
      p.sequence=0;
      if(!p.neighbors||!p.book.real)continue;
      for(const col of columns){
        let prev=new Map(),best=0;
        for(const t of col){
          const next=new Map();
          for(const g of t.pool)if(g.book===p.book){
            let n=best;
            if(!t.gap)for(const [earlier,v] of prev)if(follows(earlier,g))n=Math.max(n,v+1);
            next.set(g,n);
          }
          for(const n of next.values())best=Math.max(best,n);
          prev=next;
        }
        p.sequence+=best;
      }
    }
  }
  function scriptCounts(plans,opt,tokens,mode){
    const counts=new Map(),fills=new Map();
    if(!tokens.length)return counts;
    // Use the same coverage and one-dictionary offer as the real switch.
    // Work on the unfiltered pools, before prepare narrows them to one hand.
    for(const script of new Set(['auto',...plans.map(p=>p.book.script)])){
      const p=chooseSource(plans,opt,script);
      if(!p)continue;
      const b=p.book;
      let extra=0;
      if(opt.useStyles===true&&mode==='script'&&b.real&&!b.isolated){
        if(!fills.has(b.script))fills.set(b.script,offerFor(tokens,b,mode)?.count||0);
        extra=fills.get(b.script);
      }
      counts.set(script,{book:b,missing:tokens.length-p.coverage-extra});
    }
    return counts;
  }
  function prepare(tokens,main,mode,supplement){
    const permit=g=>g.book===main||mode!=='strict'&&compatible(main,g.book)||
      mode==='script'&&sameScript(main,g.book);
    const bySource=(a,b)=>priority(main,a.book)-priority(main,b.book);
    for(const t of tokens){
      // Filter manual choices, variant readings and restored locks as well.
      const fill=supplement&&!t.scripts.has(main.script);
      const allowed=g=>permit(g)||fill&&g.book===supplement;
      t.pool=t.pool.filter(allowed).sort(bySource);
      t.alternatives=t.alternatives.filter(allowed).sort(bySource);
      t.allowed=t.pool;
    }
    if(mode!=='script'||!main?.real||main.isolated)return;
    const order=donors(tokens,main);
    const compare=(a,b)=>bySource(a,b)||(order.get(a.book)??order.size)-(order.get(b.book)??order.size);
    if(order.size)for(const t of tokens){
      t.pool.sort(compare);t.alternatives.sort(compare);
    }
  }
  function choices(t,main){
    if(!t.pool.length)return [];
    const first=t.pool[0].book,level=priority(main,first);
    return t.pool.filter(g=>level>=3?g.book===first:priority(main,g.book)===level);
  }
  // Manuscripts use different scan resolutions. Read the proportions once
  // from the original coordinates, independent of the current selection.
  function manuscriptSpacing(book){
    const spans=[],gaps=[],axes=[];
    const unit=line=>line[7]?.unit||book.unit;
    let previous;
    for(const row of book.rows){
      const [,line,order,,y,w,h]=row,src=book.lines[line];
      const k=100/unit(src);
      spans.push(Math.max(w,h)*k);
      if(previous&&previous[1]===line&&previous[2]+1===order&&!src[7]?.horizontal)
        gaps.push((y-previous[4]-previous[6])*k);
      previous=row;
    }
    for(let i=1;i<book.lines.length;i++){
      const a=book.lines[i-1],b=book.lines[i];
      if(a[0]===b[0]&&!a[7]?.horizontal&&!b[7]?.horizontal&&a[2]!==b[2])
        axes.push(Math.abs(b[2]-a[2])*100/unit(b));
    }
    const median=list=>list.sort((a,b)=>a-b)[Math.floor(list.length/2)];
    // Some sheets record the line image width as the unit. Correct this
    // for the whole sheet, never separately for two adjacent characters.
    const span=median(spans);
    const factor=!book.personal&&spans.length>=5&&span>0&&span<55?clamp(81/span,1,4.5):1;
    return {factor,gap:gaps.length>=4?median(gaps)*factor:null,
      pitch:axes.length>=2?median(axes)*factor:null};
  }
  function scale(g){
    if(g.real)return 100*(g.book.spacing?.factor||1)/(g.src[7]?.unit||g.book.unit);
    // Dictionary characters are often trimmed to both ends of their ink.
    // Their native width to height ratio must survive, in particular for 一.
    const slender=g.h/g.w;
    const max=slender<.22?81:slender>2.25?83:84;
    return max/Math.max(g.w,g.h);
  }
  function continuity(a,b,t){
    // Filling a hole must never reselect either adjacent manuscript glyph.
    if(!a||!b||a.real!==b.real)return 0;
    if(!t.gap&&follows(a,b))return 130;
    let score=a.book===b.book?8:3;
    if(!t.gap&&a.real&&scope.Jizi.matching)score+=scope.Jizi.matching.score(a,b);
    if(a.real&&a.book===b.book){
      if(a.line===b.line)score+=4;
      if(a.src[0]===b.src[0])score+=3;
    }
    if(a===b)score-=17;
    score-=Math.abs(a.m[3]-b.m[2])*.026;
    score-=Math.abs(a.m[4]-b.m[4])*.05;
    return score;
  }
  // The variation is reproducible after restoring a draft. It can only
  // affect legal choices in the winning source tier, never an explicit lock.
  function variation(g,position,edition){
    let n=Math.imul(edition,1039)^Math.imul(position+1,10007);
    for(const c of g.id)n=Math.imul(n^c.charCodeAt(0),16777619);
    n=Math.imul(n^(n>>>16),0x45d9f3b);
    return ((n^(n>>>16))>>>0)/4294967296;
  }
  function unusual(t,g,pool){
    return g.real&&t.ch==='一'&&g.h>g.w*1.3&&pool.some(x=>x.w>x.h*2);
  }
  function selectColumn(col,main,edits,uses,edition){
    // Score paths together so a locally attractive glyph cannot break a
    // longer original run. Hard locks remain part of the same optimization.
    let prev=[{score:0,g:null}],last;
    for(const t of col){
      let pool=choices(t,main);
      const edit=edits[t.index];
      const lock=edit?.id&&[...t.allowed,...t.alternatives].find(g=>g.id===edit.id);
      if(lock)pool=[lock];
      if(!pool.length)pool=[null];
      const curr=[];
      for(const g of pool){
        let base=0;
        if(g){
          base+=(g.form===t.prefer?2:0);
          if(edition&&pool.length>1)base+=variation(g,t.index,edition)*18;
          if(unusual(t,g,pool))base-=24;
          if(g.real&&g.book!==main){
            const relative=g.m[4]*(g.book.unit/Math.max(g.w,g.h))**.16;
            const target=main.density*.96;
            base-=Math.abs(relative-target)*.29;
          }
          if(g.real){
            base-=Math.abs(Math.max(g.w,g.h)*scale(g)-83)*.044;
            base-=Math.abs(g.m[0]-50)*.03;
          } else {
            const ink=g.w*g.h*scale(g)**2*g.m[4]/100;
            base-=Math.abs(Math.log(ink/main.mass))*4.3;
          }
          base-=Math.min(uses.get(g.id)||0,5)*5;
        }
        let best=-Infinity,parent;
        for(const p of prev){
          let v=p.score+base+continuity(p.g,g,t);
          if(g&&pool.length>1){
            for(let h=p,k=0;h?.g?.real===g.real&&k<7;h=h.parent,k++)if(h.g===g){v-=8/(k+1);break}
          }
          if(v>best){best=v;parent=p}
        }
        curr.push({score:best,g,parent});
      }
      prev=curr;
    }
    last=prev.reduce((a,b)=>a.score>=b.score?a:b);
    for(let j=col.length-1;j>=0;j--){
      const t=col[j];t.g=last.g;
      if(t.g)uses.set(t.g.id,(uses.get(t.g.id)||0)+1);
      last=last.parent;
    }
  }
  function compose(lib,text,opt={},edits={},preview=false){
    const columns=parse(text,opt),tokens=columns.flat();
    inspect(lib,columns);
    const mode=opt.mode==='strict'?'strict':!opt.mode||opt.mode==='script'?'script':'works';
    const requested=opt.book&&opt.book!=='auto';
    const eligible=b=>matches(opt.artist,b.artist)&&matches(opt.script,b.script)&&
      (requested?b.key===opt.book:b.real);
    // Filters restrict the main work. Borrowing still uses all eligible
    // sources, including when the example list only ranks one pinned book.
    const candidates=preview?lib.books.filter(eligible):lib.books;
    const plans=rank(candidates,columns,mode);
    if(opt.strategy==='flow')scoreSequences(plans,columns);
    const chosen=requested?plans.find(({book})=>eligible(book)):chooseSource(plans,opt,opt.script);
    const main=chosen?.book||null;
    const counts=preview?null:scriptCounts(plans,opt,tokens,mode);
    const offer=!preview||opt.useStyles===true?offerFor(tokens,main,mode):null;
    const swap=!preview&&lib.styles.length?alternative(tokens,plans,main,mode,offer,opt):null;
    const supplement=opt.useStyles===true&&offer?offer.book:null;
    prepare(tokens,main,mode,supplement);
    const uses=new Map();
    for(const col of columns){
      selectColumn(col,main,edits,uses,opt.edition);
      col.forEach((t,i)=>{t.linked=!t.gap&&follows(col[i-1]?.g,t.g)});
    }
    const stats={primary:0,other:0,peer:0,style:0,missing:0,links:0};
    for(const t of tokens){
      t.kind=!t.g?'missing':!t.g.real?'style':t.g.book===main?'primary':
        compatible(main,t.g.book)?'other':'peer';
      t.sameAlbum=t.kind==='other'&&sameAlbum(main,t.g.book);
      stats[t.kind]++;if(t.linked)stats.links++;
    }
    return {columns,tokens,main,plans,stats,scriptCounts:counts,offer,supplement,swap,mode:main&&!main.real?'collection':mode};
  }
  const examplePlan=(lib,text,opt)=>compose(lib,text,opt,{},true);
  scope.Jizi={library,parse,compose,examplePlan,compatible,sameScript,scale,clamp,follows,unusual};
})(globalThis);
