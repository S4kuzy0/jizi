"""Conservative source-only frame QA. No production writes, no truth access."""
from __future__ import annotations

import hashlib
import json
import math
import os
import re
from collections import defaultdict
from pathlib import Path

import numpy as np
from PIL import Image
from research_paths import candidate_path

VERSION = "native-v1.3.0"
DEFAULTS = {
    "minAnchorPixels": 12, "minAddedPixels": 5, "minStrongAddedPixels": 3,
    "strongAlpha": 64, "minStrongAddedFraction": 0.50, "minAnchorFraction": 0.60, "maxAddedFraction": 0.40,
    "maxExtensionFraction": 0.28, "maxExtensionPixels": 40,
    "minClearancePixels": 2, "minClearanceFraction": 0.035,
    "minShapeDensity": 0.055, "maxAspectRatio": 12.0,
    # Require a robust native-pixel strong seam, not any weak 8-connected fringe.
    "edgeContactAlpha": 128, "minStrongEdgeContactPixels": 3, "minDirectStrongEdgeContactPixels": 2,
    "maxImagePixels": 18_000_000, "maxRuns": 1_600_000,
    # Review ranking only; none of these change V1.0 automatic expansion gates.
    "sharedBridgeAlpha": 160, "localStrongAlpha": 80, "localMinArea": 5,
    "localCoreMinFraction": 0.14, "localFarFraction": 0.075,
    "localEdgeFraction": 0.14, "localNeighborRatio": 0.72,
}

def h(a):
    return hashlib.sha256(a.tobytes() if isinstance(a, np.ndarray) else a).hexdigest()

def file_hash(p):
    sha = hashlib.sha256()
    with open(p, "rb") as f:
        for block in iter(lambda:f.read(1024*1024),b""):
            sha.update(block)
    return sha.hexdigest()

def box(v):
    if not isinstance(v,(list,tuple)) or len(v)!=4 or any(type(t) is not int for t in v):
        raise ValueError("expected integral native XYXY half-open region")
    x,y,X,Y=v
    if x<0 or y<0 or X<=x or Y<=y: raise ValueError(f"invalid box {v}")
    return tuple(v)

def contains(a,b):
    return a[0]<=b[0] and a[1]<=b[1] and a[2]>=b[2] and a[3]>=b[3]

def join(a,b): return min(a[0],b[0]),min(a[1],b[1]),max(a[2],b[2]),max(a[3],b[3])
def intersect(a,b):
    q=(max(a[0],b[0]),max(a[1],b[1]),min(a[2],b[2]),min(a[3],b[3]))
    return q if q[0]<q[2] and q[1]<q[3] else None
def slices(b,base): return (slice(b[1]-base[1],b[3]-base[1]),slice(b[0]-base[0],b[2]-base[0]))
def expand(b,d,within):
    return (max(within[0],b[0]-d),max(within[1],b[1]-d),min(within[2],b[2]+d),min(within[3],b[3]+d))
def center(b):return ((b[0]+b[2])/2,(b[1]+b[3])/2)
def posbox(a,region):
    yy,xx=np.nonzero(a)
    if len(xx)==0:return None
    return (int(xx.min())+region[0],int(yy.min())+region[1],int(xx.max())+region[0]+1,int(yy.max())+region[1]+1)

def resolve(parent,p):
    q=Path(p)
    return (q if q.is_absolute() else parent/q).resolve()

def load_alpha(p,region,sha):
    shape=region[3]-region[1],region[2]-region[0]
    if p.suffix.lower()==".bin":
        a=np.fromfile(p,dtype=np.uint8).reshape(shape)
    else:
        with Image.open(p) as im:
            if im.mode!="L": raise ValueError(f"alpha image must be L: {p}")
            a=np.array(im)
    if a.shape!=shape or h(a).lower()!=str(sha).lower():
        raise ValueError(f"raw L dimensions or SHA mismatch: {p}")
    return a

def labels(mask,max_runs):
    # 8-connectivity, run-length union-find; no optional runtime dependency.
    H,W=mask.shape
    p=[]; runs=[]; prev=[]
    def root(k):
        while p[k]!=k:p[k]=p[p[k]];k=p[k]
        return k
    for y in range(H):
        r=np.r_[False,mask[y],False];e=np.flatnonzero(r[1:]!=r[:-1]);now=[];i=0
        for l,r in zip(e[::2],e[1::2]):
            l=int(l);r=int(r);k=len(p);p.append(k);now.append((l,r,k));runs.append((y,l,r,k))
            if len(runs)>max_runs:raise ValueError("source texture exceeds configured connected-run budget; manual review")
            while i<len(prev) and prev[i][1]<l:i+=1
            j=i
            while j<len(prev) and prev[j][0]<=r:
                a,b=root(k),root(prev[j][2])
                if a!=b:p[b]=a
                j+=1
        prev=now
    out=np.zeros(mask.shape,np.int32);cc={}; ids={}
    for y,l,r,k in runs:
        k=root(k);cid=ids.setdefault(k,len(ids)+1);out[y,l:r]=cid
        if cid not in cc: cc[cid]=[r-l,l,y,r,y+1]
        else:
            d=cc[cid];d[0]+=r-l;d[1]=min(d[1],l);d[2]=min(d[2],y);d[3]=max(d[3],r);d[4]=max(d[4],y+1)
    return out,cc

def rect_distance(a,b):
    dx=max(0,a[0]-b[2],b[0]-a[2]);dy=max(0,a[1]-b[3],b[1]-a[3])
    return math.hypot(dx,dy)

