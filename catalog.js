'use strict';
(function(J){
  // Historical names, courtesy names and romanizations are search terms only.
  // Borrowing still compares the two exact catalogue fields on the book.
  const names={
    赵孟頫:'趙孟頫 赵孟俯 赵孟府 赵子昂 松雪道人 赵松雪 元代 zhaomengfu',
    王羲之:'王右军 逸少 书圣 王逸少 东晋 wangxizhi',米芾:'米南宫 米元章 米襄阳 米黻 北宋 mifu',
    何绍基:'何子贞 东洲 蝯叟 清代 heshaoji',赵雍:'赵仲穆 元代 zhaoyong',
    颜真卿:'颜鲁公 颜体 鲁公 唐代 yanzhenqing',柳公权:'柳体 柳诚悬 唐代 liugongquan',
    虞世南:'虞永兴 唐代 yushinan',智永:'永禅师 隋代 zhiyong',张即之:'南宋 zhangjizhi',
    王铎:'王觉斯 王孟津 明末清初 wangduo',傅山:'傅青主 明末清初 fushan',
    郑燮:'郑板桥 清代 zhengxie zhengbanqiao',金农:'金冬心 冬心先生 清代 jinnong',
    伊秉绶:'伊墨卿 清代 yibingshou',赵之谦:'赵撝叔 赵悲盦 清代 zhaozhiqian',
    杨沂孙:'濠叟 清代 yangyisun',吴昌硕:'吴俊卿 吴缶庐 缶翁 清代 wuchangshuo',
    钱大昕:'竹汀 清代 qiandaxin',樊增祥:'樊山 清代 fanzengxiang',蒋和:'清代 jianghe',
    永瑆:'成亲王 爱新觉罗永瑆 清代 yongxing',邓石如:'邓完白 完白山人 清代 dengshiru',
    陈鸿寿:'陈曼生 清代 chenhongshou',刘墉:'刘石庵 刘罗锅 清代 liuyong',
    管道昇:'管道升 仲姬 元代 guandaosheng',奚冈:'奚岡 蒙泉外史 清代 xigang',黄易:'秋盦 清代 huangyi',
    李瑞清:'清道人 清代 liruiqing',王鸿翔:'清代 wanghongxiang',郑簠:'谷口 郑谷口 清代 zhengfu',
    文徵明:'文征明 衡山 文衡山 明代 wenzhengming',
    吴作樟:'清代 wuzuozhang',苏轼:'蘇軾 苏东坡 蘇東坡 苏子瞻 东坡居士 北宋 sushi sudongpo',
    黄庭坚:'黃庭堅 黄山谷 山谷道人 北宋 huangtingjian',王澍:'清代 wangshu',
    林则徐:'林少穆 少穆 清代 linzexu',董其昌:'董玄宰 董香光 明代 dongqichang',
    传褚遂良:'褚遂良 褚河南 chusuiliang',蔡襄:'蔡君谟 北宋 caixiang',
    欧阳询:'欧阳信本 欧体 唐代 ouyangxun',祝允明:'祝枝山 祝京兆 明代 zhuyunming zhuzhishan',
    弘历:'乾隆 清高宗 爱新觉罗弘历 清代 hongli qianlong',张縯:'zhangyan',
    鲜于枢:'鲜于伯机 元代 xianyushu',赵孟坚:'南宋 zhaomengjian',邓文原:'元代 dengwenyuan',
    柳贯:'元代 liuguan',杨士奇:'明代 yangshiqi',宋克:'明代 songke',李昌祺:'明代 lichangqi',
    汪士慎:'清代 wangshishen',吕世宜:'清代 lvshiyi lushiyi',蒋仁:'清代 jiangren',
    钱沣:'清代 qianfeng',高垲:'清代 gaokai',魏必复:'weibifu',李泂:'lijiong',
    张珪:'zhanggui',王约:'wangyue',冯子振:'fengzizhen',陈颢:'chenhao',陈庭实:'chentingshi',
    赵岩:'zhaoyan',孛术鲁翀:'boshuluchong',李源道:'liyuandao',袁桷:'yuanjue',柳赞:'liuzan'
  };
  const titles={
    zhuKai:'千文 千字文 祝枝山千字文 周兴嗣',dongLun:'董其昌论书 论书册 论书法',
    suYang:'养生论真迹 嵇康养生论',huaQi:'花气熏人帖 花气诗 花气薰人欲破禅 七言诗',
    caiYuan:'东园尺牍',miBo:'伯充帖 致伯充札',suWu:'东武尺牍',suDong:'长官董侯札',
    xianXing:'祭侄稿 祭姪文稿',xianKai:'祭侄稿 祭姪文稿',
    chibi:'赤壁赋 前赤壁赋 后赤壁赋',lanting:'兰亭集序 兰亭叙 冯承素 神龙本',
    qian:'千字文 千文 周兴嗣',yong:'章草千字文 千字文 周兴嗣',ting:'黄庭经 换鹅图',
    luoshen:'曹植 洛神赋',xi:'西狭颂 惠安西表',shusu:'蜀素帖 拟古诗',
    hanshi:'寒食帖 黄州寒食帖 寒食诗 寒食詩帖',duhai:'致梦得秘校尺牍',songFeng:'松风阁帖 自书松风阁诗',
    jiZhi:'祭姪文稿 祭侄稿 祭侄帖',huangfu:'皇甫诞府君碑 皇甫府君碑 欧楷',
    shiGu:'石鼓文 车工篇 灵雨篇',niKuan:'倪寬傳贊',liuSmall:'小楷行书 灔澦堆賦 滟滪堆赋'
  };
  const numbers=['','一','二','三','四','五','六','七','八','九','十','十一'];
  const order=['楷书','小楷','行楷','行书','行草','草书','章草','隶书','篆书','大篆','小篆','魏碑','瘦金体','六分半书'];
  function excerpt(book){
    const parts=book.lines.flatMap(line=>line[5].split('·')).filter(Boolean);
    if(parts.every(v=>Array.from(v).length===1))return parts.slice(0,12).join('');
    return parts.slice(0,2).map(v=>Array.from(v).slice(0,18).join('')).join('\n');
  }
  const aliasesFor=name=>Object.hasOwn(names,name)?names[name]:'';
  function catalog(lib){
    const plain=s=>Array.from(String(s||'').normalize('NFKC').toLowerCase(),lib.simple)
      .join('').replace(/[\p{P}\p{Z}\p{S}\s·]/gu,'');
    const authors=new Map(),forms=new Map();
    for(const b of lib.books){
      for(const name of [b.artist,...aliasesFor(b.artist).split(' ')])
        if(name&&!/代$|朝$|^东晋|^[南北]宋|^明末清初$/.test(name))authors.set(plain(name),b.artist);
      forms.set(plain(b.script),b.script);
      if(!b.script.endsWith('书'))forms.set(plain(b.script+'书'),b.script);
    }
    const prefixes=[...authors.keys()].sort((a,b)=>b.length-a.length);
    const pieces=q=>String(q).trim().split(/\s+/).map(plain).filter(Boolean).flatMap(term=>{
      // Also accept 王右军兰亭 and 赵孟頫行书 in one uninterrupted query.
      const who=prefixes.find(x=>term.startsWith(x)&&x!==term);
      if(!who||term.slice(who.length).startsWith('款'))return [term];
      return [who,term.slice(who.length)];
    });
    const fields=new Map(),scripts=[...new Set(lib.books.map(b=>b.script))];
    const position=s=>order.includes(s)?order.indexOf(s):order.length;
    scripts.sort((a,b)=>position(a)-position(b));
    for(const book of lib.books){
      const {artist,script,key,name}=book;
      const letter=/^letter\d*$/.test(key)&&book.album==='故書000253'&&book.leaf-1;
      const aliases=[aliasesFor(artist),titles[key],book.label,book.album,book.alias,
        book.personal&&'我的字帖 自录 自带 自定义 导入 本地',
        letter&&('中峰和尚 赵氏一门法书 第'+numbers[letter]+'札 第'+letter+'札 '+letter),
        book.album==='故書000904'&&'宋蔡苏黄米四家书 宋四家 四家书',
        name.includes('黄州寒食')&&'寒食帖 寒食诗帖 寒食题跋 寒食跋',
        name.includes('松风阁诗')&&'松风阁帖 松风阁题跋',
        book.real?'原帖':'整篇字库',script==='行楷'?'行楷书':'',script==='行草'?'行草书':''];
      const header=[artist+script+name,artist+name,script+artist,name+artist,...aliases.filter(Boolean)].map(plain);
      const body=book.lines.map(row=>plain(row[5])).join('');
      const preview=book.real?book.rows.slice(0,4).map(r=>lib.byId.get(key+'/'+r[1]+'/'+r[2])):[];
      fields.set(book,{header,body,preview});
    }
    function facet(book,term){
      if(forms.has(term))return book.script===forms.get(term);
      if(authors.has(term))return book.artist===authors.get(term);
      return null;
    }
    const matches=(book,term,headingOnly)=>{
      const exact=facet(book,term);
      if(exact!==null)return exact?0:-1;
      const {header,body}=fields.get(book);
      if(header.some(s=>s.includes(term)))return 0;
      if(headingOnly)return -1;
      if(body.includes(term))return 1;
      if(!/^[\p{Script=Han}]+$/u.test(term))return -1;
      if(Array.from(term).every(ch=>book.ids.has(ch)))return 2;
      return -1;
    };
    function results(query,plans,accept=()=>true,scope='works'){
      const strict=scope===true||scope==='strict',broad=scope==='script';
      const terms=pieces(query),found=[];
      const headers=terms.map(t=>forms.has(t)||authors.has(t)||t.length>1&&lib.books.some(b=>fields.get(b).header.some(x=>x.includes(t))));
      for(const p of plans){
        const b=p.book;if(!accept(b))continue;
        const scores=terms.map((t,i)=>matches(b,t,headers[i]));
        if(scores.includes(-1))continue;
        found.push({...p,rank:Math.max(0,...scores)});
      }
      // For a newly composed phrase the characters may be spread over several
      // sheets. Keep the most useful match per script or per hand, depending
      // on the user's borrowing scope. Never count style dictionaries here.
      if(!strict&&!headers[0]&&terms.length===1&&/^\p{Script=Han}{2,28}$/u.test(terms[0])){
        const family=b=>b.isolated?b.key:broad?b.script:JSON.stringify([b.artist,b.script]);
        const seen=new Set(found.filter(p=>p.book.real).map(p=>family(p.book)));
        const phrase=J.examplePlan(lib,query,{mode:broad?'script':'works'});
        for(const r of phrase.plans){
          const b=r.book,id=family(b);
          if(!b.real||!accept(b)||seen.has(id)||!r.hit||r.coverage!==phrase.tokens.length)continue;
          const candidate=plans.find(s=>s.book===b);
          if(!candidate)continue;
          seen.add(id);found.push({...candidate,rank:3,cross:r.handHit<phrase.tokens.length});
        }
      }
      return found.sort((a,b)=>Number(b.book.real)-Number(a.book.real)||a.rank-b.rank);
    }
    function specimen(book,query,limit=3){
      const result=[],data=fields.get(book);
      const add=ch=>{
        if(result.length>=limit)return;
        const g=lib.lookup.get(lib.simple(ch))?.find(v=>v.book===book);
        if(g&&!result.includes(g))result.push(g);
      };
      for(const ch of plain(query).slice(0,30))add(ch);
      if(book.real){
        for(const g of data.preview)if(result.length<limit&&!result.includes(g))result.push(g);
      }else for(const ch of '天地玄黄日月山水风云')add(ch);
      return result;
    }
    const matchExample=(sample,terms)=>terms.every(term=>{
      if(term==='长段')return sample.length>=20;
      const size=term.match(/^(\d{1,3}|[一二三四五六七八九十两])字$/u);
      if(size){
        const target=Number(size[1])||(size[1]==='两'?2:'零一二三四五六七八九十'.indexOf(size[1]));
        return sample.length===target;
      }
      // An exact calligrapher takes precedence over a poet in the text credit.
      const exact=facet(sample.book,term);
      return exact??(sample.index.includes(term)||fields.get(sample.book)?.header.some(x=>x.includes(term)));
    });
    function canonical(input){
      const name=input.trim();
      return authors.get(plain(name))||name;
    }
    return {scripts,results,specimen,plain,pieces,matchExample,canonical};
  }
  Object.assign(J,{catalog,excerpt});
})(globalThis.Jizi);
