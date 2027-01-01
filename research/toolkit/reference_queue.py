"""Read-only, same-source bridge between archived reviewed ink and a fresh AutoCut generation.
Output is restricted to a new child of an explicit isolated workspace. No stage or library-write command.
"""
import argparse,hashlib,html,json,re,sys,time,os
from pathlib import Path
import numpy as np
from PIL import Image
from artifact_gate import digest,native_gate,read,require,sha_bytes
from protected_review import audit
from research_paths import candidate_path
ROOT=Path(__file__).resolve().parent
def workspace():
    # A named workspace is mandatory: the helper may not write inside a production repo.
    require(os.environ.get('JIZI_REFERENCE_REVIEW_WORKSPACE'),'set JIZI_REFERENCE_REVIEW_WORKSPACE outside a production checkout')
    return candidate_path(os.environ['JIZI_REFERENCE_REVIEW_WORKSPACE'])
SCHEMA='jizi.reference-review-queue.v1'
NOTES='jizi.reference-review-notes.v1'
def canonical(v):return json.dumps(v,ensure_ascii=False,sort_keys=True,separators=(',',':')).encode()
def write(p,v):
 with p.open('x',encoding='utf-8') as f:json.dump(v,f,ensure_ascii=False,indent=1)
def resolve_file(gold,path):
 p=Path(path);return p.resolve() if p.is_absolute() else (gold.parent/p).resolve()
def check_path(p):
 require(p.is_file() and not p.is_symlink(),'not a regular evidence file: '+str(p));return p
def input_binding(case,gold):
 o=read(case/'input.json');g=read(gold)
 files={p.relative_to(case).as_posix():p for p in case.rglob('*') if p.is_file()}
 f={'candidateFiles':{k:digest(check_path(p)) for k,p in sorted(files.items())},'source':[str(Path(o['source']['imagePath']).resolve()),digest(check_path(Path(o['source']['imagePath'])))],'gold':[str(gold.resolve()),digest(gold)],'reviewedFiles':{}}
 for node in g['cells']+g['heldGroups']:
  for k in ('rawSourceCropPath','maskPath'):
   if k not in node:continue
   p=resolve_file(gold,node[k]);f['reviewedFiles'][str(p)]=digest(check_path(p))
 f['toolFiles']={name:digest(ROOT/name) for name in ('reference_queue.py','artifact_gate.py','protected_review.py','queue-template.html.in','research_paths.py')}
 f['case']=str(case.resolve())
 return f
def inside(a,b):return b[0]<=a[0]<a[2]<=b[2] and b[1]<=a[1]<a[3]<=b[3]
def intersection(a,b):
 i=[max(a[0],b[0]),max(a[1],b[1]),min(a[2],b[2]),min(a[3],b[3])]
 return i if i[0]<i[2] and i[1]<i[3] else None
def union(boxes):return [min(b[0] for b in boxes),min(b[1] for b in boxes),max(b[2] for b in boxes),max(b[3] for b in boxes)]
def expand(b,n,W,H):return [max(0,b[0]-n),max(0,b[1]-n),min(W,b[2]+n),min(H,b[3]+n)]
def mask(node,gold):
 with Image.open(resolve_file(gold,node['maskPath'])) as img:return np.asarray(img).copy()
def output_snapshot(run):
 d={}
 for p in run.rglob('*'):
  require(not p.is_symlink() and not(p.is_junction() if hasattr(p,'is_junction') else False),'linked result not supported')
  if p.is_file() and p!=run/'receipt.json':d[p.relative_to(run).as_posix()]=digest(p)
 return d
def run_path(name,new):
 require(re.fullmatch('[a-zA-Z0-9][a-zA-Z0-9_-]{0,70}',name) is not None,'use a fresh simple run name (not a path)')
 root=workspace()
 dst=candidate_path(root/name)
 require(dst.parent==root,'outside isolated workspace')
 if new:
  root.mkdir(parents=True,exist_ok=True)
  dst.mkdir(exist_ok=False)
 return dst