def local_profile(record,cfg):
    old=record["old"];reg=record["reg"]
    if old is None or not old.any():return None
    # Native candidate mask topology is independent of low-alpha bridges outside it.
    lab0, cc0=labels(old>0,cfg["maxRuns"])
    parts=[]
    for cid,(area,x,y,X,Y) in cc0.items():
        if area<2:continue
        q=(x,y,X,Y);v=old[slices(q,(0,0,old.shape[1],old.shape[0]))]
        select=lab0[y:Y,x:X]==cid
        strength=int(np.count_nonzero(v[select]>=cfg["localStrongAlpha"]))
        native=(x+reg[0],y+reg[1],X+reg[0],Y+reg[1])
        points=np.argwhere(select)
        if len(points):
            cy,cx=points.mean(axis=0);cent=(float(cx+x+reg[0]),float(cy+y+reg[1]))
        else:cent=center(native)
        parts.append(dict(cid=cid,area=area,box=native,strong=strength,center=cent,localBox=q))
    if not parts:return None
    main=max(parts,key=lambda x:(x["strong"],x["area"]))
    largest=main["area"]
    nominal=max(4,min(reg[2]-reg[0],reg[3]-reg[1]))
    # A robust main envelope contains large physically adjacent body portions, but
    # refuses to absorb large isolated exterior blobs merely because of area.
    major=[q for q in parts if q["area"]>=max(10,largest*cfg["localCoreMinFraction"])
           and q["strong"]>=max(3,q["area"]*.25)
           and (q is main or rect_distance(q["box"],main["box"])<=max(3,nominal*.18))]
    if main not in major:major.append(main)
    core=main["box"]
    for q in major:core=join(core,q["box"])
    ccenter=tuple(sum(q["center"][i]*max(1,q["strong"]) for q in major)/sum(max(1,q["strong"]) for q in major) for i in range(2))
    return {"labels":lab0,"parts":parts,"main":main,"major":major,"core":core,"center":ccenter,"scale":nominal}

def inspect_local_fragments(records,source_label,source_region,cfg,f):
    """Review-only local topology; never mutates ownership or automatic proposals."""
    profiles={}
    grid=defaultdict(list)
    for r in records:
        c=r["cell"]
        if c.get("kind")!="body" or r["old"] is None:continue
        profile=local_profile(r,cfg)
        if not profile:continue
        profiles[r["idx"]]=profile
        col,row=c.get("column"),c.get("row")
        if isinstance(col,int) and isinstance(row,int):grid[(col,row)].append(r)
    for r in records:
        pr=profiles.get(r["idx"])
        if not pr:continue
        c=r["cell"];reg=r["reg"];col,row=c.get("column"),c.get("row")
        main=pr["main"];core=pr["core"];scale=pr["scale"]
        adjacent=[]
        if isinstance(col,int) and isinstance(row,int):
            for dc,dr in ((0,-1),(0,1),(-1,0),(1,0)):
                for o in grid.get((col+dc,row+dr),[]):
                    adjacent.append((o,"row" if dr else "column",profiles[o["idx"]]))
        # Candidate-specific coordinates are exact decoded old alpha, not guessed
        # source assignment. A detached piece may be a genuine dot or abrasion.
        foreign=[];remote=[]
        for part in pr["parts"]:
            if part is main:continue
            b=part["box"];area=part["area"];strong=part["strong"]
            # For attribution, compare to the rest of the robust envelope, rather
            # than let a sufficiently large wrong-neighbor component pull the
            # body's own anchor toward itself.
            own=main["box"]
            for q in pr["major"]:
                if q is not part:own=join(own,q["box"])
            od=rect_distance(b,own)
            pcenter=part["center"];oc=center(own)
            margin=min(b[0]-reg[0],b[1]-reg[1],reg[2]-b[2],reg[3]-b[3])
            minarea=cfg["localMinArea"]
            strong_enough=area>=minarea and strong>=max(2,area*.33)
            if not strong_enough and area<2:continue
            best=None
            for other,typ,op in adjacent:
                nb=op["core"];np0=op["center"];nd=rect_distance(b,nb)
                axis=1 if typ=="row" else 0
                direct=(np0[axis]-oc[axis])*(pcenter[axis]-oc[axis])>0
                # Nearest true core gap is more reliable than a padded frame's
                # center for actual plate layout; retain evidence if merely likely.
                if not direct or abs(np0[axis]-oc[axis])<max(3,scale*.2):continue
                near_edge=(margin<=max(2,scale*cfg["localEdgeFraction"]))
                close=(nd+max(1,scale*.015)<od and nd<=od*cfg["localNeighborRatio"]) or nd<=max(1,scale*.07)
                centerd=abs(np0[axis]-pcenter[axis]);thisd=abs(oc[axis]-pcenter[axis])
                if strong_enough and near_edge and od>=max(2,scale*.035) and close and centerd<=max(thisd*1.15,scale*.20):
                    score=(nd-od,centerd-thisd)
                    if best is None or score<best[0]:best=(score,other,typ,nd,own)
            if best:
                _,other,typ,nd,own=best
                foreign.append((part,other,typ,nd,own,od))
                continue
            outside=rect_distance(b,core)
            # Remote edge specks / loose adjacent fragments: detect component
            # groups, even when the entire source is linked by weak paper texture.
            # Individual close isolated dots are not classified as definite dirt.
            far=outside>=max(2,scale*cfg["localFarFraction"])
            outer=margin<=max(2,scale*cfg["localEdgeFraction"])
            if far and (outer or outside>=max(3,scale*.17)):
                remote.append((part,outside,outer))
        by_recipient=defaultdict(list)
        for q,other,typ,nd,own,od in foreign:
            by_recipient[(other["idx"],typ)].append((q,other,nd,own,od))
        def proof(parts):
            bb=parts[0]["box"]
            for q in parts:bb=join(bb,q["box"])
            ids=[];details=[]
            for q in parts:
                x,y,X,Y=q["localBox"];lm=pr["labels"][y:Y,x:X]==q["cid"]
                source_ids=sorted(set(map(int,np.unique(source_label[slices(q["box"],source_region)][lm])))-{0})
                ids.extend(source_ids)
                details.append({"localComponentId":q["cid"],"nativeBox":list(q["box"]),"localBox":list(q["localBox"]),
                                "area":q["area"],"strongPixels":q["strong"],"globalSourceComponents":source_ids})
            return bb,sorted(set(ids)),details
        for (_,typ),ls in by_recipient.items():
            parts=[x[0] for x in ls];other=ls[0][1];bb,ids,details=proof(parts)
            f(c,typ,"Detached actual candidate component lies toward and much closer to adjacent physical glyph core. Possible wrong ownership; genuine dots or paper texture still require human review; no automatic movement.",
              risk="medium",confidence="candidate-local-source" if r["exact"] else "candidate-local-geometry",components=ids,
              area=sum(q["area"] for q in parts),sourceBox=bb,
              extra={"possibleRecipient":other["cell"]["id"],"candidateLocalComponents":details,"donorCoreBox":list(ls[0][3]),
                     "recipientCoreBox":list(profiles[other["idx"]]["core"]),"measuredOwnGap":ls[0][4],"measuredNeighborGap":ls[0][2],
                     "reviewOnly":True})
        if remote:
            total=sum(q["area"] for q,_,_ in remote);peak=max(q["area"] for q,_,_ in remote)
            strong=sum(q["strong"] for q,_,_ in remote)
            # Multiple tiny, remote specks may establish a meaningful texture
            # concern; one microscopic fleck alone is low-priority evidence only.
            substantive=(peak>=max(7,main["area"]*.025) and strong>=3) or (total>=10 and len(remote)>=2 and strong>=3)
            micro=(peak>=3 and total>=4)
            if substantive or micro:
                parts=[q for q,_,_ in remote];bb,ids,details=proof(parts)
                action="review" if substantive else "none"
                f(c,"neighbor","Remote disconnected measured ink outside robust main-glyph envelope; may be foreign fragment or paper grain, not proven removable. Preserve all pixels until human attribution.",
                  act=action,risk="medium" if substantive else "low",confidence="candidate-local-source" if r["exact"] else "candidate-local-geometry",
                  components=ids,area=total,sourceBox=bb,extra={"candidateLocalComponents":details,"robustCoreBox":list(core),
                  "maxGap":max(d for _,d,_ in remote),"reviewOnly":True,"protectionOnly":not substantive})

