'use strict';
// Run only to reproduce the pinned offline viewer assets. Arguments are
// the extracted pdfjs-dist package and the Liberation Fonts 2.1.5 folder.
const fs=require('node:fs'),path=require('node:path'),z=require('node:zlib');
const input=path.resolve(process.argv[2]),dest=path.join(__dirname,'..','vendor','pdfjs');
const read=k=>fs.readFileSync(path.join(input,k)),pkg=JSON.parse(read('package.json'));
if(pkg.name!=='pdfjs-dist'||pkg.version!=='6.5.438')throw Error('Expected pdfjs-dist 6.5.438');
if(!process.argv[3])throw Error('Provide path to liberation-fonts-ttf-2.1.5');
const fonts=path.resolve(process.argv[3]),sha256=data=>require('node:crypto').createHash('sha256').update(data).digest('hex');
// Use the unmodified SIL Open Font License edition of the four fallback
// fonts. No legacy 1.07.4 font or license is shipped in the offline file.
const replacements={
  "LiberationSans-BoldItalic.ttf": "698da70fc191cc5f33ad4d6d3fe830fe4624b898ea2e3169955928b7c491f1ee",
  "LiberationSans-Italic.ttf": "e5bae5c4cde31f22142753855f4f8fb86da6ff39955ed3c0a11248b0d16948b0",
  "LiberationSans-Bold.ttf": "788abee4c806d660e8aee46689dd8540cd4bb98da03dcc9d171ce3efd99a9173",
  "LiberationSans-Regular.ttf": "76d04c18ea243f426b7de1f3ad208e927008f961dc5945e5aad352d0dfde8ee8",
  "LICENSE_LIBERATION": "93fed46019c38bbe566b479d22148e2e8a1e85ada614accb0211c37b2c61c19b"
};
const fontFile=file=>path.join(fonts,file==='LICENSE_LIBERATION'&&fs.existsSync(path.join(fonts,'LICENSE'))?'LICENSE':file);
const resourcesFrom=(id,file)=>id.startsWith('standard_fonts/')&&Object.hasOwn(replacements,file)?
  fs.readFileSync(fontFile(file)):read(id);
for(const [file,hash] of Object.entries(replacements)){
  if(sha256(fs.readFileSync(fontFile(file)))!==hash)throw Error('Unexpected font asset '+file);
}
fs.mkdirSync(dest,{recursive:true});
const save=(name,data)=>fs.writeFileSync(path.join(dest,name),data);
const pack=(name,data)=>save(name+'.gz',z.gzipSync(data,{level:9}));
for(const k of ['pdf.min.mjs','pdf.worker.min.mjs'])pack(k,read('build/'+k));
const resources={},notices=[];
for(const group of ['cmaps','standard_fonts','wasm']){
  for(const file of fs.readdirSync(path.join(input,group)).sort()){
    const id=group+'/'+file;
    if(file.startsWith('LICENSE')){
      if(!file.includes('QUICKJS'))notices.push(id+'\n'+resourcesFrom(id,file).toString('utf8'));
    }else if(/\.(ttf|bcmap|pfb)$/.test(file)||['openjpeg.wasm','jbig2.wasm'].includes(file))
      resources[file]=resourcesFrom(id,file).toString('base64');
  }
}
pack('assets.json',JSON.stringify(resources));
save('LICENSE.txt',read('LICENSE'));
save('NOTICES.txt',notices.join('\n\n').replace(/\r\n/g,'\n').replace(/[ \t]+$/gm,'').trimEnd()+'\n');
console.log(pkg.version,Object.keys(resources).length,'resources');
