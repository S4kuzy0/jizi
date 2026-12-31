"""Read-only, paired native register: flags optical signal omitted close to a verified monochrome glyph.
Not an OCR, stroke reconstruction, mask or hard pass. No synthesis. Depends on PIL/numpy only."""
from pathlib import Path
from collections import deque
from PIL import Image,ImageFilter
import numpy as np,json,argparse
from research_paths import candidate_path
def expand(a,r):
 if r==0:return a
 return np.asarray(Image.fromarray(a.astype(np.uint8)*255).filter(ImageFilter.MaxFilter(r*2+1)))>0
def groups(a):
 H,W=a.shape;ys,xs=np.nonzero(a);active=set((ys*W+xs).tolist());ret=[]
 while active:
  k=active.pop();q=[k];pix=[k]
  for z in q:
   y,x=divmod(z,W)
   for yn in range(max(0,y-1),min(H,y+2)):
    for xn in range(max(0,x-1),min(W,x+2)):
     kk=yn*W+xn
     if kk in active:active.remove(kk);q.append(kk);pix.append(kk)
  ret.append(np.array(pix,dtype=np.int64))
 return ret
def integrity(native,mask):
 # Inputs must be registered in identical native coordinates; reject resizing rather than inventing alignment.
 if native.size!=mask.size:raise ValueError('different native sizes; resolve registration first')
 g=np.asarray(native.convert('L'),dtype=np.float32);a=np.asarray(mask.convert('RGBA'))[:,:,3] if mask.mode=='RGBA' else np.asarray(mask.convert('L'))
 ink=a>=128;H,W=ink.shape;in0=a>180;bg=(~expand(a>=32,5));ss=g[in0];back=g[bg];red=np.zeros_like(ink);zones=[]
 if len(ss)<12 or len(back)<20:return {'metricAvailable':False,'reason':'no reliable references'},red
 polarity=1 if float(np.median(ss))>float(np.median(back)) else -1
 # Local white/black paper level from source, sampled only around held mask and robust over physical tiles.
 s=polarity*g;tile=max(24,round(min(H,W)*.16));h=(H+tile-1)//tile;w=(W+tile-1)//tile;z=np.empty((h,w),np.float32)
 floor=float(np.median(s[bg]));high=float(np.median(s[in0]));contrast=high-floor
 if contrast<10:return {'metricAvailable':False,'reason':'too little source/known ink contrast'},red
 for i in range(h):
  for j in range(w):
   region=np.s_[i*tile:min(H,(i+1)*tile),j*tile:min(W,(j+1)*tile)];v=s[region][bg[region]]
   z[i,j]=float(np.median(v)) if len(v)>=12 else floor
 base=np.array(Image.fromarray(z).resize((W,H),Image.Resampling.BILINEAR))
 band=expand(ink, min(17,max(6,round(min(W,H)*.045))))
 candidate=((a<24)&band&(s-base>max(10,.21*contrast)))
 # Exclude generic edge anti-aliasing: partially missing cores must have ≥2x2 or a narrow coherent long filament.
 visited=np.zeros_like(ink);minpix=max(5,round(min(H,W)*.056))
 for cluster in groups(candidate):
  if len(cluster)<minpix:continue
  yy,xx=np.divmod(cluster,W);box=[int(xx.min()),int(yy.min()),int(xx.max())+1,int(yy.max())+1]
  if max(box[2]-box[0],box[3]-box[1])<max(7,round(min(H,W)*.042)):continue
  # Small two-sided stroke gaps and near-edge omissions are allowed; multiple isolated textures stay evidence, not restoration.
  red[yy,xx]=1;zones.append({'box':box,'pixels':len(cluster),'peakOriginalContrast':round(float((s[yy,xx]-base[yy,xx]).max()),1)})
 zones.sort(key=lambda z:z['pixels'],reverse=True)
 sizes=[z['pixels'] for z in zones];return {'metricAvailable':True,'polarity':'light ink' if polarity>0 else 'dark ink','contrast':round(contrast,1),'zoneCount':len(zones),'largest':max(sizes,default=0),'riskPixelFraction':round(float(red.sum())/max(1,int(ink.sum())),5),'zones':zones,'status':'review' if zones else 'not-flagged—not-verified'},red
def cli():
 p=argparse.ArgumentParser();p.add_argument('sourceCrop',type=Path);p.add_argument('registeredAlpha',type=Path);p.add_argument('out',type=Path);o=p.parse_args();o.out=candidate_path(o.out);o.out.mkdir(parents=True,exist_ok=False);src=Image.open(o.sourceCrop).convert('RGB');res,mask=integrity(src,Image.open(o.registeredAlpha));(o.out/'receipt.json').write_text(json.dumps(res,ensure_ascii=False,indent=2),'utf8');Image.fromarray(mask.astype('uint8')*255).save(o.out/'review-map-not-restoration.png');print(res['status'] if 'status' in res else res['reason'])
if __name__=='__main__':cli()
