"""Probe adjacent native RTL split plates for a repeated strip; flags only, never discards ink.
No OCR. Grayscale reference, corpus timestamps, & label decisions stay separate."""
from pathlib import Path
from research_paths import candidate_path
import hashlib,sys,json,time,statistics
import numpy as np
from PIL import Image,ImageDraw
def planes(p,h):
 im=Image.open(p).convert('L');w=round(im.width*h/im.height)
 g=np.array(im.resize((w,h),Image.Resampling.BILINEAR))
 # paper/color of faded seals stays comparatively bright on these 9610 grayscale fine scans.
 lo=float(np.percentile(g,1));hi=float(np.percentile(g,70))
 return np.clip(((hi-((hi-lo)*.39))-g.astype(float))/max(1,(hi-lo)*.39),0,1).astype('float32')
def bestscore(a,b,overlap=.12,maxoverlap=.57,dymax=.048,guess=None):
 h,wa=a.shape;_,wb=b.shape;minw=max(12,round(min(wa,wb)*overlap));maxw=max(minw+1,round(min(wa,wb)*maxoverlap));best=(0,None)
 if guess is None: xs=range(max(0,wb-maxw),wb-minw+1);ys=range(-round(h*dymax),round(h*dymax)+1)
 else:
  dx0,dy0,rad=guess;xs=range(max(0,dx0-rad),min(wb-minw,dx0+rad)+1);ys=range(dy0-rad,dy0+rad+1)
 for dy in ys:
  ylo=max(0,-dy)+round(h*.024);yhi=min(h,h-dy)-round(h*.024)
  for dx in xs:
   W=min(wa,wb-dx);l=round(W*.04);r=W-l
   A=a[ylo:yhi,l:r];B=b[ylo+dy:yhi+dy,dx+l:dx+r]
   if A.shape!=B.shape or not A.size:continue
   denom=(A*A).sum()+(B*B).sum()
   if denom<20 or min(float((A>.2).mean()),float((B>.2).mean()))<.035:continue
   score=float(2*(A*B).sum()/denom)
   if score>best[0]: best=(score,(dx,dy,l,r,ylo,yhi))
 return best
def analyze(pa,pb):
 h0=135;h=470;a=planes(pa,h0);b=planes(pb,h0);s0,co=bestscore(a,b)
 if co is None:return {'flag':False,'reason':'insufficient common ink and valid overlap'}
 dx,dy,*_=co;A=planes(pa,h);B=planes(pb,h);s,co=bestscore(A,B,guess=(round(dx*h/h0),round(dy*h/h0),7))
 if co is None:return {'flag':False,'reason':'matching subset too small'}
 dx,dy,l,r,ylo,yhi=co;u=A[ylo:yhi,l:r];v=B[ylo+dy:yhi+dy,dx+l:dx+r];bands=[]
 for a1,b1 in zip(np.array_split(u,8),np.array_split(v,8)):
  den=(a1*a1).sum()+(b1*b1).sum();bands.append(round(float(2*(a1*b1).sum()/max(1,den)),3))
 frac=round((r-l)/A.shape[1],3)
 return {'refHeight':h,'translationX':dx,'translationY':dy,'leftRegionOnFirst':[l,ylo,r,yhi],'matchedWidthOfPlate':frac,'similarity':round(s,4),'coarse':round(s0,3),'verticalBands':bands,'flag':s>=.77 and sum(k>=.65 for k in bands)>=5 and frac>=.12}
def report(directory,ordered_files=None,outfile=None):
 t=time.perf_counter();P=Path(directory);imgs=[P/name for name in ordered_files] if ordered_files else sorted(P.glob('txs[0-9][0-9].jpg'));assert len(imgs)>=2 and len(set(imgs))==len(imgs) and all(f.resolve().is_relative_to(P.resolve()) and f.is_file() for f in imgs)
 alg='native grayscale OCR-free normalized vertical strip match; no changes to image or registry'
 neighbors=[]
 for a,b in zip(imgs,imgs[1:]):
  z=analyze(a,b);neighbors.append({'a':a.name,'b':b.name,**z});print(a.name,b.name,z.get('similarity'),z['flag'],flush=True)
 # Comparison negatives separate; non-neighbour != guaranteed negative globally.
 controls=[]
 for i in range(len(imgs)-2):
  z=analyze(imgs[i],imgs[i+2]);controls.append({'a':imgs[i].name,'b':imgs[i+2].name,**z})
 out={'algorithm':alg,'src':[{'file':f.name,'SHA256':hashlib.sha256(f.read_bytes()).hexdigest()} for f in imgs],'neighbors':neighbors,'nonAdjacentComparisons':controls,'timeSeconds':round(time.perf_counter()-t,2),'inference':'only flag potential repeated image strip; no transcript, automatic crop or production dedup decision'}
 if outfile is None:raise ValueError('explicit new --out required')
 target=candidate_path(outfile)
 with target.open('x',encoding='utf8') as f:json.dump(out,f,ensure_ascii=False,indent=1)
 return out
if __name__=='__main__':
 import argparse
 p=argparse.ArgumentParser();p.add_argument('directory');p.add_argument('--order',help='UTF-8 JSON array of filenames in reader order: right-most plate first');p.add_argument('--out',required=True)
 a=p.parse_args();report(a.directory,json.loads(Path(a.order).read_text('utf-8-sig')) if a.order else None,a.out)
