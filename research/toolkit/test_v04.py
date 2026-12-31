import unittest,json,hashlib,tempfile,copy
from pathlib import Path
from PIL import Image,ImageDraw
import numpy as np
from autocut import validated_evidence,unknown_border,border_runs,review_context,guided_seams
from review_stage import stage
from ink_integrity import integrity
class Audit(unittest.TestCase):
 def test_native_conditional_diagnostic(self):
  with tempfile.TemporaryDirectory() as td:
   p=Path(td);a=np.arange(120,dtype=np.uint8).reshape(10,12);Image.fromarray(a).save(p/'a.png');data=dict(sourceSHA256='frozen-image',nativeRegion=[22,15,34,25],perPixelAlphaPath='a.png',rawLSHA256=hashlib.sha256(a.tobytes()).hexdigest())
   f=p/'diag.json';f.write_text(json.dumps(data),'utf8');cs={'nativeDiagnosticEvidence':'diag.json'}
   b=validated_evidence(cs,p/'cfg.json','frozen-image',[24,18,32,20]);self.assertTrue(np.array_equal(b,a[3:5,2:10]))
   with self.assertRaises(ValueError):validated_evidence(cs,p/'cfg.json','other-image',[24,18,32,20])
   with self.assertRaises(ValueError):validated_evidence(cs,p/'cfg.json','frozen-image',[2,18,32,20])
   data['rawLSHA256']='foreign';f.write_text(json.dumps(data),'utf8')
   with self.assertRaises(ValueError):validated_evidence(cs,p/'cfg.json','frozen-image',[24,18,32,20])
 def test_border_distinction(self):
  a=np.zeros((110,110),np.uint8);a[12:94,40:53]=255
  self.assertEqual({'top':13,'bottom':13},border_runs(a,(0,30,109,65)))
  self.assertFalse(border_runs(a,(0,4,109,100)));self.assertFalse(unknown_border(a,(0,4,109,100)))
  a[:39,40:53]=250;self.assertEqual({'top':True},unknown_border(a,(0,0,109,100)));self.assertEqual([0,0,56,57],review_context([8,9,44,45],(120,120)))
 def test_guides(self):
  x=np.ones(110)*.8;x[30:35]=0;x[67:73]=0;b=guided_seams(x,[34,68],0,110,0,1);self.assertTrue(31<=b[1]<=34 and 67<=b[2]<=72)
  with self.assertRaises(ValueError):guided_seams(x,[68,34],0,110,0,1)
 def test_unknown_not_single(self):
  with tempfile.TemporaryDirectory() as td:
   p=Path(td);src=p/'rgb.png';Image.new('RGB',(30,30)).save(src);sha=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
   f=p/'in.json';f.write_text(json.dumps({'source':{'imagePath':str(src),'imageSize':[30,30],'imageSHA256':sha(src)},'cells':[{'id':'q1','sourceBox':[3,3,27,27]}]}),'utf8')
   d={'schema':'jizi.autocut.review.v1','caseSHA':sha(f),'sourceSHA':sha(src),'decisions':{'q1':{'state':'accepted','reading':'?','box':[4,4,26,26]}}};v=p/'d.json'
   for wd in ['?','□','··','一二','々']:
    d['decisions']['q1']['reading']=wd;v.write_text(json.dumps(d),'utf8')
    with self.assertRaises(ValueError):stage(f,v,p/'new')
   d['decisions']['q1']['state']='group';d['decisions']['q1']['reading']='一二';v.write_text(json.dumps(d),'utf8');r=stage(f,v,p/'ok');self.assertEqual(r['productionWrites'],0)
 def test_optical_raw_no_reconstruct(self):
  im=Image.new('RGB',(130,110),'#ebe9e6');d=ImageDraw.Draw(im);d.rectangle((12,42,115,52),fill='#282726');alpha=Image.new('L',im.size);d=ImageDraw.Draw(alpha);d.rectangle((12,42,115,52),fill=255);clean=alpha.copy();d.rectangle((62,42,69,52),fill=0)
  s,b=integrity(im,alpha);self.assertTrue(b[45,65]);self.assertEqual(s['polarity'],'dark ink');s2,b2=integrity(im,clean);self.assertFalse(b2.any())
  with self.assertRaises(ValueError):integrity(im,alpha.resize((30,30)))
if __name__=='__main__':unittest.main()
