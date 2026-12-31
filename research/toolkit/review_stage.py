"""Apply locally signed-off *geometry* to a new evidence folder. Restoring originals is unnecessary; originals and production are never modified."""
from pathlib import Path
import json,argparse,hashlib,os,re,unicodedata
from PIL import Image
from review_identity import possha
from research_paths import candidate_path
def sha256_bytes(q):return hashlib.sha256(q).hexdigest()
def stage(case,decision_path,dest):
    def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
    case=case.resolve();dest=candidate_path(dest)
    if (dest.exists() and any(dest.iterdir())) or dest==case.parent:raise ValueError("new output directory required")
    cfg=json.loads(case.read_text('utf8'));s=cfg['source'];src=Path(s['imagePath']);src=src if src.is_absolute() else case.parent/src
    d=json.loads(decision_path.read_text('utf8'));keys={c['id']:c for c in cfg['cells']}
    if d.get('schema') not in ('jizi.autocut.review.v1','jizi.autocut.review.v2') or d.get('sourceSHA')!=s['imageSHA256'] or digest(src)!=s['imageSHA256'] or digest(case)!=d.get('caseSHA'):raise ValueError("source/receipt hash mismatch")
    W,H=s['imageSize'];rows=[]
    for k,v in d['decisions'].items():
        if k not in keys or not isinstance(v,dict) or not re.fullmatch(r'[A-Za-z0-9_-]{1,100}',k):raise ValueError('unknown/unsafe candidate id')
        state=v.get('state');b=v.get('box');token=v.get('reading','')
        if not isinstance(token,str) or len(token)>20 or (state=='accepted' and not token.strip()) or state not in ('accepted','held','group'):raise ValueError('invalid state/reading')
        if state=="accepted":
            # One verified search glyph, optionally carrying a variation selector; shared ink or unparsed marks stay groups.
            bases=[ch for ch in token.strip() if not (0xfe00<=ord(ch)<=0xfe0f or 0xe0100<=ord(ch)<=0xe01ef)]
            if len(bases)!=1 or unicodedata.category(bases[0])!='Lo' or bases[0] in '々〃':raise ValueError("accepted slot needs one identified text glyph; use group/held otherwise")
        if not isinstance(b,list) or len(b)!=4 or any(type(p) is not int for p in b) or not (0<=b[0]<b[2]<=W and 0<=b[1]<b[3]<=H):raise ValueError('invalid native box')
        c=keys[k]
        if d['schema']=='jizi.autocut.review.v2':
            if v.get('positionSHA')!=possha(cfg,c):raise ValueError('source coordinate/mask/physical identity mismatch')
            mp=(case.parent/c['maskPath']).resolve()
            if not mp.is_relative_to(case.parent.resolve()):raise ValueError('raw mask path outside case folder')
            with Image.open(mp) as zz:
                if sha256_bytes(zz.convert('L').tobytes())!=c['maskSHA256']:raise ValueError('changed native mask pixels')
        else:state='held' # legacy annotations may be displayed, not promoted without explicit per-position review
        rows.append({'id':k,'state':state,'reading':token,'oldBox':keys[k]['sourceBox'],'reviewedBox':b})
    dest.mkdir(exist_ok=True,parents=True);(dest/'native-reviewed').mkdir()
    with Image.open(src) as im:
        if im.size!=(W,H):raise ValueError('source dimensions mismatch')
        for r in rows:
            if r['state']=='held':continue
            relative='native-reviewed/'+r['id']+'.png';im.crop(tuple(r['reviewedBox'])).save(dest/relative,compress_level=2)
            r['nativeRGBPath']=relative;r['fileSHA256']=digest(dest/relative)
    out={'schema':'jizi.autocut.reviewed-native-v1','source':str(src),'sha256':s['imageSHA256'],'caseSHA':d['caseSHA'],'reviewFileSHA':digest(decision_path),'reviewedSlots':rows,'unchangedUnreviewed':len(keys)-len(rows),'productionWrites':0,'vectorCreated':0}
    (dest/'receipt.json').write_text(json.dumps(out,ensure_ascii=False,indent=1),'utf8');return out
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('case',type=Path);p.add_argument('decisions',type=Path);p.add_argument('out',type=Path);a=p.parse_args();o=stage(a.case,a.decisions,a.out);print('Validated signed-off geometry; raw exports:',sum('nativeRGBPath' in r for r in o['reviewedSlots']),'production writes: 0')
