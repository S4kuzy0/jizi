import unittest,hashlib,json,tempfile
from pathlib import Path
from PIL import Image
from proposal_exchange import compare,norm
class DataInterfaces(unittest.TestCase):
 def test_both_declared_interfaces_and_ownership(self):
  with tempfile.TemporaryDirectory() as d:
   p=Path(d);s=p/'img.png';Image.new('RGB',(90,80)).save(s);hash=hashlib.sha256(s.read_bytes()).hexdigest();f=p/'n.json';f.write_text(json.dumps({'source':{'imageSHA256':hash,'imageSize':[90,80]},'cells':[{'id':'A','reading':'青','sourceBox':[31,20,61,55]}]}),'utf8')
   c=[{'x':31,'y':20,'w':30,'h':35,'col':1,'row':1,'text':'青','confidence':.6}];h={'width':90,'height':80,'glyphs':[{'id':'g1','line_id':'L1','quad':[[31,20],[61,20],[61,55],[31,55]],'char':'靑','uncertain':True}]}
   for data,fmt in [(c,'chopping'),(h,'hanloc')]:
    x=compare(f,data,fmt,hash,s);self.assertEqual(x['rows'][0]['boxIOU'],1);self.assertEqual(x['productionWrites'],0)
   self.assertIn('text-differs',compare(f,h,'hanloc',hash,s)['rows'][0]['issues'])
   with self.assertRaises(ValueError):compare(f,c,'chopping','foreign',s)
   with self.assertRaises(ValueError):norm(c,'chopping',15,80)
   with self.assertRaises(ValueError):norm(h,'hanloc',91,80)
