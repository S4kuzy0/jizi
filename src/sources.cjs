'use strict';
const cc='https://creativecommons.org/licenses/by/4.0/';
const commons='https://commons.wikimedia.org/wiki/File:';
const pd='https://creativecommons.org/publicdomain/mark/1.0/';
function work(key,name,script,number,record,label,unit,artist='赵孟頫',category='故書'){
  return {key,name,script,unit,artist,source:'work',
    url:'https://digitalarchive.npm.gov.tw/Collection/Detail/'+record+'?dep=P',
    scan:commons+'NPM-'+category+number+'_'+label.replace(' ','_')+'.pdf',
    licence:cc,credit:label+'。國立故宮博物院，台北，CC BY 4.0 @ www.npm.gov.tw'};
}
function letter(key,number,leaf,title,script,record,unit){
  return {...work(key,'致中峰和尚尺牍（'+title+'）',script,'000253',record,'元趙孟頫趙氏一門法書 冊',unit),
    album:'故書000253',leaf,credit:'元趙孟頫趙氏一門法書 冊，第'+title+'札（故書000253N'+String(number).padStart(9,'0')+'）。國立故宮博物院，台北，CC BY 4.0 @ www.npm.gov.tw'};
}
const community='https://github.com/neil-zt/calligraphy-community';
const styles=require('./collections.json');
const additions=require('../tools/works.json').map(b=>{
  const {key,name,script,unit,artist,record,filename,album,leaf,note,rubbing}=b;
  const label=filename.replace(/^NPM-.{2}\d+_/,'').replace(/\.pdf$/,'').replaceAll('_',' ');
  return {key,name,script,unit,artist,source:'work',album,leaf,note,
    url:'https://digitalarchive.npm.gov.tw/Collection/Detail/'+record+'?dep=P',
    scan:commons+filename,licence:cc,
    credit:label+(album?' · '+artist+'《'+name+'》':'')+(rubbing?'。墨拓反相取字':'')+'。國立故宮博物院，台北，CC BY 4.0 @ www.npm.gov.tw'};
});
module.exports=[
  work('chibi','前后赤壁赋','行楷','000081',373,'元趙孟頫書前後赤壁賦 卷',177),
  {key:'luoshen',name:'洛神赋',script:'行书',unit:179,artist:'赵孟頫',source:'work',
    url:commons+'趙孟頫洛神賦.jpg',scan:commons+'趙孟頫洛神賦.jpg',
    credit:'趙孟頫洛神賦.jpg。Wikimedia Commons 所列公有领域图版。',licence:pd},
  work('shitie','自书诗帖','行书','000412',690,'元趙孟頫自書詩帖 卷',180),
  work('qian','行草书千字文','行草','000615',593,'元趙孟頫行草書千字文 冊',174),
  letter('letter',11,12,'十一','行书',83,79),
  {key:'lanting',name:'兰亭序（神龙本）',script:'行书',unit:103,artist:'王羲之',source:'work',
    url:'https://www.dpm.org.cn/collection/handwriting/228279.html',
    scan:commons+'神龍蘭亭序全.JPG',licence:pd,
    credit:'王羲之《兰亭序》神龙本，唐摹本，传冯承素摹。故宫博物院，北京，故00002597。Wikimedia Commons 公有领域图版。'},
  {...work('shusu','蜀素帖','行书','000071',912,'宋米芾蜀素帖 卷',178),artist:'米芾'},
  work('ting','摹黄庭经','楷书','000622',592,'元趙孟頫摹黃庭經並寫羲之換鵝圖 冊',94),
  {...work('yong','草书千文','章草','000161',400,'元趙雍草書千文 冊',132,'赵雍'),
    note:'章草。只取正文，第七开缪曰藻补写的十二字不取。'},
  work('xi','临西狭颂','隶书','000205',31252,'清何紹基臨西狹頌 冊',439,'何绍基','贈書'),
  work('lian','隶书七言联','隶书','000417',19128,'清何紹基隸書七言聯 軸',394,'何绍基','贈書'),
  letter('letter2',2,3,'二','草书',103,93),
  letter('letter8',8,9,'八','行书',80,78),
  letter('letter10',10,11,'十','行书',82,80),
  ...additions,
  ...styles.map(([key,artist,script,label])=>({
    key,artist,script,source:'style',name:artist+'款'+script,label,unit:1,
    url:community,scan:community+'/tree/f098221767ccf46a56dfde325c60563de1f11f1d/'+encodeURIComponent(label),
    licence:'https://www.apache.org/licenses/LICENSE-2.0',
    credit:'Chinese Calligraphy Dataset · zhuojg / neil-zt · Apache-2.0。依字库风格标签收录，未核定单字原帖。'
  }))
];
