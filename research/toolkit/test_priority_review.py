"""Priority queue synthetic proof. Rectangles/fictional labels only; actual public CLIs."""
from pathlib import Path
import collections,copy,json,os,subprocess,sys,tempfile,unittest
from night_synthetic_fixture import fixture
from priority_rank import schedule,read
T=Path(__file__).resolve().parent
class PriorityTests(unittest.TestCase):
 def call(self,script,*args,env=None,ok=True):
  p=subprocess.run([sys.executable,'-X','utf8',str(T/script),*map(str,args)],env=dict(os.environ,PYTHONDONTWRITEBYTECODE='1',OPENBLAS_NUM_THREADS='1',OMP_NUM_THREADS='1',**(env or {})),capture_output=True,timeout=60)
  self.assertEqual(p.returncode==0,ok,p.stderr.decode('utf8',errors='replace'));return p
 def pipeline(self,root):
  unused,gold=fixture(root)
  cfg=root/'page.json';cfg.write_text(json.dumps(dict(name='synthetic only',workKey='synthetic',image='native.png',body=[0,0,120,220],polarity='dark',inkFloor=160,columnsRTL=['甲乙丙丁']),ensure_ascii=False),'utf8')
  case=root/'proposal';witness=root/'witness.json'
  self.call('verified_propose.py',cfg,case,witness,'--partition-engine','vectorized','--png-workers','2')
  qa_root=root/'qa';qa_root.mkdir();qa=qa_root/'diagnostic';env={'JIZI_FRAMEQA_WORKSPACE':str(qa_root)}
  self.call('frameqa_cli.py','scan',case/'input.json','--out',qa,env=env);self.call('frameqa_cli.py','report',qa,env=env)
  ref_root=root/'ref';ref=ref_root/'prior';env={'JIZI_REFERENCE_REVIEW_WORKSPACE':str(ref_root)}
  self.call('reference_queue.py','build',case,gold,'prior',env=env)
  return cfg,case,witness,qa,ref
 def read_fixture(self,case,qa,ref):return read(case/'input.json'),read(qa/'result.json'),read(ref/'queue.json')
 def test_cli_generation_protection_and_no_overwrite(self):
  with tempfile.TemporaryDirectory() as d:
   p=Path(d);cfg,case,w,qa,ref=self.pipeline(p);out=p/'merged';cmd=('priority_review.py','build',case,w,ref,qa)
   v=json.loads(self.call(*cmd,out).stdout)
   self.assertEqual(v['physicalPositions'],4);self.assertEqual(v['priorityCounts'],{'P0':2,'P1':1});self.assertEqual(v['mergedAllCards'],3);self.assertEqual(v['clippedLockedConflicts'],1);self.assertEqual(v['admissions'],0)
   q=read(out/'priority-queue.json');self.assertEqual(sorted(i for c in q['cards'] for i in c['rawIndexes']),list(range(len(q['findings']))))
   self.assertEqual(q['counts']['frameqaRawFindings'],len(q['findings']));self.assertTrue((out/'index.html').is_file())
   self.assertEqual(json.loads(self.call('priority_review.py','verify',out).stdout)['status'],'UNCHANGED_PRIORITY_EVIDENCE')
   for f in (cfg,case/'receipt.json',qa/'result.json',ref/'queue.json',out/'index.html'):
    b=f.read_bytes();f.write_bytes(b+b' ');self.call('priority_review.py','verify',out,ok=False);f.write_bytes(b);self.call('priority_review.py','verify',out)
   self.call(*cmd,out,ok=False)
   self.call('priority_review.py','build',case,p/'absent-witness.json',ref,qa,p/'no-witness',ok=False);self.assertFalse((p/'no-witness').exists())
   self.call(*cmd,case/'inside-case',ok=False);self.assertFalse((case/'inside-case').exists())
   for i,rel in enumerate(('page.html.in','src/page.html.in')):
    formal=p/f'formal-{i}';(formal/'tools').mkdir(parents=True);(formal/'src').mkdir()
    for f in ('tools/works.json','build.cjs',rel):(formal/f).write_text('synthetic')
    self.call(*cmd,formal/'no',ok=False);self.assertFalse((formal/'no').exists())
 def test_priority_dedup_adversarial(self):
  with tempfile.TemporaryDirectory() as d:
   p=Path(d);_,case,w,qa,ref=self.pipeline(p);c,f,q=self.read_fixture(case,qa,ref);v=schedule(c,f,q)
   self.assertEqual(v['counts']['sourceSharedRaw'],2);self.assertEqual(v['counts']['sourceSharedEvents'],1)
   self.assertEqual(sorted(i for e in v['events'] for i in e['rawIndexes']),list(range(len(f['findings']))))
   shared=next(x for x in f['findings'] if x['type']=='source-shared')
   def recount(frame):
    r=frame['findings'];frame['summary']['findings']=len(r);frame['summary']['reviewFindings']=sum(x['needsHuman'] for x in r);frame['summary']['requiredReviewCells']=len({x['id'] for x in r if x['needsHuman']})
   def append(fn,delta):
    a=copy.deepcopy(f);x=copy.deepcopy(shared);fn(x);a['findings'].append(x);recount(a);n=schedule(c,a,q)
    self.assertEqual(n['counts']['globalUniqueEvents'],v['counts']['globalUniqueEvents']+delta)
    self.assertEqual(sum(len(e['rawIndexes']) for e in n['events']),len(a['findings']))
   append(lambda x:None,0);append(lambda x:x.update(componentIds=[999999]),1)
   append(lambda x:x['pixelEvidence'].update(strongBridgeThreshold=177),1)
   append(lambda x:x.update(needsHuman=True,action='review',risk='high'),1)
   # Same position/box but a different physical owner set is not the same event.
   append(lambda x:x['pixelEvidence'].update(ownerIDs=[x['id']]),1)
   def reject(fn):
    a,b,e=copy.deepcopy(c),copy.deepcopy(f),copy.deepcopy(q);fn(a,b,e)
    with self.assertRaises(ValueError):schedule(a,b,e)
   reject(lambda a,b,e:b['source'].update(alphaSHA256='wrong'))
   reject(lambda a,b,e:b['findings'][0]['pixelEvidence'].update(oldMaskSHA256='wrong'))
   reject(lambda a,b,e:e['cards'].append(copy.deepcopy(e['cards'][0])))
   def wrong_owner(a,b,e):next(v for v in b['findings'] if v['type']=='source-shared')['pixelEvidence'].update(ownerIDs=['invented'])
   reject(wrong_owner)
   # Remove one synthetic reference fact from a pure scheduling control: residual with only optical protective evidence is P3.
   e=copy.deepcopy(q);removed=next(x for x in e['cards'] if x['kind']=='clipped');e['cards'].remove(removed);e['clipped']-=1;e['missingPixels']-=removed['missingPixels']
   slot=removed['proposalID'];n=schedule(c,f,e);self.assertEqual(next(x for x in n['cards'] if x['members']==[slot])['priority'],'P3')
   a=copy.deepcopy(f);cell=next(x for x in c['cells'] if x['id']==slot);x=copy.deepcopy(shared)
   x.update(id=slot,type='synthetic-review-control',needsHuman=True,action='review',risk='high',sourceBox=cell['sourceBox'],componentIds=[])
   x['pixelEvidence']['oldMaskSHA256']=cell['maskSHA256'];a['findings'].append(x);recount(a)
   n=schedule(c,a,e);self.assertEqual(next(x for x in n['cards'] if x['members']==[slot])['priority'],'P2')
   # No optical findings whatsoever must not demote either archived clipped ink or preserve-group facts.
   a=copy.deepcopy(f);a['findings']=[];recount(a);n=schedule(c,a,q);self.assertEqual(n['counts']['priorityCounts'],{'P0':2,'P1':1})
   self.assertTrue(next(k for k in n['cards'] if k['kind']=='group')['locked'])
if __name__=='__main__':unittest.main()
