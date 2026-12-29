'use strict';
const fs=require('node:fs'),path=require('node:path'),z=require('node:zlib');
const read=(name)=>fs.readFileSync(path.join(__dirname,name),'utf8').replace(/\r\n/g,'\n');
const readSource=name=>read('src/'+name);
const load=key=>JSON.parse(z.gunzipSync(fs.readFileSync(path.join(__dirname,'字库',key+'.json.gz'))));
function library(includeStyles=true){
  const books=require('./src/sources.cjs').filter(b=>includeStyles||b.source==='work').map(b=>({...b,...load(b.key)}));
  return {books,variants:load('variants')};
}
function reader(){
  const assets=k=>z.gunzipSync(fs.readFileSync(path.join(__dirname,'vendor','pdfjs',k+'.gz')));
  return JSON.stringify({main:assets('pdf.min.mjs').toString('base64'),
    worker:assets('pdf.worker.min.mjs').toString('base64'),assets:JSON.parse(assets('assets.json'))});
}
function bundle(opts={}){
  const data=library(opts.styles!==false);
  const script=['compose.js','catalog.js','examples.js','layout.js','matching.js','artwork.js','journal.js','vector.js','render.js','picker.js','ink.js','book-files.js','personal.js','cutter.js','importer.js','studio.js','page.js'].map(readSource).join('\n');
  new Function(script);
  if(/<\/script/i.test(script))throw Error('脚本标签不应提前结束');
  const encode=txt=>txt.replaceAll('<','\\u003c').replaceAll('>','\\u003e');
  const text=t=>t.replaceAll('&','&amp;').replaceAll('<','&lt;');
  return readSource('page.html.in').replace('/*styles*/',()=>readSource('page.css')+'\n'+readSource('picker.css')+'\n'+readSource('import.css')+'\n'+readSource('studio.css'))
    .replace('<!--studio-->',()=>readSource('studio.html.in'))
    .replace('<!--import-->',()=>readSource('import.html.in').replace('<!--reader-->',()=>reader()))
    .replace('/*scripts*/',()=>script)
    .replace('<!--apache-->',()=>text('集字原创代码与文档的许可，图版、字库及第三方组件另依各自条款。\n\n'+read('LICENSE')+'\n\n'+read('字库/Apache-2.0.txt')+'\n\nPDF.js 6.5.438\n'+read('vendor/pdfjs/LICENSE.txt')+'\n'+read('vendor/pdfjs/NOTICES.txt')))
    .replace('<!--data-->',()=>encode(JSON.stringify(data)));
}
if(require.main===module){
  const styles=!process.argv.includes('--works');
  const out=path.resolve(process.argv.find(a=>a.startsWith('--out='))?.substring(6)||
    path.join(__dirname,styles?'集字.html':'集字-墨迹.html'));
  if(fs.existsSync(out)&&!fs.readFileSync(out,'utf8').slice(0,850).includes('name="application-name" content="集字"'))
    throw Error('同名文件不是本工具生成，已保留');
  const html=bundle({styles});
  fs.writeFileSync(out,html);
  console.log(path.basename(out),Buffer.byteLength(html),'bytes');
}
module.exports={library,bundle};
