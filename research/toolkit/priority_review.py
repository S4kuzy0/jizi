"""Portable opt-in read-only priority queue for sealed proposal + diagnostic FrameQA + same-source review.
No new source cuts, no approvals, no formal corpus write or network calls.
"""
import argparse,json,re,sys
from pathlib import Path
from priority_rank import require,canonical,sha_bytes,digest,read,schedule,geometry
from research_paths import candidate_path
from verified_propose import run as recheck_proposal
from reference_queue import verify as recheck_reference
HERE=Path(__file__).resolve().parent
def linked(p):return p.is_symlink() or (hasattr(p,'is_junction') and p.is_junction())
def safe(path,root):
 p=path.resolve();require(p.is_relative_to(root.resolve()) and not linked(path),'unsafe evidence path');return p
def snap(path,exclude=None):
 require(path.is_dir() and not linked(path),'missing or linked evidence dir')
 out={}
 for p in path.rglob('*'):
  require(not linked(p),'linked evidence artifact')
  if p.is_file() and p!=exclude:out[p.relative_to(path).as_posix()]=digest(p)
 return out
def evidence(case,witness,ref,qa,verify_base):
 case=case.resolve();witness=witness.resolve();ref=ref.resolve();qa=qa.resolve()
 require(case.is_dir() and witness.is_file() and ref.is_dir() and qa.is_dir(),'sealed proposal/witness, reference and diagnostic report required')
 if verify_base:
  w=read(witness);sig=w['signature']
  require(w['casePath']==str(case),'witness belongs to another proposal')
  r=recheck_proposal(Path(sig['inputs']['config'][0]),case,witness,sig['engine'],sig['pngWorkers'])
  require(r['generated'] is False and r['admissions']==0,'existing sealed proposal required')
  r=recheck_reference(ref);require(r['admissions']==0,'reference not sealed')
  require(read(ref/'receipt.json')['binding']['case']==str(case),'reference belongs to another proposal')
 c=read(case/'input.json');frame=read(qa/'result.json');q=read(ref/'queue.json')
 b=read(qa/'cli-receipt.json');rev=read(qa/'review/review-receipt.json')
 sha_case=digest(case/'input.json');sha_frame=digest(qa/'result.json')
 require(b['schema']=='jizi-frameqa-cli-v1' and b['autoCandidateEnabled'] is False and b['candidateOnly'] is True and Path(b['inputPath']).resolve()==(case/'input.json').resolve() and b['inputSHA256']==sha_case and b['resultSHA256']==sha_frame,'FrameQA receipt stale or auto mode')
 require(rev['caseId']==frame['caseId'] and rev['inputSHA256']==sha_case==frame['inputSHA256'] and rev['resultSHA256']==sha_frame and rev['originalsChanged'] is False,'FrameQA review receipt stale')
 z={x['id']:x for x in rev['renderedCells']};phys={x['id'] for x in c['cells']}
 require(len(z)==len(rev['renderedCells']) and set(z)==phys,'FrameQA review missing physical positions')
 for id,x in z.items():
  require(x['actualCandidate'] is False and geometry(x['nativeROI'],c['source']['imageSize']),'unexpected patch/ROI')
  for k,f in x['assets'].items():
   require(safe(qa/'review/assets'/f,qa/'review/assets').is_file(),'missing FrameQA review asset')
 binding={'casePath':str(case),'witnessPath':str(witness),'referencePath':str(ref),'frameqaPath':str(qa),'witnessSHA':digest(witness),'sourceSHA':c['source']['imageSHA256'],'case':snap(case),'reference':snap(ref),'frameqa':snap(qa),'tool':{k:digest(HERE/k) for k in ('priority_rank.py','priority_review.py','priority-ui.html.in','research_paths.py')}}
 return binding,c,frame,q,z,case,ref,qa
