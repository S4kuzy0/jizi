"""Public research regression: only synthetic tiny images; no source packs and no network."""
from pathlib import Path
import os,json,sys,tempfile,subprocess,unittest
from PIL import Image,ImageDraw
from artifact_gate import hashed_files,same,native_gate,digest,sha_bytes
from night_synthetic_fixture import fixture
T=Path(__file__).resolve().parent
class NightTools(unittest.TestCase):
 def call(self,script,*args,env=None,ok=True):
  r=subprocess.run([sys.executable,'-X','utf8',str(T/script),*map(str,args)],env=dict(os.environ,PYTHONDONTWRITEBYTECODE='1',OPENBLAS_NUM_THREADS='1',OMP_NUM_THREADS='1',**(env or {})),capture_output=True,timeout=40)
  self.assertEqual(r.returncode==0,ok,r.stderr.decode('utf8',errors='replace'))
  return r
 def page(self,p):
  im=Image.new('RGB',(520,450),'white');dr=ImageDraw.Draw(im)
  for x in (55,210,365):
   for y in (40,160,280):dr.rectangle((x,y,x+56,y+60),fill='#222222')
  src=p/'n.png';im.save(src)
  cfg=p/'config.json';cfg.write_text(json.dumps({'workKey':'synthetic','name':'synthetic','image':'n.png','body':[24,13,475,392],'polarity':'dark','inkFloor':140,'columnsRTL':['甲乙丙','丁戊己','庚辛壬']},ensure_ascii=False),'utf8')
  return cfg,src
 def test_actual_cli_equal(self):
  with tempfile.TemporaryDirectory() as d:
   p=Path(d);cfg,src=self.page(p);h=digest(src)
   args=('autocut.py',cfg)
   self.call(*args,p/'old')
   self.call(*args,p/'new','--partition-engine','vectorized','--png-workers','2')
   self.assertEqual(native_gate(p/'old'),native_gate(p/'new'));same(hashed_files(p/'old'),hashed_files(p/'new'))
   self.assertEqual(h,digest(src))
 def test_verified_first_and_repeat_invalidation(self):
  with tempfile.TemporaryDirectory() as d:
   p=Path(d);cfg,src=self.page(p);out=p/'case';seal=p/'witness.json'
   # Exercise binding of external native diagnostic bytes, not merely config/source.
   alpha_path=p/'external-alpha.png'
   with Image.open(src) as im:alpha=im.convert('L').point(lambda n:255-n)
   alpha.save(alpha_path);diagnostic=p/'diagnostic.json';diagnostic.write_text(json.dumps({'sourceSHA256':digest(src),'nativeRegion':[0,0,*alpha.size],'perPixelAlphaPath':alpha_path.name,'rawLSHA256':sha_bytes(alpha.tobytes())}))
   v=json.loads(cfg.read_text('utf8'));v['nativeDiagnosticEvidence']=diagnostic.name;cfg.write_text(json.dumps(v,ensure_ascii=False),'utf8')
   args=('verified_propose.py',cfg,out,seal,'--partition-engine','vectorized','--png-workers','2')
   self.assertTrue(json.loads(self.call(*args).stdout)['generated'])
   self.assertFalse(json.loads(self.call(*args).stdout)['generated'])
   for q in (cfg,src,diagnostic,alpha_path,out/'review.html',out/'receipt.json',next((out/'raw').glob('*.png')),next((out/'masks').glob('*.png'))):
    old=q.read_bytes();q.write_bytes(old+b' ')
    self.call(*args,ok=False);q.write_bytes(old);self.assertFalse(json.loads(self.call(*args).stdout)['generated'])
   extra=out/'extra.json';extra.write_text('{}');self.call(*args,ok=False);extra.unlink()
   q=next((out/'masks').glob('*.png'));old=q.read_bytes();q.unlink()
   self.call(*args,ok=False);q.write_bytes(old)
   self.call('verified_propose.py',cfg,out,seal,ok=False)
   self.call('verified_propose.py',cfg,out,seal,'--partition-engine','vectorized','--png-workers','1',ok=False)
 def test_reference_queue_and_guard(self):
  with tempfile.TemporaryDirectory() as d:
   p=Path(d);case,gold=fixture(p);work=p/'isolated-queue';e={'JIZI_REFERENCE_REVIEW_WORKSPACE':str(work)}
   self.call('reference_queue.py','build',case,gold,'demo',env=e);q=work/'demo';spec=json.loads((q/'queue.json').read_text('utf8'));self.assertEqual(len(spec['cards']),3)
   groups=[c for c in spec['cards'] if c['kind']=='group'];conflicts=[c for c in spec['cards'] if c['conflicts']]
   self.assertEqual(len(groups),1);self.assertEqual(len(conflicts),1);self.assertNotIn('suggestedBox',groups[0]);self.assertEqual(conflicts[0]['allowed'],['followup'])
   self.call('reference_queue.py','verify','demo',env=e)
   notes=p/'notes.json';card=groups[0]['id'];doc={'schema':'jizi.reference-review-notes.v1','queueSHA':spec['queueSHA'],'decisions':{card:{'state':'preserve_group','note':'synthetic'}}}
   notes.write_text(json.dumps(doc));self.call('reference_queue.py','verify','demo','--notes',notes,env=e)
   doc['decisions'][card]['state']='accepted';notes.write_text(json.dumps(doc));self.call('reference_queue.py','verify','demo','--notes',notes,env=e,ok=False)
   doc['decisions']={conflicts[0]['id']:{'state':'coverage_observed','note':''}};notes.write_text(json.dumps(doc));self.call('reference_queue.py','verify','demo','--notes',notes,env=e,ok=False)
   doc['queueSHA']='changed';notes.write_text(json.dumps(doc));self.call('reference_queue.py','verify','demo','--notes',notes,env=e,ok=False)
   for f in (gold,q/'index.html',next((q/'assets').glob('*.png')),case/'input.json'):
    old=f.read_bytes();f.write_bytes(old+b' ');self.call('reference_queue.py','verify','demo',env=e,ok=False);f.write_bytes(old)
    self.call('reference_queue.py','verify','demo',env=e)
   self.call('reference_queue.py','build',case,gold,'demo',env=e,ok=False)
   self.call('reference_queue.py','build',case,gold,'../outside',env=e,ok=False)
   cfg,src=self.page(p)
   for i,rel in enumerate(('page.html.in','src/page.html.in')):
    formal=p/f'checkout-{i}';(formal/'tools').mkdir(parents=True);(formal/'src').mkdir()
    for f in ('tools/works.json','build.cjs',rel):(formal/f).write_text('synthetic')
    self.call('reference_queue.py','build',case,gold,'no',env={'JIZI_REFERENCE_REVIEW_WORKSPACE':str(formal/'output')},ok=False)
    self.call('verified_propose.py',cfg,formal/'proposal',p/'no-seal.json',ok=False)
    self.call('verified_propose.py',cfg,p/'no-proposal',formal/'seal.json',ok=False)
    self.call('protected_review.py',case,gold,'--out',formal/'no.json',ok=False)
    self.assertFalse(any((formal/k).exists() for k in ('output','proposal','seal.json','no.json')))
if __name__=='__main__':unittest.main()
