"""Bring exported CharBox.to_dict records or a hanloc Page JSON into an AutoCut *comparison only*.
Reimplemented against the published data interfaces; neither third-party engine nor its code is shipped.
The external report has no original image hash, so operator must pair it with a verified source receipt. Underlying source pixels stay untouched."""
from pathlib import Path
import hashlib,json,math,argparse
from research_paths import candidate_path
from PIL import Image
def rect(quad):
 if not isinstance(quad,list) or len(quad)!=4 or not all(isinstance(p,list) and len(p)==2 and all(type(n) in (int,float) and math.isfinite(n) for n in p) for p in quad):raise ValueError('invalid quad')
 xx,yy=zip(*quad);return [math.floor(min(xx)),math.floor(min(yy)),math.ceil(max(xx)),math.ceil(max(yy))]
def norm(payload,fmt,W,H):
 out=[]
 if fmt=='hanloc':
  if (payload.get('width'),payload.get('height'))!=(W,H):raise ValueError('page size mismatch: align explicitly, do not resize')
  for item in payload['glyphs']:
   out.append(dict(key=str(item['id']),lineId=item.get('line_id'),nativeBox=rect(item['quad']),quad=item['quad'],readingProposal=item.get('char'),uncertain=bool(item.get('uncertain',False)),annotatedCorrection=item.get('correction')))
 elif fmt=='chopping':
  if not isinstance(payload,list):raise ValueError('expect list of CharBox.to_dict records')
  for i,item in enumerate(payload):
   x,y,w,h=(item[k] for k in ('x','y','w','h'))
   if not all(type(k) is int for k in (x,y,w,h)):raise ValueError('native integer coordinates required')
   out.append(dict(key=str(i+1),nativeBox=[x,y,x+w,y+h],col=item.get('col'),row=item.get('row'),readingProposal=item.get('text'),uncertain=True))
 else:raise ValueError('unsupported interchange format')
 if len({i['key'] for i in out})!=len(out):raise ValueError('reused source id')
 for i in out:
  x,y,X,Y=i['nativeBox']
  if not (0<=x<X<=W and 0<=y<Y<=H):raise ValueError('out of bounds; no automated clamping')
 return out
def iou(a,b):
 x,y,X,Y=a;l,t,r,d=b;overlap=max(0,min(X,r)-max(x,l))*max(0,min(Y,d)-max(y,t))
 return overlap/max(1,(X-x)*(Y-y)+(r-l)*(d-t)-overlap)
def compare(case,data,fmt,expected,src):
 cfg=json.loads(case.read_text('utf8'));actual=hashlib.sha256(src.read_bytes()).hexdigest()
 if actual!=cfg['source']['imageSHA256'] or actual!=expected:raise ValueError('wrong native source/hash')
 with Image.open(src) as im:W,H=im.size
 if [W,H]!=cfg['source']['imageSize']:raise ValueError('mismatching source size')
 ip=norm(data,fmt,W,H);out=[]
 for s in ip:
  ranked=sorted([(iou(s['nativeBox'],k['sourceBox']),k) for k in cfg['cells']],key=lambda a:a[0],reverse=True);ov,m=ranked[0] if ranked else (0,None)
  issues=[]
  if ov<.75:issues.append('geometry-differs')
  if ov>0 and s['readingProposal'] and s['readingProposal']!=m['reading']:issues.append('text-differs')
  if s['uncertain']:issues.append('external-unverified');
  out.append(dict(**s,closestNativeId=m['id'] if ov>0 else None,boxIOU=round(ov,4),issues=issues,decision='review-only'))
 return {'format':fmt,'sourceSHA256':actual,'externalSourceMapping':'operator-stated report belongs to this native image; original engine exports do not contain a signed image digest; this is not proof about its provenance','rows':out,'changedBoxes':0,'productionWrites':0}
def main():
 p=argparse.ArgumentParser();p.add_argument('format',choices=['hanloc','chopping']);p.add_argument('case',type=Path);p.add_argument('json',type=Path);p.add_argument('source',type=Path);p.add_argument('sourceSHA');p.add_argument('out',type=Path);a=p.parse_args();r=compare(a.case,json.loads(a.json.read_text('utf8')),a.format,a.sourceSHA,a.source);a.out.write_bytes(b'') if False else None
 with candidate_path(a.out).open('x',encoding='utf8') as f:json.dump(r,f,ensure_ascii=False,indent=1)
if __name__=='__main__':main()
