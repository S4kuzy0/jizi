"""Research-only topology evaluation of supplied masks; never alters input or synthesizes ink."""
from __future__ import annotations
import argparse, hashlib, json
from pathlib import Path
from collections import deque
import numpy as np
from PIL import Image
from research_paths import candidate_path

def file_sha(p):
    with p.open("rb") as f:
        return hashlib.file_digest(f,"sha256").hexdigest()

def require(condition, msg):
    if not condition:
        raise ValueError(msg)

def read_mask(root, record, threshold, maximum):
    p=(root/record["file"]).resolve()
    require(root in p.parents and p.is_file(),"mask outside declared input root")
    require(file_sha(p)==record["sha256"],"mask SHA mismatch")
    with Image.open(p) as im:
        require(im.mode=="L","explicit native-sized L alpha mask required")
        require(im.width*im.height<=maximum and im.width>1 and im.height>1,"mask pixel budget exceeded")
        a=np.array(im)
    require(list(a.shape[::-1])==record["size"],"mask dimensions mismatch")
    require(file_sha(p)==record["sha256"],"mask changed during read")
    return a>=threshold

def anchor_pixels(mask, point, radius):
    x,y=point
    require(type(x) is int and type(y) is int and type(radius) is int and radius>=0,"invalid anchor")
    h,w=mask.shape
    require(0<=x<w and 0<=y<h,"anchor outside assessment ROI")
    yy,xx=np.mgrid[max(0,y-radius):min(h,y+radius+1),max(0,x-radius):min(w,x+radius+1)]
    sel=((xx-x)**2+(yy-y)**2<=radius*radius)&mask[yy,xx]
    return list(zip(yy[sel].tolist(),xx[sel].tolist()))

def connectivity(mask,a,b,radius,roi=None):
    h,w=mask.shape
    if roi is not None:
        require(isinstance(roi,list) and len(roi)==4 and all(type(x)is int for x in roi),"invalid ROI")
        x,y,X,Y=roi;require(0<=x<X<=w and 0<=y<Y<=h,"ROI outside mask")
        mask=mask[y:Y,x:X];a=[a[0]-x,a[1]-y];b=[b[0]-x,b[1]-y]
    starts=anchor_pixels(mask,a,radius);end=set(anchor_pixels(mask,b,radius))
    if not starts or not end:return "missing_anchor"
    seen=np.zeros(mask.shape,bool);q=deque(starts)
    for yy,xx in starts:seen[yy,xx]=True
    H,W=mask.shape
    while q:
        yy,xx=q.popleft()
        if (yy,xx) in end:return "connected"
        for dy in (-1,0,1):
            for dx in (-1,0,1):
                Y,X=yy+dy,xx+dx
                if (dy or dx) and 0<=Y<H and 0<=X<W and mask[Y,X] and not seen[Y,X]:
                    seen[Y,X]=True;q.append((Y,X))
    return "separate"

def evaluate(manifest_path,threshold=128,maximum=1000000):
    p=Path(manifest_path).resolve();root=p.parent;digest=file_sha(p);m=json.loads(p.read_text("utf8"))
    require(m.get("schema")=="jizi-manually-anchored-connectivity-v1","explicit observation schema required")
    require(type(threshold)is int and 1<=threshold<=255 and type(maximum)is int and 1<=maximum<=4000000,"invalid thresholds/budget")
    tests=m.get("cases");require(isinstance(tests,list) and 1<=len(tests)<=256,"case budget")
    out=[];counts={}
    for case in tests:
        expected=case["expected"]
        require(expected in ("connected","separate","unknown"),"explicit human observation required")
        require(len(case["masks"])<=16,"mask method budget")
        seen_methods=set()
        shape=None
        for record in case["masks"]:
            method=record["method"];require(isinstance(method,str) and method and method not in seen_methods,"duplicate method");seen_methods.add(method)
            mask=read_mask(root,record,threshold,maximum)
            require(shape is None or shape==mask.shape,"candidate masks must share native registration")
            shape=mask.shape
            measured=connectivity(mask,case["anchorA"],case["anchorB"],case["radius"],case.get("roi"))
            c=counts.setdefault(method,{"observations":0,"correctConnected":0,"correctSeparate":0,"falseBridge":0,"brokenConnection":0,"missingAnchor":0,"unknown":0})
            c["observations"]+=1
            if measured=="missing_anchor":c["missingAnchor"]+=1
            if expected=="unknown":c["unknown"]+=1
            elif measured==expected:c["correctConnected" if expected=="connected" else "correctSeparate"]+=1
            elif measured=="connected":c["falseBridge"]+=1
            elif measured=="separate":c["brokenConnection"]+=1
            out.append({"case":case["id"],"method":method,"expected":expected,"measured":measured,"inputSHA256":record["sha256"]})
    require(file_sha(p)==digest,"manifest changed")
    return {"schema":"jizi-connectivity-research-report-v1","manifestSHA256":digest,"threshold":threshold,"connectivity":8,"counts":counts,"observations":out,"productionWrites":False,"limitations":"Only user-labelled visible anchor topology in native registered region. Unknown remains unknown; connected pixels do not prove historical stroke order or restoration correctness. No mask modifications."}

def main():
    a=argparse.ArgumentParser();a.add_argument("manifest",type=Path);a.add_argument("output",type=Path);a.add_argument("--threshold",type=int,default=128)
    q=a.parse_args();r=evaluate(q.manifest,q.threshold)
    with candidate_path(q.output).open("x",encoding="utf8") as f:json.dump(r,f,ensure_ascii=False,indent=2)
    print(json.dumps({"counts":r["counts"],"productionWrites":False},ensure_ascii=False))
if __name__=="__main__":main()