def atomic_json(path,data):
    q=path.with_suffix(path.suffix+".tmp")
    q.write_text(json.dumps(data,ensure_ascii=False,indent=2),"utf8")
    os.replace(q,path)

def png(path,a):
    tmp=path.with_name(path.name+".tmp")
    Image.fromarray(a,"L").save(tmp,format="PNG")
    os.replace(tmp,path)

def config_of(overrides):
    cfg={**DEFAULTS}
    for k,v in (overrides or {}).items():
        if k not in cfg:raise ValueError(f"unknown configuration: {k}")
        if not isinstance(v,(int,float)) or isinstance(v,bool) or not math.isfinite(v) or v<0:raise ValueError(f"invalid configuration {k}")
        cfg[k]=v
    for k in ("minStrongAddedFraction","minAnchorFraction","maxAddedFraction","maxExtensionFraction","minClearanceFraction","minShapeDensity","localCoreMinFraction","localFarFraction","localEdgeFraction","localNeighborRatio"):
        if not 0<=cfg[k]<=1:raise ValueError(k)
    for k in ("minAnchorPixels","minAddedPixels","minStrongAddedPixels","strongAlpha","maxExtensionPixels","minClearancePixels","maxImagePixels","maxRuns","sharedBridgeAlpha","localStrongAlpha","localMinArea","edgeContactAlpha","minStrongEdgeContactPixels","minDirectStrongEdgeContactPixels"):
        if type(cfg[k]) is not int:raise ValueError(k)
    if cfg["strongAlpha"]>255 or cfg["edgeContactAlpha"]<128 or cfg["edgeContactAlpha"]>255 or cfg["minStrongEdgeContactPixels"]<3 or cfg["minDirectStrongEdgeContactPixels"]<2 or cfg["minAnchorPixels"]<1 or cfg["minClearancePixels"]<1:raise ValueError("unsafe configuration")
    return cfg

