"""AutoCut: native page -> RTL columns/cells, evidence crops + read-only FrameQA input.
Body rectangle and a count or draft literal transcription per column are manual inputs. No OCR or production writes."""
from __future__ import annotations
import argparse,hashlib,json,time,sys,os,math,html,statistics,shutil
from pathlib import Path
import numpy as np
from PIL import Image,ImageFilter,ImageDraw,ImageFont
from research_paths import candidate_path, review_font
from vendor_open_guji.profiles import column_profile,column_row_profile,_row_runs
def sha(x):return hashlib.sha256(x).hexdigest()
def dump(p,v):p.write_text(json.dumps(v,ensure_ascii=False,indent=1),'utf8')
def smooth(x,k):return np.convolve(x,np.ones(max(1,k))/max(1,k),'same')
def partition(profile,n,scale=1.0,limits=(.31,1.85)):
    """Counts constrain cardinality, not acceptance: dynamic programming over low-ink seams.
    Returns untrimmed strips and boundary crossing fractions; no reference to glyph names."""
    L=len(profile)
    if n<1 or n>min(250,L//3):raise ValueError("impossible text count for band")
    if n==1:return [0,L]
    pitch=L/n;k=max(1,round(pitch*.028));p=smooth(profile,k)
    step=max(1,round(pitch/110));grid=np.unique(np.r_[np.arange(0,L,step),L]).astype(int)
    dp=np.full(len(grid),np.inf);dp[0]=0;prev=[];norm=max(.008,float(np.quantile(p,.8)))
    for i in range(1,n+1):
        nxt=np.full(len(grid),np.inf);ids=np.full(len(grid),-1,int)
        cand=[len(grid)-1] if i==n else np.flatnonzero((grid>=max(1,(i-1.05)*pitch))&(grid<=min(L-1,(i+1.05)*pitch)))
        for j in cand:
            t=grid[j];lo=np.searchsorted(grid,t-limits[1]*pitch);hi=np.searchsorted(grid,t-limits[0]*pitch,side='right');z=np.arange(lo,hi)
            if not len(z):continue
            costs=dp[z]+scale*.23*((t-grid[z])/pitch-1)**2
            m=int(costs.argmin())
            if not np.isfinite(costs[m]):continue
            nxt[j]=costs[m]+(0 if i==n else (p[t]/norm)**.85+.02*((t-i*pitch)/pitch)**2);ids[j]=z[m]
        dp=nxt;prev.append(ids)
    j=len(grid)-1
    if not np.isfinite(dp[j]):raise ValueError("no feasible seams")
    out=[L]
    for a in reversed(prev):j=int(a[j]);out.append(int(grid[j]))
    return out[::-1]
def range_active(p,frac=.08):
    # Reject isolated support. This is only a reading aid; masks retain the underlying scan.
    sm=smooth(p,max(1,int(len(p)*.004)))
    bands=_row_runs(sm>max(.011,frac*float(np.percentile(sm,89))),max(1,int(len(p)*.006)))
    bands=[(l,h) for l,h in bands if h+1-l>=max(2,len(p)*.004)]
    if not bands:return (0,len(p))
    pad=max(4,int(len(p)*.008));return max(0,bands[0][0]-pad),min(len(p),bands[-1][1]+1+pad)
def review_context(native, dims):
    # Diagnostic preview ONLY: small secondary inscriptions keep at least twelve original pixels of surround. Adjacent ink stays visible.
    l,t,r,b=native;w,h=dims;pad=max(12,min(40,round(.105*min(r-l,b-t))))
    return [max(0,l-pad),max(0,t-pad),min(w,r+pad),min(h,b+pad)]
def metric(a):return {'median':round(float(np.median(a)),1),'min':min(a),'max':max(a)} if a else {}
def validated_evidence(cfg,config,srcsha,roi):
    e=cfg.get('nativeDiagnosticEvidence')
    if not e:return None
    f=(config.parent/e).resolve();v=json.loads(f.read_text('utf8'))
    if v.get('sourceSHA256')!=srcsha:raise ValueError('diagnostic mismatches actual original')
    a0=v['nativeRegion'];p=(f.parent/v['perPixelAlphaPath']).resolve()
    if len(a0)!=4 or not (a0[0]<=roi[0]<roi[2]<=a0[2] and a0[1]<=roi[1]<roi[3]<=a0[3]):raise ValueError('diagnostic region outside source')
    with Image.open(p) as z:
        a=np.asarray(z)
        if z.mode!='L' or z.size!=(a0[2]-a0[0],a0[3]-a0[1]) or sha(a.tobytes())!=v['rawLSHA256']:raise ValueError('diagnostic shape/hash mismatch')
    return a[roi[1]-a0[1]:roi[3]-a0[1],roi[0]-a0[0]:roi[2]-a0[0]].copy()
def guided_seams(p,seams,q0,q1,off,scale):
    # Human-supplied guides are declared; only search for the nearest low-ink trough, never bisect quietly.
    seeds=[q0]+[(y-off)/scale for y in seams]+[q1]
    if not all(q0<=k<=q1 for k in seeds) or any(i>=j for i,j in zip(seeds,seeds[1:])):raise ValueError("seam guides outside reading area or non-monotonic")
    sm=smooth(p,3);out=[q0]
    for a,m,b in zip(seeds,seeds[1:],seeds[2:]):
        extra=max(1,round(min(m-a,b-m)*.12));l=max(out[-1]+1,round(m-extra));r=min(q1-1,round(m+extra))
        if r<l:raise ValueError("guide band too narrow")
        z=np.arange(l,r+1);cost=sm[z]+.014*((z-m)/extra)**2
        out.append(int(z[np.argmin(cost)]))
    return out+[q1]
def border_runs(alpha,limits):
    # Finds *contiguous* source ink through a proposed border, includes native outside the box.
    l,t,r,b=limits;H,W=alpha.shape;hits={}
    for name,edge,base,start,stop in [('left',l,alpha.T,t,b),('right',r,alpha.T,t,b),('top',t,alpha,l,r),('bottom',b,alpha,l,r)]:
        if edge<2 or edge+2>=len(base):continue
        strip=(base[edge-2:edge+2,start:stop]>=128);cross=np.all(strip,axis=0)
        links=_row_runs(cross,0);span=max((e-a+1 for a,e in links),default=0)
        if span>=max(4,round((stop-start)*.025)):hits[name]=span
    return hits
def unknown_border(alpha,limits):
    # An ROI boundary is not an observed gap. Warn if support reaches a clipped diagnostic perimeter.
    l,t,r,b=limits;H,W=alpha.shape;hits={}
    for side,flag,row in [('top',t==0,alpha[t,l:r]),('bottom',b==H,alpha[b-1,l:r]),('left',l==0,alpha[t:b,l]),('right',r==W,alpha[t:b,r-1])]:
        if flag and any(e-a+1>=max(4,round(len(row)*.025)) for a,e in _row_runs(row>=128,0)):hits[side]=True
    return hits
def field(im,cfg,diagnostic=None):
    polarity=cfg.get('polarity','light');g=im.convert('L')
    gray=np.asarray(g,dtype=np.int16)
    if polarity=='dark':gray=255-gray
    # Source gray is untouched in delivered crops; this is a derived diagnostic signal, not original ink truth.
    if polarity not in ('light','dark'):raise ValueError("polarity must be dark or light")
    score=diagnostic if diagnostic is not None else np.clip((gray-cfg.get('inkFloor',132))*cfg.get('inkGain',5),0,255).astype('uint8')
    # Sparse light rock texture is unsuitable as a proposal cue. Apply small median to proposal copy only.
    poly=cfg.get('bodyPolygon')
    if poly:
        p=Image.new('L',im.size);dx,dy=cfg['body'][:2]
        ImageDraw.Draw(p).polygon([(X-dx,Y-dy) for X,Y in poly],fill=255)
        score[np.asarray(p)==0]=0
    # Remove tiny stone grains from diagnostic alpha by a native-scale support gate, but never paint/alter source crops.
    support=np.asarray(Image.fromarray(score).filter(ImageFilter.GaussianBlur(cfg.get('supportRadius',2.5))))>cfg.get('supportFloor',60)
    score=np.where(support,score,0).astype('uint8')
    rough=Image.fromarray(score).resize((max(1,im.width//3),max(1,im.height//3)),Image.Resampling.BOX).filter(ImageFilter.MedianFilter(3))
    return score,255-np.asarray(rough)
def run(config,out,partition_engine='original',png_workers=1):
    from png_jobs import ExportQueue
    if partition_engine=='original':cut=partition
    elif partition_engine=='vectorized':
        from partition_candidate import partition as cut
    else:raise ValueError('unknown partition engine')
    with ExportQueue(png_workers) as jobs:return _run(config,out,cut,jobs)

def _run(config,out,cut,jobs):
    start=time.perf_counter()
    config=Path(config).resolve();out=candidate_path(out)
    cfg=json.loads(config.read_text('utf8'));src=(config.parent/cfg['image']).resolve()
    if out==config.parent or out in config.parents or out==src or out in src.parents:raise ValueError("output must be separate from inputs")
    if out.exists() and any(out.iterdir()):raise FileExistsError("output must be NEW or EMPTY")
    out.mkdir(exist_ok=True,parents=True)
    for d in ['raw','masks','columns']:(out/d).mkdir()
    with Image.open(src) as z: image=z.convert('RGB')
    W,H=image.size;roi=list(map(int,cfg['body']));x,y,X,Y=roi
    if not (0<=x<X<=W and 0<=y<Y<=H):raise ValueError("body must be in native image")
    cols=cfg['columnsRTL'];n=len(cols)
    if not all(c is None or (isinstance(c,(int,str)) and (c if isinstance(c,int) else len(c))>0) for c in cols):raise ValueError("invalid per-column text/count")
    srcsha=sha(src.read_bytes());ev=validated_evidence(cfg,config,srcsha,roi);data=image.crop(tuple(roi));alpha,g=field(data,cfg,ev);h,w=g.shape
    sx=data.width/w;sy=data.height/h
    jobs.put(Image.fromarray(alpha),out/'alpha.png')
    xp=column_profile(g);cb=cut(xp,n,3.8,(.70,1.38))
    if cfg.get('columnGuidesNativeX'):
        guides=cfg['columnGuidesNativeX']
        if len(guides)!=n-1:raise ValueError('column guide count mismatch')
        cb=guided_seams(xp,guides,0,w,x,sx)
    cs=[];slots=[];clocks={};imShow=image.copy();imShow.thumbnail((1375,950));dr=ImageDraw.Draw(imShow);fx=imShow.width/W;fy=imShow.height/H
    font=review_font(16)
    for ci,word in enumerate(cols,1):
        idx=n-ci;left,right=cb[idx:idx+2];sl=g[:,left:right]
        rp=column_row_profile(sl);q0,q1=range_active(rp,.11)
        if word is None:
            sm=smooth(rp,3);runs=_row_runs(sm>max(.009,float(np.percentile(sm,85))*.065),max(1,round((q1-q0)*.009)))
            runs=[(aa,bb) for aa,bb in runs if bb-aa>=max(2,round((q1-q0)*.013)) and q0<=bb and aa<=q1]
            if not runs:runs=[(q0,q1-1)]
            bt=[q0]+[min(q1-1,max(q0+1,(j[1]+k[0])//2)) for j,k in zip(runs,runs[1:])]+[q1]
            tokens=[None]*(len(bt)-1)
        else:
            tokens=[None]*word if isinstance(word,int) else list(word)
            if cfg.get('rowMode','free')=='regular':
                # Fixed-pitch brushwork: enforce the physical grid so a blank seal or the strokes in 三 don't phase-shift the rest.
                q0,q1=0,len(rp);pitch=(q1-q0)/len(tokens);bt=[0];v=smooth(rp,max(2,round(pitch*.035)))
                for k in range(1,len(tokens)):
                    mid=k*pitch;lo=max(bt[-1]+1,round(mid-.18*pitch));hi=min(q1-1,round(mid+.18*pitch));candidates=np.arange(lo,hi+1)
                    cost=v[candidates]+.27*((candidates-mid)/pitch)**2
                    bt.append(int(candidates[cost.argmin()]))
                bt.append(q1)
            else:bt=[q0+t for t in cut(rp[q0:q1],len(tokens))]
        guides=cfg.get('rowGuidesNativeY',{}).get(str(ci))
        if guides is not None:
            if len(guides)!=len(tokens)-1:raise ValueError('row guide count mismatch')
            if len(guides):bt=guided_seams(rp,guides,q0,q1,y,sy)
        boundary=[]
        colNative=[max(x,x+round(left*sx)-round(sx*6)),y,min(X,x+round(right*sx)+round(sx*6)),Y]
        jobs.put(image.crop(tuple(colNative)),out/'columns'/f'C{ci:02}.png')
        for j,b in enumerate(bt):
            boundary.append(float(rp[max(0,b-2):min(h,b+3)].mean()) if 0<j<len(bt)-1 else 0.)
        cs.append(dict(col=ci,draftCount=len(tokens),groupMode='native-separated-runs' if word is None else 'transcription-constrained',contextBox=colNative,contextFile=f'columns/C{ci:02}.png',x=[x+round(left*sx),x+round(right*sx)],y=[y+round(q0*sy),y+round(q1*sy)]))
        for ri,(bt0,bt1,token) in enumerate(zip(bt,bt[1:],tokens),1):
            name=f"P01-C{ci:02}-R{ri:02}";part=sl[bt0:bt1,:];ry=column_row_profile(part);cx0,cx1=range_active(column_profile(part),.06)
            yy0,yy1=range_active(ry,.06);l,t,r,b=int(round((left+cx0)*sx)),int(round((bt0+yy0)*sy)),int(round((left+cx1)*sx)),int(round((bt0+yy1)*sy))
            # Raw/context area is retained separately, gaps exposed by previews. No semantic auto-promotion.
            # Generous raw-context export keeps visible ends even when brightness-guided estimate is tight.
            pad=max(4,round((.105 if cfg.get('rowMode')=='regular' else .025)*min(r-l,b-t)));l=max(round(left*sx),l-pad);r=min(round(right*sx),r+pad);t=max(round(bt0*sy),t-pad);b=min(round(bt1*sy),b+pad)
            native=[x+l,y+t,x+r,y+b];mask=alpha[t:b,l:r];assert len(mask) and mask.size
            cross=max(boundary[ri-1],boundary[ri]);adj=max([0.]+[float(np.mean(g[bt0:bt1,max(0,e-1):min(w,e+2)]<128)) for e in [left,right] if e not in (0,w)])
            reason=[]
            br=border_runs(alpha,(l,t,r,b))
            ue=unknown_border(alpha,(l,t,r,b))
            if ue:reason.append('native-roi-edge-unknown')
            if br:reason.append('ink-continues-outside-crop')
            if cross>.011:reason.append('horizontal-ink-crossing')
            if adj>.015:reason.append('column-ink-crossing')
            if min(r-l,b-t)<80:reason.append('short-side-under-80px')
            if not np.any(part<128):reason.append('no-measured-ink')
            if not token or token in ('?','□','·'):reason.append('unmapped')
            raw=f'raw/{name}.png';mp=f'masks/{name}.png'
            jobs.put(image.crop(tuple(native)),out/raw);jobs.put(Image.fromarray(mask),out/mp)
            c={'id':name,'reading':token or '?','kind':'body','column':ci,'row':ri,'sourceBox':native,'maskRegion':native,'maskPath':mp,'maskSHA256':sha(mask.tobytes()),'analysisOnly':True,'held':bool(reason),'allowExpand':False}
            csx={'id':name,'labelDraft':token or '?','raw':raw,'nativeBox':native,'pixelSize':[r-l,b-t],'reviewContext':review_context(native,(W,H)),'risk':reason,'seamRate':round(cross,4),'columnRate':round(adj,4),'nativeBorderRuns':br,'unknownROIEdges':list(ue),'semanticallyVerified':False}
            csx['cell']=c;slots.append(csx);c0='#ffbe4a' if reason else '#3ce7b1';pb=[int(native[0]*fx),int(native[1]*fy),int(native[2]*fx),int(native[3]*fy)]
            dr.rectangle(pb,outline=c0,width=2);dr.text((pb[0]+1,pb[1]+1),f'{ci}.{ri}',fill=c0,font=font,stroke_width=1,stroke_fill='#252525')
    jobs.flush() # wait for every native crop/mask, propagate failure before ready receipt
    imShow.save(out/'overview.jpg',quality=94)
    srcsha=sha(src.read_bytes());case={'schema':'jizi-frameqa-native-v1','caseId':cfg['workKey']+'-initial','workKey':cfg['workKey'],'workName':cfg['name'],'script':cfg.get('script',''),'split':'new-proposal','layout':{'direction':'right-to-left'},'source':{'imagePath':str(src),'imageSHA256':srcsha,'imageSize':[W,H],'alphaPath':'alpha.png','alphaSHA256':sha(alpha.tobytes()),'alphaRegion':roi,'method':('SHA-verified external native diagnostic; derived alpha, never original ink truth' if ev is not None else 'native grayscale polarity/gain and optical support; derived alpha, never original ink truth'),'sourceExact':False},'cells':[s.pop('cell') for s in slots]}
    dump(out/'input.json',case)
    rec={'version':'AutoCut-0.4','work':cfg['name'],'upstream':'open-guji/open-guji-cv@4853e0c / column_profile, column_row_profile, _row_runs actually called','input':str(src),'imageSHA256':srcsha,'nativeSize':[W,H],'body':roi,'columns':cs,'candidateCount':len(slots),'riskCount':sum(bool(s['risk']) for s in slots),'bboxShortSidePx':metric([min(s['pixelSize']) for s in slots]),'seconds':round(time.perf_counter()-start,2),'guideStatus':{'handDrawnColumnSeams':len(cfg.get('columnGuidesNativeX',[])),'handDrawnRowSeams':sum(map(len,cfg.get('rowGuidesNativeY',{}).values())),'shaVerifiedNativeDiagnostic':ev is not None},'sourceOnly':True,'semanticNote':'Every slot is a proposal; even total count and geographic centre agreement do not verify the character reading or the whole glyph.','admittedToFormalLibrary':0,'slots':slots}
    dump(out/'receipt.json',rec)
    cards=''.join('<figure><a href="%s"><img loading="lazy" src="%s"></a><figcaption>%s · %s · %s px<br>%s</figcaption></figure>'%(s['raw'],s['raw'],s['id'],html.escape(s['labelDraft']),'×'.join(map(str,s['pixelSize'])),html.escape(', '.join(s['risk']) or '候选；需核字')) for s in slots)
    (out/'review.html').write_text('<meta charset=utf-8><title>整页候选切框核对</title><style>body{max-width:1200px;margin:1em auto;background:#f5f2e8;color:#282719;font:16px system-ui}section{display:grid;grid-template-columns:repeat(auto-fit,minmax(205px,1fr));gap:.75em}figure{margin:0;padding:.6em;background:white;border-radius:8px}img{max-width:100%}figure img{display:block;height:170px;width:100%;object-fit:contain}small{color:#685}</style><h1>'+html.escape(cfg['name'])+'</h1><p>原像素候选，绿框也只是待核，不是已验收；金框优先查。点击单字可查看实际像素。释文不自动推断；不能用框数代替成字数。</p><a href="overview.jpg"><img src="overview.jpg"></a><section>'+cards+'</section>','utf8')
    from review_app import make as make_review
    make_review(out,rec,cfg,src)
    print(json.dumps({k:v for k,v in rec.items() if k not in ('slots','columns')},ensure_ascii=False))
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('config',type=Path);p.add_argument('out',type=Path);p.add_argument('--partition-engine',choices=('original','vectorized'),default='original');p.add_argument('--png-workers',type=int,choices=(1,2),default=1);o=p.parse_args();run(o.config,o.out,o.partition_engine,o.png_workers)