def build(case,gold,run):
 before=input_binding(case,gold);a=native_gate(case);refs=audit(case,gold)
 p=read(case/'input.json');g=read(gold);W,H=p['source']['imageSize'];R=[0,0,W,H];props={ (c['column'],c['row']):c for c in p['cells']}
 require(len(props)==refs['positions'],'proposal coverage changed')
 refcells={c['id']:c for c in g['cells']}
 independent={c['id']:(c,mask(c,gold)) for c in g['cells'] if c['status']=='accepted'}
 groups={r['id']:r for r in g['heldGroups']}
 byref={r['id']:r for r in refs['accepted_mask_comparisons']}
 bygroup={r['id']:r for r in refs['group_holds']}
 osrc=Path(p['source']['imagePath']); cards=[];assets=run/'assets';assets.mkdir()
 with Image.open(osrc) as im:rgb=im.convert('RGB')
 def neighbors(b,members):
  near=expand(b,max(28,round(min(b[2]-b[0],b[3]-b[1])*.30)),W,H)
  rows=[]
  for key,o in props.items():
   if key not in members and intersection(near,o['sourceBox']):
    rows.append({'id':o['id'],'reading':o['reading'],'box':o['sourceBox'],'kind':'neighbor'})
  return rows
 def missing(owner,box):
  c,m=independent[owner];a,b,_,_=c['maskRegion'];ys,xs=np.nonzero(m>0);xx=xs+a;yy=ys+b
  outside=(xx<box[0])|(yy<box[1])|(xx>=box[2])|(yy>=box[3])
  return xx[outside],yy[outside]
 def conflict(old,new,owner):
  flags=[]
  # Area ONLY newly added by expansion. Existing overlaps also remain visible in neighbor boxes.
  for key,(c,m) in independent.items():
   if key==owner:continue
   a,b,_,_=c['maskRegion'];ys,xs=np.nonzero(m>0);xx=xs+a;yy=ys+b
   more=(xx>=new[0])&(xx<new[2])&(yy>=new[1])&(yy<new[3])&((xx<old[0])|(xx>=old[2])|(yy<old[1])|(yy>=old[3]))
   n=int(more.sum())
   if n:flags.append({'kind':'verified_neighbor_ink','id':key,'detail':f'{n} px','box':c['sourceBox']})
  for key,c in groups.items():
   i=intersection(new,c['sourceBox'])
   if i and not inside(i,old):flags.append({'kind':'unresolved_group_range','id':key,'detail':'expanded area enters preserved group range','box':c['sourceBox']})
  return flags
 def save_card(card,box,focus,lost=None):
  require(inside(box,R),'context outside native source');slug=card['id'];require(re.fullmatch('[A-Za-z0-9_-]+',slug) is not None,'unsafe id');q=assets/(slug+'.png');crop=rgb.crop(box);crop.save(q,compress_level=2)
  # A hash of original decoded RGB verifies the saved crop exactly.
  with Image.open(q) as z:require(z.mode=='RGB' and z.tobytes()==crop.tobytes(),'non-native preview pixels')
  card['region']=box;card['raw']='assets/'+q.name;card['raw_rgb_sha']=sha_bytes(crop.tobytes());card['focus']=focus
  if lost is not None:
   xx,yy=lost;n=len(xx);require(n==card['missingPixels'],'incorrect lost pixel count')
   ov=np.zeros((crop.height,crop.width,4),np.uint8);ov[yy-box[1],xx-box[0]]=[255,15,59,255]
   q=assets/(slug+'-lost.png');Image.fromarray(ov).save(q,compress_level=2);card['lost']='assets/'+q.name
   b=[int(xx.min()),int(yy.min()),int(xx.max())+1,int(yy.max())+1]
   card['lostBox']=b;card['lostCoordinates']=[[int(x),int(y)] for x,y in zip(xx,yy)] if n<=12 else None
   # A small independent native inset for thin edge losses; no artificial sharpening/interpolation.
   if b[2]-b[0]<=160 and b[3]-b[1]<=160:
    small=expand(b,12,W,H);detail=rgb.crop(small);q=assets/(slug+'-inset.png');detail.save(q,compress_level=2)
    overlay=np.zeros((detail.height,detail.width,4),np.uint8);overlay[yy-small[1],xx-small[0]]=[255,15,59,255];oq=assets/(slug+'-inset-lost.png');Image.fromarray(overlay).save(oq,compress_level=2)
    card['inset']={'region':small,'raw':'assets/'+q.name,'lost':'assets/'+oq.name}
  cards.append(card)
 for ref in refs['accepted_mask_comparisons']:
  if not ref['outside_new_box']:continue
  node=refcells[ref['id']];key=(node['column'],node['row']);prop=props[key];old=ref['candidate_box'];new=ref['review_only_union_box']
  require(inside(old,R) and inside(new,R) and inside(old,new),'invalid expansion')
  flags=conflict(old,new,node['id']);neigh=neighbors(union([new,node['sourceBox']]),{key})
  # Show every conflict even if a neighboring candidate was not near the current crop.
  for f in flags:neigh.append({'id':f['id'],'reading':'','box':f['box'],'kind':'conflict'})
  focus=union([new,node['sourceBox']]);b=expand(focus,max(26,round(min(focus[2]-focus[0],focus[3]-focus[1])*.32)),W,H)
  card={'id':node['id'],'kind':'clipped','reading':node['reading'],'oldFlagged':prop['held'],'missingPixels':ref['outside_new_box'],'verifiedPixels':ref['old_verified_ink_pixels'],'position':list(key),'proposalID':prop['id'],'oldBox':old,'recordedBox':node['sourceBox'],'suggestedBox':new,'archiveInkSHA':node['maskSHA256'],'neighbors':neigh,'conflicts':flags,'allowed':['followup'] if flags else ['coverage_observed','followup'],'navRank':[0 if not prop['held'] else 2,-ref['outside_new_box']]}
  save_card(card,b,focus,missing(node['id'],old))
 for node in g['heldGroups']:
  r=bygroup[node['id']];keys={(node['column'],i) for i in node['rows']};members=[props[k] for k in sorted(keys)];beforeBoxes=[{'id':c['id'],'reading':c['reading'],'box':c['sourceBox'],'kind':'split'} for c in members]
  focus=union([node['sourceBox']]+[c['sourceBox'] for c in members]);b=expand(focus,max(24,round(min(focus[2]-focus[0],focus[3]-focus[1])*.18)),W,H)
  card={'id':node['id'],'kind':'group','groupState':node['state'],'reading':node['reading'],'oldFlagged':not bool(r['unflagged_proposals']),'unflaggedMembers':r['unflagged_proposals'],'groupBox':node['sourceBox'],'position':[node['column'],node['rows'][0]],'rows':node['rows'],'archiveRGBSHA':node['originalRGBRawSHA256'],'reason':node['reason'],'splitBoxes':beforeBoxes,'neighbors':neighbors(focus,keys),'conflicts':[],'allowed':['preserve_group','followup'],'navRank':[1 if r['unflagged_proposals'] else 3,-len(keys)]}
  save_card(card,b,focus)
 cards.sort(key=lambda r:(*r['navRank'],*r['position'],r['id']))
 require(len(cards)==refs['accepted_masks_clipped']+refs['shared_groups']+refs['uncertain_groups'],'missing review tasks')
 require(before==input_binding(case,gold),'source changed while preparing review')
 spec={'schema':SCHEMA,'work':g['work'],'source_sha':a['source_sha'],'evidenceBindingSHA':sha_bytes(canonical(before)),'case_sha':before['candidateFiles']['input.json'],'archive_sha':before['gold'][1],'positions':len(props),'clipped':refs['accepted_masks_clipped'],'missingPixels':refs['missing_verified_mask_pixels'],'sharedGroups':refs['shared_groups'],'uncertainGroups':refs['uncertain_groups'],'heldPositions':refs['held_positions'],'coveredButNotReviewed':len(independent)-refs['accepted_masks_clipped'],'admissions':0,'cards':cards}
 queue_sha=sha_bytes(canonical(spec));spec['queueSHA']=queue_sha
 write(run/'queue.json',spec);html_template=(ROOT/'queue-template.html.in').read_text('utf8')
 html_model=json.dumps(spec,ensure_ascii=False).replace('<','\\u003c').replace('&','\\u0026')
 with (run/'index.html').open('x',encoding='utf-8') as f:f.write(html_template.replace('__QUEUE_MODEL__',html_model))
 receipt={'schema':SCHEMA,'queueSHA':queue_sha,'binding':before,'assets':output_snapshot(run),'counts':{'cards':len(cards),'conflict_cards':sum(bool(c['conflicts']) for c in cards)},'production_writes':0,'admissions':0}
 write(run/'receipt.json',receipt);return {'queueSHA':queue_sha,**receipt['counts'],'admissions':0}