def build(case,witness,ref,qa,out):
 out=candidate_path(out)
 require(not any(out.is_relative_to(p.resolve()) for p in (case,ref,qa)),'output must be separate from evidence directories')
 require(out!=witness.resolve() and not out.exists(),'new separate output directory required')
 before,c,frame,q,z,case,ref,qa=evidence(case,witness,ref,qa,True)
 spec=schedule(c,frame,q);source_refs={r['id']:r for r in q['cards']};propcells={r['id']:r for r in c['cells']}
 for card in spec['cards']:
  r=source_refs.get(card['referenceID'])
  if r:
   raw=safe(ref/r['raw'],ref);require(raw.is_file(),'missing source card')
   card['reference']={k:r[k] for k in ['kind','region','raw','oldBox','suggestedBox','recordedBox','groupBox','neighbors','splitBoxes','conflicts','lostBox','lostCoordinates','reason','missingPixels'] if k in r}
   card['reference']['raw']=raw.as_uri()
   if 'lost' in r:card['reference']['lost']=safe(ref/r['lost'],ref).as_uri()
  card['optical']=[]
  for id in card['members']:
   x=z[id];asset={k:safe(qa/'review/assets'/v,qa/'review/assets').as_uri() for k,v in x['assets'].items() if k in ('native','annotated','old','sourceAlpha')}
   card['optical'].append({'id':id,'reading':propcells[id]['reading'],'assets':asset,'nativeROI':x['nativeROI']})
 spec['evidenceLinks']={'referencePage':(ref/'index.html').as_uri(),'frameqaPage':(qa/'review/index.html').as_uri()}
 spec['bindingSHA']=sha_bytes(canonical(before));spec['queueSHA']=sha_bytes(canonical(spec))
 require(evidence(case,witness,ref,qa,False)[0]==before,'inputs changed during display generation')
 out.mkdir(parents=True,exist_ok=False)
 with (out/'priority-queue.json').open('x',encoding='utf8') as f:json.dump(spec,f,ensure_ascii=False,indent=1)
 h=(HERE/'priority-ui.html.in').read_text('utf8')
 with (out/'index.html').open('x',encoding='utf8') as f:f.write(h.replace('__QUEUE_DATA__',json.dumps(spec,ensure_ascii=False).replace('<',chr(92)+'u003c').replace('&',chr(92)+'u0026')))
 receipt={'schema':'jizi.priority-review-receipt.v1','binding':before,'queueSHA':spec['queueSHA'],'outputs':snap(out),'productionWrites':0,'admissions':0}
 with (out/'receipt.json').open('x',encoding='utf8') as f:json.dump(receipt,f,ensure_ascii=False,indent=1)
 return {'status':'ISOLATED_PRIORITY_QUEUE','HTML':str(out/'index.html'),**spec['counts']}
def verify(out):
 out=candidate_path(out)
 r=read(out/'receipt.json');require(r['schema']=='jizi.priority-review-receipt.v1' and r['admissions']==0 and r['productionWrites']==0,'wrong receipt')
 b=r['binding'];cur=evidence(Path(b['casePath']),Path(b['witnessPath']),Path(b['referencePath']),Path(b['frameqaPath']),True)[0]
 require(cur==b,'stale input or existing evidence changed')
 require(snap(out,exclude=out/'receipt.json')==r['outputs'],'stale priority output')
 q=read(out/'priority-queue.json');h=q.pop('queueSHA');require(h==r['queueSHA']==sha_bytes(canonical(q)) and q['bindingSHA']==sha_bytes(canonical(cur)),'wrong queue generation')
 return {'status':'UNCHANGED_PRIORITY_EVIDENCE',**q['counts'],'HTML':str(out/'index.html')}
def main():
 ap=argparse.ArgumentParser(description=__doc__);s=ap.add_subparsers(dest='command',required=True)
 p=s.add_parser('build');p.add_argument('case',type=Path);p.add_argument('witness',type=Path);p.add_argument('reference',type=Path);p.add_argument('frameqa',type=Path);p.add_argument('output',type=Path)
 p=s.add_parser('verify');p.add_argument('output',type=Path);a=ap.parse_args()
 try:
  v=build(a.case,a.witness,a.reference,a.frameqa,a.output) if a.command=='build' else verify(a.output)
  print(json.dumps(v,ensure_ascii=False))
 except (ValueError,KeyError,OSError,TypeError,RuntimeError) as e:print('RECHECK_REQUIRED:',e,file=sys.stderr);sys.exit(2)
if __name__=='__main__':main()
