from pathlib import Path
import json,tempfile,unittest,hashlib
from PIL import Image
import numpy as np
from gap_review_cli import analyze
class GapTests(unittest.TestCase):
 def make(self,q):
  a=np.zeros((500,40),np.uint8)
  for i in [20,74,275,329,383]:a[i:i+32,15:29]=210
  od=Path(q);Image.fromarray(a).save(od/'alpha.png');im=od/'source.png';Image.fromarray(255-a).save(im);sh=hashlib.sha256(im.read_bytes()).hexdigest()
  (od/'input.json').write_text(json.dumps({'source':{'imageSize':[40,500],'imagePath':str(im),'imageSHA256':sh,'alphaRegion':[0,0,40,500],'alphaSHA256':hashlib.sha256(a.tobytes()).hexdigest()}}),'utf8')
  (od/'receipt.json').write_text(json.dumps({'imageSHA256':sh,'body':[0,0,40,500],'columns':[{'x':[0,40],'draftCount':5,'col':1}]}),'utf8');return od
 def test_gap(self):
  with tempfile.TemporaryDirectory() as t:
   d=self.make(t);o=analyze(d);self.assertEqual(o['columnsWithLongBlank'],1);ys=o['columns'][0]['alternativeProposalNativeY'];self.assertTrue(all(l<=c<r for l,c,r in zip(ys,[36,90,291,345,399],ys[1:])));self.assertGreater(max(b-a for a,b in o['columns'][0]['longQuietRunsNativeY']),100)
 def test_tamper(self):
  with tempfile.TemporaryDirectory() as t:
   d=self.make(t);a=np.asarray(Image.open(d/'alpha.png')).copy();a[0,0]=90;Image.fromarray(a).save(d/'alpha.png');self.assertRaises(ValueError,analyze,d)
 def test_source(self):
  with tempfile.TemporaryDirectory() as t:
   d=self.make(t);(d/'source.png').write_bytes(b'changed');self.assertRaises(ValueError,analyze,d)
 def test_shape(self):
  with tempfile.TemporaryDirectory() as t:
   d=self.make(t);Image.new('L',(20,250)).save(d/'alpha.png');self.assertRaises(ValueError,analyze,d)
