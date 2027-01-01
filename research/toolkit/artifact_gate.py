"""Read-only equivalence and lossless source/alpha verifier for AutoCut proposals."""
import argparse,hashlib,json
from pathlib import Path
from PIL import Image

def sha_bytes(b):return hashlib.sha256(b).hexdigest()
def digest(p):
 with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def read(p):return json.loads(p.read_text('utf-8'))
def require(v,msg):
 if not v:raise ValueError(msg)
def local(root,name):
 p=(root/name).resolve();require(p.is_relative_to(root.resolve()),'path outside case');return p
def hashed_files(folder):
 d={}
 for p in sorted(folder.rglob('*')):
  if not p.is_file():continue
  key=p.relative_to(folder).as_posix()
  if key=='receipt.json':
   rec=read(p); require(type(rec.pop('seconds')) in (float,int),'no numeric seconds');d[key]=sha_bytes(json.dumps(rec,sort_keys=True,separators=(',',':'),ensure_ascii=False).encode())
  else:d[key]=digest(p)
 return d
def same(a,b):
 delta=[k for k in sorted(a.keys()|b.keys()) if a.get(k)!=b.get(k)]
 require(not delta,'non-equivalent artifact set/data: '+str(delta[:10]))
def native_gate(root):
 rec=read(root/'receipt.json');case=read(root/'input.json');s=case['source']
 src=Path(s['imagePath'])
 expected=s['imageSHA256'];require(digest(src)==expected==rec['imageSHA256'],'wrong native source')
 require(rec['sourceOnly'] is True and rec['admittedToFormalLibrary']==0,'unsafe admission')
 roi=s['alphaRegion'];require(rec['body']==roi,'ROI mismatch')
 with Image.open(src) as im,Image.open(local(root,s['alphaPath'])) as a:
  rgb=im.convert('RGB');alpha=a.copy()
 require(tuple(s['imageSize'])==rgb.size and tuple(rec['nativeSize'])==rgb.size,'native dimensions')
 require(alpha.mode=='L' and alpha.size==(roi[2]-roi[0],roi[3]-roi[1]) and sha_bytes(alpha.tobytes())==s['alphaSHA256'],'alpha identity')
 slots=rec['slots'];cells=case['cells'];ids=[i['id'] for i in cells]
 require([i['id'] for i in slots]==ids and len(set(ids))==len(ids)==rec['candidateCount'],'missing/reordered/duplicate slot')
 require(len(slots)==sum(i['draftCount'] for i in rec['columns']),'count missing from column')
 require(len(list((root/'raw').glob('*.png')))==len(ids)==len(list((root/'masks').glob('*.png'))),'extra/missing raw or masks')
 for sl,c in zip(slots,cells):
  key=c['id'];box=c['sourceBox'];require(box==sl['nativeBox']==c['maskRegion'],key+' coordinates')
  x1,y1,x2,y2=box;require(roi[0]<=x1<x2<=roi[2] and roi[1]<=y1<y2<=roi[3],key+' invalid geometry')
  with Image.open(local(root,sl['raw'])) as raw:
   require(raw.mode=='RGB' and raw.size==(x2-x1,y2-y1) and raw.tobytes()==rgb.crop(box).tobytes(),key+' raw crop differs from native source')
  with Image.open(local(root,c['maskPath'])) as mask:
   sub=alpha.crop((x1-roi[0],y1-roi[1],x2-roi[0],y2-roi[1]))
   require(mask.mode=='L' and sub.size==mask.size and sub.tobytes()==mask.tobytes() and sha_bytes(sub.tobytes())==c['maskSHA256'],key+' diagnostic mask differs')
  require(c['analysisOnly'] is True and sl['semanticallyVerified'] is False and c['held']==bool(sl['risk']),key+' flags changed')
  col=rec['columns'][c['column']-1]
  if col['groupMode']=='native-separated-runs':
   require(c['reading']=='?' and c['held'] and sl['labelDraft']=='?',key+' unassigned run promoted')
 return dict(source_sha=expected,slots=len(slots),risk_held=rec['riskCount'],columns=len(rec['columns']),unread_groups=sum(i['draftCount'] for i in rec['columns'] if i['groupMode']=='native-separated-runs'))
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('original',type=Path);p.add_argument('candidate',type=Path,nargs='?');a=p.parse_args();print(json.dumps(native_gate(a.original)))
 if a.candidate:print(json.dumps(native_gate(a.candidate)));same(hashed_files(a.original),hashed_files(a.candidate));print('All artifact names and bytes match; receipt.seconds is the sole exclusion.')