def analyze_case(input_path, output_dir, config=None, apply_auto=True):
    ip=Path(input_path).resolve(); od=candidate_path(output_dir); par=ip.parent
    if ip.name.lower()!="input.json":raise ValueError("explicit input.json required")
    if od==par or od in par.parents:raise ValueError("output must be a separate isolated directory")
    if od.exists() and any(od.iterdir()):raise FileExistsError("output directory must be new or empty")
    c=json.loads(ip.read_text("utf8")); cfg=config_of(config)
    if c.get("schema")!="jizi-frameqa-native-v1":raise ValueError("unrecognized input schema")
    s=c["source"];sr=box(s["alphaRegion"]);W,H=s["imageSize"]
    if type(W) is not int or type(H) is not int or not contains((0,0,W,H),sr):raise ValueError("source region outside original image")
    if (sr[2]-sr[0])*(sr[3]-sr[1])>cfg["maxImagePixels"]:raise ValueError("source alpha exceeds configured resource bound")
    source_image=resolve(par,s["imagePath"]);source_alpha=resolve(par,s["alphaPath"]) if s.get("alphaPath") else None
    if file_hash(source_image).lower()!=str(s["imageSHA256"]).lower():raise ValueError("native image SHA mismatch")
    with Image.open(source_image) as im:
        if im.size!=(W,H):raise ValueError("native image dimensions mismatch")
    a=load_alpha(source_alpha,sr,s["alphaSHA256"]) if source_alpha is not None else None
    if a is None and s.get("sourceExact") is True:raise ValueError("sourceExact requires an alpha file")
    found=[]; patches=[]; records=[]; bad_global=[]; ids=set()
    cellmask=[]; owner=np.zeros((sr[3]-sr[1],sr[2]-sr[0]),np.int32)
    def f(cell,t,reason,act="review",risk="high",confidence="heuristic",components=None,area=0,sourceBox=None,extra=None):
        if confidence=="exact" and s.get("sourceExact") is not True:confidence="diagnostic-alpha" if a is not None else "geometry-only"
        d={"id":cell["id"],"type":t,"risk":risk,"confidence":confidence,"action":act,
           "sourceBox":list(sourceBox or cell.get("sourceBox") or cell.get("maskRegion") or sr),
           "componentIds":list(components or []),"reason":reason,"needsHuman":act=="review",
           "pixelEvidence":{"sourceRegion":list(sr),"area":int(area),"oldMaskSHA256":cell.get("maskSHA256")}}
        if extra:d["pixelEvidence"].update(extra)
        found.append(d)
        return d
    for idx,cell in enumerate(c["cells"],1):
        cell=dict(cell);ident=cell["id"]
        if not isinstance(ident,str) or not ident or ident in ids:raise ValueError("duplicate/invalid stable cell ID")
        ids.add(ident)
        kind=cell.get("kind","body");cell["kind"]=kind
        declared_analysis=cell.get("analysisOnly") is True
        declared_held=cell.get("held") is True
        declared_special=kind in ("shared","group","damage","ambiguous","blank","seal","repeat")
        declared_protection=declared_analysis or declared_held or declared_special
        reg=box(cell.get("maskRegion") or cell.get("sourceBox"))
        if not contains(sr,reg):raise ValueError(f"cell {ident} outside source alpha")
        cell["maskRegion"]=reg
        if cell.get("sourceBox") is not None:
            cell["sourceBox"]=box(cell["sourceBox"])
            if not contains(sr,cell["sourceBox"]):raise ValueError("sourceBox out of bounds")
        old=None; path=None;exact=False; count=0
        if cell.get("maskPath"):
            path=resolve(par,cell["maskPath"]); old=load_alpha(path,reg,cell["maskSHA256"])
            sub=a[slices(reg,sr)] if a is not None else None;positive=old>0;count=int(positive.sum())
            exact=bool(sub is not None and np.all((old==0)|(old==sub)))
            if not exact:
                conflict_reason="Candidate alpha differs from measured source values; no autonomous repair." if a is not None else "No source alpha available; geometry-only analysis, exact source comparison impossible."
                if declared_analysis:
                    f(cell,"identity",conflict_reason+" Explicit analysisOnly provenance is known; protective evidence, not a newly detected identity error or clean judgment.",
                      act="none",risk="low",confidence="declared-provenance",extra={"protectionOnly":True,"autoBlocked":True,"declaredAnalysisOnly":True})
                else:
                    f(cell,"identity",conflict_reason,confidence="exact" if a is not None and s.get("sourceExact") is True else "geometry-only")
                if not cell.get("analysisOnly",False):bad_global.append(f"non-exact source alpha: {ident}")
            ov=owner[slices(reg,sr)]
            conflicts=np.unique(ov[positive & (ov>0)])
            if len(conflicts):
                bad_global.append(f"overlapping positive owners: {ident}")
                f(cell,"source-shared","Positive source ownership overlaps another original candidate.",confidence="exact",area=np.count_nonzero(positive&(ov>0)))
            # Keep occupied pixels even in analysis-only masks to prevent imports.
            ov[positive&(ov==0)]=idx
        else:
            cell["analysisOnly"]=True
            if declared_protection:
                f(cell,"identity","No independent candidate mask; position was already explicitly preserved as source evidence. Not a clean judgment.",
                  act="none",risk="low",confidence="declared-protection",extra={"protectionOnly":True,"autoBlocked":True})
            else:
                f(cell,"identity","No exact existing candidate mask and no prior source-evidence protection declared; requires investigation.")
        if kind!="body":
            special_type={"shared":"source-shared","group":"source-shared","damage":"damage","ambiguous":"damage","blank":"blank","seal":"seal","repeat":"repeat"}.get(kind,"identity")
            if declared_special:
                f(cell,special_type,"Known non-body source position: no autonomous expansion. Shared source group ownership remains exclusive; no clean or separable claim.",
                  act="none",risk="low",confidence="declared-protection",extra={"protectionOnly":True,"autoBlocked":True,"declaredKind":kind})
            else:
                f(cell,special_type,"Unknown non-body kind requires review; no autonomous expansion.")
        if declared_held or declared_analysis:
            f(cell,"damage" if declared_held else "identity","Explicit held/analysis-only policy protects source evidence; not a new defect finding and not a clean claim.",
              act="none",risk="low",confidence="declared-protection",extra={"protectionOnly":True,"autoBlocked":True,
              "declaredHeld":declared_held,"declaredAnalysisOnly":declared_analysis})
        if kind=="blank":
            if count>0:
                f(cell,"neighbor","Declared blank position actually has a nonempty existing candidate mask; inspect source ownership, no auto.",
                  confidence="exact" if exact else "candidate-local-geometry",area=count,sourceBox=posbox(old,reg))
            elif a is not None:
                # A blank cell can legitimately have plate texture or adjacent
                # strokes. Alert only on substantial coherent strong ink in its
                # actual central field, not ordinary positive weak paper grain.
                w0,h0=reg[2]-reg[0],reg[3]-reg[1]
                mx,my=max(1,int(w0*.2)),max(1,int(h0*.2))
                inner=(reg[0]+mx,reg[1]+my,reg[2]-mx,reg[3]-my)
                if inner[0]<inner[2] and inner[1]<inner[3]:
                    v=a[slices(inner,sr)]
                    _,parts=labels(v>=cfg["sharedBridgeAlpha"],cfg["maxRuns"])
                    coherent=[q for q in parts.values() if q[0]>=max(12,int(v.size*.025))]
                    if coherent:
                        n,x,y,X,Y=max(coherent,key=lambda q:q[0])
                        f(cell,"neighbor","Declared blank contains substantial measured strong source ink in the interior. Could be foreign glyph, mark or source damage; investigate, no auto.",
                          confidence="source-exact-conservative" if s.get("sourceExact") is True else "diagnostic-alpha",
                          area=n,sourceBox=(inner[0]+x,inner[1]+y,inner[0]+X,inner[1]+Y))
        records.append({"cell":cell,"reg":reg,"old":old,"path":path,"exact":exact,"positive":count,"inkbox":posbox(old,reg) if old is not None else None,"idx":idx})
    if s.get("sourceExact") is not True:bad_global.append("sourceExact was not asserted")
    if a is None:bad_global.append("Source alpha unavailable; geometry-only findings.")
    # Source component IDs deterministic for exact source alpha and this algorithm version.
    lab,cc=labels(a>0,cfg["maxRuns"]) if a is not None else (np.zeros(owner.shape,np.int32),{})
    owned_components=defaultdict(set)
    # Restrict component queries to positive candidates; no full source per-cell scan.
    for r in records:
        if r["old"] is None:continue
        cur=lab[slices(r["reg"],sr)][r["old"]>0]
        for cid in np.unique(cur):
            if cid>0:owned_components[int(cid)].add(r["idx"])
    # Strong connectivity is used exclusively to rank shared-source alerts.
    # The 8-connected positive-source ownership graph and every V1.0 auto
    # veto remain unchanged even for weak bridges.
    strong_shared=set()
    if a is not None and any(len(v)>1 for v in owned_components.values()):
        sl,sc=labels(a>=cfg["sharedBridgeAlpha"],cfg["maxRuns"])
        strong_owners=defaultdict(set)
        for r in records:
            if r["old"] is None:continue
            sub=sl[slices(r["reg"],sr)]
            for sid in np.unique(sub[r["old"]>0]):
                if sid>0:strong_owners[int(sid)].add(r["idx"])
        for sid,sowners in strong_owners.items():
            if len(sowners)>1:
                _,x,y,X,Y=sc[sid]
                actual=sl[y:Y,x:X]==sid
                strong_shared.update(map(int,np.unique(lab[y:Y,x:X][actual])))
        del sl,sc,strong_owners
    inspect_local_fragments(records,lab,sr,cfg,f)
    pending=[]
    for r in records:
        cell=r["cell"];reg=r["reg"];old=r["old"];idx=r["idx"]; ink=r["inkbox"]
        if old is None or not ink or cell.get("kind")!="body":continue
        if a is None:
            if any(ink[j]==reg[j] for j in range(4)):
                f(cell,"clip","Observed candidate ink touches crop edge; source alpha unavailable, cannot establish clipping or propose source repair.",confidence="geometry-only",sourceBox=ink)
            for other in records:
                if other is r or not other["inkbox"]:continue
                if intersect(ink,other["inkbox"]):
                    f(cell,"neighbor","Candidate ink bounding boxes overlap geometrically; ownership and true stroke continuity unresolved.",confidence="geometry-only",sourceBox=ink,extra={"possibleRecipient":other["cell"]["id"]})
            continue
        labs=lab[slices(reg,sr)]
        owncid=np.unique(labs[old>0]); gid=cell.get("kind")
        # Missing disconnected source ink may be a genuine detached dot, another
        # character, or texture. Report only clearly substantial near-frame evidence.
        relevant=np.unique(labs)
        for u in relevant:
            u=int(u)
            if u<=0 or u in owncid or owned_components.get(u):
                continue
            area0,x0,y0,X0,Y0=cc[u]
            if area0 < max(cfg["minAnchorPixels"], int(r["positive"]*.08)):
                continue
            ub=(x0+sr[0],y0+sr[1],X0+sr[0],Y0+sr[1])
            ab=a[slices(ub,sr)][lab[slices(ub,sr)]==u]
            if np.count_nonzero(ab>=cfg["strongAlpha"]) < max(3,area0*.50):
                continue
            if (not contains(reg,ub)) or intersect(expand(ink,cfg["minClearancePixels"],sr),ub):
                type0="seal" if cell.get("sealOverlap") else "damage"
                f(cell,type0,"Unanchored measured source component near candidate; detached real ink vs adjacent/texture unresolved. Never auto-add.",components=[u],area=area0,sourceBox=ub)
        eligible=(r["exact"] and not bad_global and cell.get("allowExpand") is True
                  and not cell.get("analysisOnly",False) and not cell.get("held",False))
        for cid0 in owncid:
            cid=int(cid0)
            if cid<=0:continue
            ar,l,t,R,B=cc[cid]
            cb=(l+sr[0],t+sr[1],R+sr[0],B+sr[1])
            oset=owned_components[cid]
            if len(oset)>1:
                if cid in strong_shared:
                    f(cell,"source-shared","Shared measured source component stays connected at strong-alpha threshold across candidate owners; human attribution required.",confidence="exact",components=[cid],area=ar,sourceBox=cb,extra={"ownerIDs":[records[i-1]["cell"]["id"] for i in sorted(oset)],"strongBridgeThreshold":cfg["sharedBridgeAlpha"],"autoBlocked":True})
                else:
                    f(cell,"source-shared","Positive 8-connected source graph spans multiple owners only via disconnected strong-alpha subgroups / weak ink paths. Low-priority protective evidence, NOT a clean or separable judgment; autonomous repair still blocked.",act="none",risk="low",confidence="source-connectivity-weak",components=[cid],area=ar,sourceBox=cb,extra={"ownerIDs":[records[i-1]["cell"]["id"] for i in sorted(oset)],"strongBridgeThreshold":cfg["sharedBridgeAlpha"],"autoBlocked":True,"protectionOnly":True})
                continue
            if contains(reg,cb):
                # A detached component lying closer to another grid cell may be misassigned.
                if ar<=max(24,r["positive"]*.25):
                    cp=center(cb); this=center(cell.get("sourceBox") or ink)
                    dist=math.dist(cp,this)
                    for other in records:
                        if other is r or not other["inkbox"]:continue
                        oc=other["cell"]
                        if not ((oc.get("column")==cell.get("column") and abs((oc.get("row") or 0)-(cell.get("row") or 0))==1)
                                or (oc.get("row")==cell.get("row") and abs((oc.get("column") or 0)-(cell.get("column") or 0))==1)):continue
                        ds=math.dist(cp,center(oc.get("sourceBox") or other["inkbox"]))
                        if ds<dist*.65:
                            typ="row" if oc.get("column")==cell.get("column") else "neighbor"
                            f(cell,typ,"Detached owned source component is much nearer another cell; never auto-transfer on geometry.",components=[cid],area=ar,sourceBox=cb,extra={"possibleRecipient":oc["id"]})
                            break
                continue
            why=[]; local_labels=lab[slices(cb,sr)]
            source_component=local_labels==cid
            anchor=int(np.count_nonzero((old>0)&(labs==cid)))
            ins=intersect(cb,reg)
            if not ins:continue
            shared_inside=source_component[slices(ins,cb)]
            missing_inside=int(np.count_nonzero(shared_inside&(old[slices(ins,reg)]==0)))
            outside_n=ar-anchor-missing_inside
            outside=source_component.copy();outside[slices(ins,cb)]=False
            outside_alpha=a[slices(cb,sr)][outside]
            if not outside_n:continue
            if not eligible:why.append("source/cell not eligible for autonomous repair")
            if not r["exact"]:why.append("existing mask not exact source subset")
            if missing_inside:why.append("internal omissions in component suggest prior deliberate selection or texture")
            if anchor<cfg["minAnchorPixels"] or anchor/ar<cfg["minAnchorFraction"]:why.append("weak anchoring")
            if outside_n<cfg["minAddedPixels"] or outside_n/ar>cfg["maxAddedFraction"]:why.append("extension size outside conservative envelope")
            if np.count_nonzero(outside_alpha>=cfg["strongAlpha"])<max(cfg["minStrongAddedPixels"],cfg["minStrongAddedFraction"]*outside_n):why.append("extension lacks stable strong source support")
            ext=max(reg[0]-cb[0],reg[1]-cb[1],cb[2]-reg[2],cb[3]-reg[3],0)
            iw,ih=ink[2]-ink[0],ink[3]-ink[1]
            if ext>min(cfg["maxExtensionPixels"],max(2,math.ceil(max(iw,ih)*cfg["maxExtensionFraction"]))):why.append("large extension")
            bw,bh=R-l,B-t
            if ar/(bw*bh)<cfg["minShapeDensity"] or max(bw,bh)/max(1,min(bw,bh))>cfg["maxAspectRatio"]:why.append("line-like or sparse texture component")
            if cb[0]==sr[0] or cb[1]==sr[1] or cb[2]==sr[2] or cb[3]==sr[3]:why.append("source alpha border truncates component")
            # Require one actual frame edge crossed; corner overlap is ambiguous.
            sides=[cb[0]<reg[0],cb[1]<reg[1],cb[2]>reg[2],cb[3]>reg[3]]
            if sum(sides)!=1:why.append("multi-edge/corner expansion")
            contact = direct_contact = contact_threshold = 0
            if sum(sides)==1:
                # Orient rows/cols across the actual crop seam. Both sides must
                # be from this same source component and have strong measured
                # alpha; a one-pixel hairline or diagonal weak fringe alone is
                # not an autonomous ownership proof. Keep it as review evidence.
                side0=sides.index(True);strong=source_component & (a[slices(cb,sr)] >= cfg["edgeContactAlpha"])
                if side0==0: line0,line1=strong[:,reg[0]-cb[0]-1],strong[:,reg[0]-cb[0]]
                elif side0==1: line0,line1=strong[reg[1]-cb[1]-1,:],strong[reg[1]-cb[1],:]
                elif side0==2: line0,line1=strong[:,reg[2]-cb[0]],strong[:,reg[2]-cb[0]-1]
                else: line0,line1=strong[reg[3]-cb[1],:],strong[reg[3]-cb[1]-1,:]
                neighbor=np.r_[False,line1[:-1]] | line1 | np.r_[line1[1:],False]
                contact=int(np.count_nonzero(line0 & neighbor));direct_contact=int(np.count_nonzero(line0 & line1))
                contact_threshold=cfg["minStrongEdgeContactPixels"]
                if contact<contact_threshold or direct_contact<cfg["minDirectStrongEdgeContactPixels"]:
                    why.append("thin or weak native cross-frame seam; actual fine stroke may exist, retain human review without automatic expansion")
            ob=posbox(outside,cb)
            gap=max(cfg["minClearancePixels"],math.ceil(min(iw,ih)*cfg["minClearanceFraction"]))
            guard_box=expand(ob,gap,sr)
            if not contains(sr,ob) or guard_box[0]==sr[0] or guard_box[1]==sr[1] or guard_box[2]==sr[2] or guard_box[3]==sr[3]:
                why.append("insufficient measured source margin")
            # Enforce actual positive exclusivity and near-neighbor source clearance.
            if np.any(owner[slices(cb,sr)][outside]>0):why.append("extension already has an owner")
            otherlabs=set(map(int,np.unique(lab[slices(guard_box,sr)])))-{0,cid}
            if any(owned_components.get(z,set())-{idx} for z in otherlabs):why.append("adjacent source ink belongs to another owner")
            if any(not owned_components.get(z) and cc[z][0]>=cfg["minAddedPixels"] for z in otherlabs):why.append("nearby unowned source ink could be neighboring stroke/texture")
            # Geometric review domain: user-provided sourceBox can assert a larger real source cell.
            explicit=cell.get("sourceBox")
            safe_domain=bool(explicit and contains(explicit,guard_box))
            side=sides.index(True) if sum(sides)==1 else -1
            for other in records:
                if other is r:continue
                oc=other["cell"];oreg=oc.get("sourceBox") or other["reg"]
                if (oc.get("kind")!="body" or oc.get("analysisOnly") or oc.get("held")) and intersect(guard_box,oreg):
                    why.append("extension reaches special/held/analysis-only cell region")
                if other["inkbox"] is None:continue
                ib=other["inkbox"];samecol=oc.get("column")==cell.get("column")
                samerow=oc.get("row")==cell.get("row")
                cx,cy=center(ink); nx,ny=center(ib)
                if intersect(guard_box,ib):why.append("extension reaches another candidate ink bounding box")
                separated=False; axis=None
                if side==0 and samerow and nx<cx:axis=0;separated=guard_box[0]>(cx+nx)/2
                if side==2 and samerow and nx>cx:axis=0;separated=guard_box[2]<(cx+nx)/2
                if side==1 and samecol and ny<cy:axis=1;separated=guard_box[1]>(cy+ny)/2
                if side==3 and samecol and ny>cy:axis=1;separated=guard_box[3]<(cy+ny)/2
                if axis is not None:
                    if separated:safe_domain=True
                    else:why.append("outside conservative midpoint between actual reading cells")
            if not safe_domain:why.append("no independent measured cell boundary on extending side")
            # Special source/color/reading flags can be carried by a case without truth labels.
            if (any(cell.get(k) for k in ("sharedInk","damage","sealOverlap","ambiguous","repeatMark","sourceUncertain"))
                or str(cell.get("sourceStatus","clear")).lower() in ("damage","partial","weak","unknown","unidentified","shared","repeat","seal","blank")):
                why.append("explicit source ambiguity or special-mark flag")
            evidence={"componentPixelCount":ar,"anchorPixels":anchor,"outsidePixels":outside_n,
                      "missingInsidePixels":missing_inside,"strongOutsidePixels":int(np.count_nonzero(outside_alpha>=cfg["strongAlpha"])),
                      "extensionPixels":ext,"clearancePixels":gap,"componentBox":list(cb),"outsideBox":list(ob),
                      "sourceAlphaSHA256":s["alphaSHA256"],"ownerId":cell["id"],
                      "edgeContactAlpha":cfg["edgeContactAlpha"],"strongEdgeContactPixels":contact,
                      "directStrongEdgeContactPixels":direct_contact,"minStrongEdgeContactPixels":contact_threshold,
                      "minDirectStrongEdgeContactPixels":cfg["minDirectStrongEdgeContactPixels"]}
            if why:
                f(cell,"clip","; ".join(dict.fromkeys(why)),components=[cid],area=outside_n,sourceBox=cb,extra=evidence)
            else:
                pending.append((r,cid,cb,evidence))
    # A source component whose disconnected positive extent is unanchored is never invented.
    # Group passing extensions per cell; ensure all eventual additions remain disjoint.
    by=defaultdict(list)
    for r,cid,cb,e in pending:by[r["idx"]].append((r,cid,cb,e))
    od.mkdir(parents=True,exist_ok=True)
    for idx,group in sorted(by.items()):
        r=group[0][0];cell=r["cell"];reg=r["reg"];old=r["old"];nr=reg
        for _,cid,cb,e in group:nr=join(nr,cb)
        # check aggregate growth, not just each stroke.
        if sum(g[3]["outsidePixels"] for g in group)>max(1,r["positive"]*cfg["maxAddedFraction"]/(1-cfg["maxAddedFraction"]+1e-9)):
            for _,cid,cb,e in group:f(cell,"clip","Aggregate expansion exceeds safe pixel budget.",components=[cid],area=e["outsidePixels"],sourceBox=cb,extra=e)
            continue
        new=np.zeros((nr[3]-nr[1],nr[2]-nr[0]),dtype=np.uint8);new[slices(reg,nr)]=old
        add=np.zeros_like(new,dtype=bool)
        for _,cid,cb,e in group:
            qq=lab[slices(cb,sr)]==cid;qq[slices(intersect(cb,reg),cb)]=False
            add[slices(cb,nr)] |= qq
        if np.any(owner[slices(nr,sr)][add]>0):
            for _,cid,cb,e in group:f(cell,"source-shared","Expansion collides with another candidate/patch at final page ownership check.",confidence="exact",components=[cid],area=e["outsidePixels"],sourceBox=cb,extra=e)
            continue
        new[add]=a[slices(nr,sr)][add]
        assert np.array_equal(new[slices(reg,nr)],old)
        assert np.all((new==0)|(new==a[slices(nr,sr)]))
        actual=int(add.sum())
        assert np.count_nonzero(new)-np.count_nonzero(old)==actual
        owner[slices(nr,sr)][add]=idx
        stem=f"{idx:05d}-{re.sub(r'[^A-Za-z0-9_.-]','_',cell['id'])[:70]}"
        unresolved=[{"type":q["type"],"reason":q["reason"],"sourceBox":q["sourceBox"],"area":q["pixelEvidence"].get("area",0)}
                    for q in found if q["id"]==cell["id"] and q["action"]=="review"]
        # An exact local extension cannot certify the whole glyph. Especially
        # when other clip/identity/neighbor findings remain, report partial.
        # All candidates require explicit review before use outside this tool.
        completion_status="partial-candidate-review-required" if unresolved else "candidate-only-whole-glyph-unverified"
        patch={"id":cell["id"],"oldRegion":list(reg),"newRegion":list(nr),"oldMaskSHA256":h(old),"newMaskSHA256":h(new),
               "originalMaskPath":str(r["path"]),"originalRegion":list(reg),"sourceAlphaSHA256":s["alphaSHA256"],
               "sourceImageSHA256":s["imageSHA256"],"addedPixels":actual,"removedPixels":0,
               "componentIds":[g[1] for g in group],"exactSourceSubset":True,"oldPositivePixelsPreserved":True,
               "oldPointwiseAlphaPreserved":True,"candidateOnly":True,"applied":bool(apply_auto),
               "wholeGlyphStatus":completion_status,"wholeGlyphAccepted":False,"humanApprovalRequired":True,
               "unresolvedSameGlyphFindings":unresolved}
        if apply_auto:
            oldpath=Path("backups")/(stem+".png");newpath=Path("candidates")/(stem+".png")
            for q in (oldpath,newpath):(od/q).parent.mkdir(exist_ok=True)
            png(od/oldpath,old);png(od/newpath,new)
            assert h(load_alpha(od/newpath,nr,h(new)))==h(new)
            patch.update(oldCopy=str(oldpath),candidatePath=str(newpath))
        patches.append(patch)
        for _,cid,cb,e in group:
            e={**e,"newMaskSHA256":h(new),"newRegion":list(nr),"oldPositivePixelsPreserved":True,"candidateWritten":bool(apply_auto),
               "wholeGlyphStatus":completion_status,"wholeGlyphAccepted":False,"humanApprovalRequired":True,
               "unresolvedSameGlyphFindingCount":len(unresolved)}
            f(cell,"clip","Single-edge measured connected ink extension, exact old alpha preserved, no adjacent ownership conflict.",
              act="auto-expand" if apply_auto else "review",risk="low",confidence="source-exact-conservative",components=[cid],area=e["outsidePixels"],sourceBox=cb,extra=e)
    found.sort(key=lambda q: ({"high":0,"medium":1,"low":2}.get(q["risk"],3),q["id"],q["type"],q["action"]))
    result={"schema":"jizi-frameqa-result-v1","algorithmVersion":VERSION,"caseId":c["caseId"],"workKey":c.get("workKey"),
            "workName":c.get("workName"),"source":{"imagePath":str(source_image),"imageSHA256":s["imageSHA256"],"alphaPath":str(source_alpha) if source_alpha is not None else None,
            "alphaSHA256":s.get("alphaSHA256"),"alphaRegion":list(sr),"imageSize":[W,H],"sourceExact":s.get("sourceExact")},
            "inputSHA256":file_hash(ip),"layout":c.get("layout",{}),"analysisMode":"source-exact" if s.get("sourceExact") is True and a is not None else ("diagnostic-alpha" if a is not None else "geometry-only"),"config":cfg,"findings":found,"patches":patches,
            "candidateOnly":True,"globalAutoBlocks":bad_global,
            "summary":{"cells":len(records),"components":len(cc),"findings":len(found),"reviewFindings":sum(f["action"]=="review" for f in found),"protectiveEvidenceFindings":sum(f["action"]=="none" for f in found),"requiredReviewCells":len({f["id"] for f in found if f["needsHuman"]}),
                       "autoExpandedCells":sum(p["applied"] for p in patches),"eligibleCandidateCells":len(patches),
                       "partialCandidateCells":sum(p["wholeGlyphStatus"]=="partial-candidate-review-required" for p in patches),
                       "wholeGlyphAcceptedCells":0,"candidateApprovalRequiredCells":len(patches),
                       "addedPixels":sum(p["addedPixels"] for p in patches if p["applied"]),"removedPixels":0}}
    atomic_json(od/"patch-manifest.json",{"schema":"jizi-frameqa-patches-v1","algorithmVersion":VERSION,"source":result["source"],
                 "inputSHA256":result["inputSHA256"],"patches":patches,"candidateOnly":True})
    atomic_json(od/"result.json",result)
    return result

