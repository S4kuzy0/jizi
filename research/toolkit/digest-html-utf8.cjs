'use strict';
// Exact hash of the existing decoded JS string, identical to sha(Buffer.from(html,'utf8')).
// No metadata shortcut or reuse across roots/files. Only the temporary encoder buffer is capped.
// Input is unmodified, full page still parsed independently by both validator and actual DOM.
const crypto=require('node:crypto');
function digestHtmlUtf8(h, units=65536, sample){
 if(typeof h!=='string')throw new TypeError('expected JS string');
 if(!Number.isSafeInteger(units)||units<2||units>1048576)throw new RangeError('2..1048576 UTF16 code units');
 const hash=crypto.createHash('sha256'),buf=Buffer.allocUnsafeSlow(3*units+3);
 if(sample)sample(buf.length);
 let pos=0;
 while(pos<h.length){
   let stop=Math.min(pos+units,h.length);
   if(stop<h.length){
     const last=h.charCodeAt(stop-1),next=h.charCodeAt(stop);
     if(last>=0xd800&&last<=0xdbff&&next>=0xdc00&&next<=0xdfff)stop--;
   }
   const s=h.slice(pos,stop),n=buf.write(s,0,buf.length,'utf8');
   hash.update(buf.subarray(0,n));pos=stop;
 }
 return hash.digest('hex');
}
module.exports={digestHtmlUtf8};
