'use strict';
const A=require('node:assert/strict'),C=require('node:crypto'),{digestHtmlUtf8}=require('./digest-html-utf8.cjs');
const cases=['','ascii','甲乙','a\u{20000}b','\uD800','\uDC00','z\uD800\uDC00k','🌸'.repeat(400)];
let checks=0;
for(const s of cases)for(const n of [2,3,4,7,10,65536]){
 A.equal(digestHtmlUtf8(s,n),C.createHash('sha256').update(Buffer.from(s,'utf8')).digest('hex'));checks++;
}
A.throws(()=>digestHtmlUtf8('x',1),/2\.\./);
console.log('Exact UTF8 streaming hash '+checks+' synthetic parity cases PASS');
