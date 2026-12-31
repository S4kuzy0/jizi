"""Measured observation on the already authorized 11 RGB crops.
No restoration, output images, auto adoption, or original changes.
Paired synthetic degradations show within-image ranking behavior, never historical truth.
"""
import argparse,hashlib,io,json,pathlib,time
import numpy as np
from research_paths import candidate_path
from PIL import Image,ImageFilter
def need(v,msg):
    if not v:raise ValueError(msg)
def sha(b):return hashlib.sha256(b).hexdigest()
def read(p,digest):
    b=p.read_bytes();need(sha(b)==digest,'sample manifest hash mismatch '+p.name);return json.loads(b)
def contrast(a):
    p=np.percentile(a,[5,10,85,90,95,97])
    return {'grayP05':round(float(p[0]),2),'grayP90':round(float(p[3]),2),'visibleRangeP95P05':round(float(p[4]-p[0]),2),
       'brightTailRangeP97P85':round(float(p[5]-p[2]),2),'darkContrastP90P10':round(float(p[3]-p[1]),2)}
def gray(im):
    return np.array(im.convert('L'),dtype=np.float32)
def grad(a):
    gy,gx=np.gradient(a)
    return np.hypot(gx,gy)
def anchor_meas(a,rows):
    report=[]
    for r in rows:
        for side in ('anchorA','anchorB'):
            x,y=r[side];R=r['radius']; yy,xx=np.mgrid[max(0,y-R):min(a.shape[0],y+R+1),max(0,x-R):min(a.shape[1],x+R+1)]
            v=a[yy,xx][(xx-x)**2+(yy-y)**2<=R*R]
            need(v.size>0,'empty anchor')
            report.append({'case':r['case'],'side':side,'expectedVisibleConnectivity':r['expectedVisibleConnectivity'],
                           'localMinGray':float(v.min()),'centerGray':float(a[y,x])})
    return report
def jpeg(im):
    b=io.BytesIO();im.save(b,format='JPEG',quality=40,subsampling=0,optimize=False)
    b.seek(0)
    return Image.open(b).convert('RGB')
def degrade(im,scale):
    if scale==1:return jpeg(jpeg(im))
    return im.filter(ImageFilter.GaussianBlur(.65*(scale/2))).resize((max(1,im.width//scale),max(1,im.height//scale)),Image.Resampling.LANCZOS).resize(im.size,Image.Resampling.BICUBIC)
def main():
    p=argparse.ArgumentParser();p.add_argument('--samples',type=pathlib.Path,required=True);p.add_argument('--output',type=pathlib.Path,required=True);p.add_argument('--manifest-sha256',required=True);p.add_argument('--anchors-sha256',required=True);o=p.parse_args();o.output=candidate_path(o.output);start=time.perf_counter()
    need(not o.output.exists(),'new output required')
    root=o.samples.resolve();m=read(root/'manifest.json',o.manifest_sha256);anchors=read(root/'manual-anchors.json',o.anchors_sha256)
    need(isinstance(m.get('crops'),list) and 1<=len(m['crops'])<=256 and isinstance(anchors.get('cases'),list),'bounded explicit sample manifest required')
    cases=[];passcounts={str(k):0 for k in (1,2,4)}
    for s in m['crops']:
        f=root/s['file'];need(root.resolve() in f.resolve().parents and f.is_file() and f.stat().st_size<=2*1024*1024,'unexpected crop path/size')
        b=f.read_bytes();need(sha(b)==s['pngSHA256'],'source crop fileSHA')
        im=Image.open(io.BytesIO(b)).convert('RGB');need(4<=im.width and 4<=im.height and im.width*im.height<=1000000,'sample size bound');need(list(im.size)==s['dimensions'] and sha(im.tobytes())==s['rgbSHA256'],'RGB source mismatch')
        a=gray(im);g=grad(a);q=float(np.percentile(g,90)); mask=(g>=q)&(g>3); mask[:2,:]=False;mask[-2:,:]=False;mask[:,:2]=False;mask[:,-2:]=False
        need(np.count_nonzero(mask)>10,'insufficient visible edge samples')
        edge=float(np.mean(g[mask]));ar=[x for x in anchors['cases'] if x['id']==s['id']]
        report={'id':s['id'],'source':s['source'],'dimensions':list(im.size),'rgbSHA256':s['rgbSHA256'],'contrastProxy':contrast(a),
                'referenceStrongEdgePixels':int(mask.sum()),'meanRefStrongGradient':edge,
                'nativeAnchorObservations':anchor_meas(a,ar),'sameSceneSynthetic':[]}
        for scale in (1,2,4):
            v=gray(degrade(im,scale));vg=grad(v);r=float(np.mean(vg[mask])/edge);e=contrast(v)
            mse=float(np.mean((a-v)**2))
            report['sameSceneSynthetic'].append({'mode':'two JPEG q40 same dimensions' if scale==1 else 'blur/downsample then bicubic to source pixels',
               'scale':scale,'strongEdgeRetention':r,'grayPSNR':10*np.log10(255**2/mse) if mse else None,'contrastProxy':e,'anchorObservations':anchor_meas(v,ar)})
            if r<.9:passcounts[str(scale)]+=1
        need(sha(f.read_bytes())==s['pngSHA256'],'source crop changed')
        cases.append(report)
    report={'schema':'read-only-sampled-original-quality-proxy-v1','sourceReference':'existing observable RGB only, not original unspread ink or ideal brush',
      'crops':len(cases),'anchorCount':len(anchors['cases']),'fixedSyntheticScenarios':len(cases)*3,
      'retentionBelow0p9Counts':passcounts,
      'strongEdgeRetentionMedians':{str(x):float(np.median([t['sameSceneSynthetic'][(1,2,4).index(x)]['strongEdgeRetention'] for t in cases])) for x in (1,2,4)},
      'limitations':'Requires registered same-scene reference mask. Bright/dark percentiles are not segmentation, and depend on paper, shadows, rubbing polarity, brush. No absolute cross-source sharpness ranking; JPEG quality and scaling history cannot be inferred uniquely. Synthetic scenes only.',
      'cases':cases,'productionWrites':False,'elapsedSeconds':time.perf_counter()-start}
    with o.output.open('x',encoding='utf-8') as f:json.dump(report,f,ensure_ascii=False,indent=2)
    print(json.dumps({k:v for k,v in report.items() if k!='cases'},ensure_ascii=False))
if __name__=='__main__':main()
