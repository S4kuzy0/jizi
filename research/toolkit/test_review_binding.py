import unittest,tempfile,json,hashlib
from pathlib import Path
from PIL import Image
from review_identity import possha
from review_stage import stage
class T(unittest.TestCase):
 def test_match_shift_and_restore(self):
  with tempfile.TemporaryDirectory() as td:
   p=Path(td);im=Image.new('RGB',(20,20),'#eee');im.save(p/'a.png');m=Image.new('L',(6,6),102);m.save(p/'m.png')
   src={'imagePath':'a.png','imageSize':[20,20],'imageSHA256':hashlib.sha256((p/'a.png').read_bytes()).hexdigest()}
   cell=lambda i,x:{'id':i,'kind':'body','sourceBox':[x,2,x+6,8],'maskPath':'m.png','maskSHA256':hashlib.sha256(m.tobytes()).hexdigest(),'reading':'甲'}
   c1,c2=cell('c1',1),cell('c2',10);spec={'source':src,'workKey':'test','cells':[c1,c2]}
   c=p/'input.json';d=p/'review.json';dump=lambda f,v:f.write_text(json.dumps(v,ensure_ascii=False),'utf8')
   dump(c,spec);body={'schema':'jizi.autocut.review.v2','sourceSHA':src['imageSHA256'],'caseSHA':hashlib.sha256(c.read_bytes()).hexdigest(),'decisions':{'c1':{'state':'accepted','reading':'甲','box':[1,2,7,8],'positionSHA':possha(spec,c1)}}}
   dump(d,body);ok=stage(c,d,p/'ok');assert ok['reviewedSlots'][0]['state']=='accepted' and (p/'ok/native-reviewed/c1.png').is_file()
   body['decisions']['c2']=body['decisions'].pop('c1');dump(d,body)
   with self.assertRaises(ValueError):stage(c,d,p/'shift')
   body['decisions']['c1']=body['decisions'].pop('c2');dump(d,body); Image.new('L',(6,6),103).save(p/'m.png')
   with self.assertRaisesRegex(ValueError,'mask pixels'):stage(c,d,p/'changed')
   body['schema']='jizi.autocut.review.v1';dump(d,body); legacy=stage(c,d,p/'legacy');assert legacy['reviewedSlots'][0]['state']=='held' and not (p/'legacy/native-reviewed/c1.png').exists()