def verify(run,notes=None):
 seal=read(run/'receipt.json');g=Path(seal['binding']['gold'][0]);case=Path(seal['binding']['case'])
 require(seal['schema']==SCHEMA and seal['production_writes']==0 and seal['admissions']==0,'not an isolated receipt')
 require(input_binding(case,g)==seal['binding'],'STALE INPUT, candidate/archive/source/tool changed; create a new queue')
 require(output_snapshot(run)==seal['assets'],'STALE OUTPUT, page or asset changed/added/removed')
 spec=read(run/'queue.json');qsha=spec.pop('queueSHA');require(qsha==seal['queueSHA']==sha_bytes(canonical(spec)) and spec['evidenceBindingSHA']==sha_bytes(canonical(seal['binding'])),'queue identity mismatch')
 result={'status':'UNCHANGED_EVIDENCE','items':len(spec['cards']),'admissions':0,'review_notes':0}
 if notes:
  n=read(notes);require(set(n)=={'schema','queueSHA','decisions'} and n['schema']==NOTES and n['queueSHA']==qsha,'stale notes or incompatible schema')
  cards={k['id']:k for k in spec['cards']};require(isinstance(n['decisions'],dict),'decisions object expected')
  for k,v in n['decisions'].items():
   require(k in cards and isinstance(v,dict) and set(v)=={'state','note'} and v['state'] in cards[k]['allowed'] and type(v['note']) is str and len(v['note'])<=1000,'unsafe review state or unknown id')
  result['review_notes']=len(n['decisions'])
 return result
def main():
 ap=argparse.ArgumentParser(description=__doc__);s=ap.add_subparsers(dest='action',required=True);n=s.add_parser('build');n.add_argument('case',type=Path);n.add_argument('gold',type=Path);n.add_argument('name');n=s.add_parser('verify');n.add_argument('name');n.add_argument('--notes',type=Path);a=ap.parse_args()
 try:
  if a.action=='build':v=build(a.case.resolve(),a.gold.resolve(),run_path(a.name,True))
  else:v=verify(run_path(a.name,False),a.notes)
  print(json.dumps(v,ensure_ascii=False))
 except (OSError,ValueError,KeyError,TypeError) as ex:
  print('RECHECK_REQUIRED:',ex,file=sys.stderr);sys.exit(2)
if __name__=='__main__':main()