def rollback(output_dir):
    """Verify exact old/current copies, restore old masks only into isolated rollback directory.
    Original inputs and production data are never touched. Existing candidate remains evidence.
    """
    od=candidate_path(output_dir);m=json.loads((od/"patch-manifest.json").read_text("utf8"))
    if m.get("schema")!="jizi-frameqa-patches-v1" or not m.get("candidateOnly"):raise ValueError("not a candidate manifest")
    rd=od/"rollback";restored=[]; verified=[]
    if rd.exists():raise FileExistsError("rollback evidence already exists")
    for p in m["patches"]:
        if not p.get("applied"):continue
        old=resolve(od,p["oldCopy"]);new=resolve(od,p["candidatePath"])
        if od not in old.parents or od not in new.parents:raise ValueError("manifest path escape")
        before=load_alpha(old,box(p["oldRegion"]),p["oldMaskSHA256"])
        load_alpha(new,box(p["newRegion"]),p["newMaskSHA256"])
        verified.append((p,old.name,before))
    rd.mkdir(exist_ok=False)
    for p,name,before in verified:
        dest=rd/name; png(dest,before)
        restored.append({"id":p["id"],"region":p["oldRegion"],"maskSHA256":h(before),"path":str(dest.relative_to(od))})
    atomic_json(rd/"rollback-receipt.json",{"schema":"jizi-frameqa-rollback-v1","restored":restored,"originalsChanged":False})
    return restored
