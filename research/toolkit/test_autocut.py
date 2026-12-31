import unittest,json,tempfile,hashlib
from pathlib import Path
from PIL import Image,ImageDraw
import numpy as np
from autocut import partition,range_active,run
from review_stage import stage
class TestAutoCut(unittest.TestCase):
 def test_partition_balanced(self):
  p=np.zeros(90);p[4:25]=1;p[34:55]=1;p[64:85]=1
  a=partition(p,3);self.assertTrue(25<=a[1]<=33 and 55<=a[2]<=63);self.assertEqual([a[0],a[-1]],[0,90])
 def test_bad_count(self):
  with self.assertRaises(ValueError):partition([.4]*10,6)
 def test_rtl_pose_and_raw(self):
  with tempfile.TemporaryDirectory() as d:
   p=Path(d);im=Image.new('RGB',(520,450),'white');draw=ImageDraw.Draw(im)
   for X in (52,202,350):
    for Y in (39,151,265):draw.rectangle((X,Y,X+80,Y+68),fill='#333333')
   im.save(p/'n.png');cfg={'workKey':'test','name':'test','image':'n.png','body':[24,13,475,392],'polarity':'dark','inkFloor':140,'columnsRTL':['甲乙丙','丁戊己','庚辛壬']}
   cf=p/'f.json';cf.write_text(json.dumps(cfg),'utf8');out=p/'out';run(cf,out);a=json.loads((out/'receipt.json').read_text('utf8'))
   self.assertEqual(len(a['slots']),9);self.assertEqual(len(set(x['id'] for x in a['slots'])),9)
   for i,s in enumerate(a['slots']):
    self.assertEqual(s['labelDraft'],'甲乙丙丁戊己庚辛壬'[i]);x,y,X,Y=s['nativeBox'];cx=[390,242,92][i//3];cy=[72,184,298][i%3];self.assertTrue(x<=cx<X and y<=cy<Y)
    self.assertTrue(np.array_equal(np.array(im.crop((x,y,X,Y))),np.array(Image.open(out/s['raw']))))
   with self.assertRaises(FileExistsError):run(cf,out)
   case=out/'input.json';old=hashlib.sha256(case.read_bytes()).hexdigest();ds={'schema':'jizi.autocut.review.v1','sourceSHA':a['imageSHA256'],'caseSHA':old,'decisions':{a['slots'][0]['id']:{'box':[340,29,445,125],'state':'accepted','reading':'甲'}}};dp=p/'review.json';dp.write_text(json.dumps(ds),'utf8');s=stage(case,dp,p/'staged');self.assertEqual(s['productionWrites'],0);self.assertEqual(s['unchangedUnreviewed'],8)
   ds['caseSHA']='wrong';dp.write_text(json.dumps(ds),'utf8')
   with self.assertRaises(ValueError):stage(case,dp,p/'fail')
   self.assertEqual(old,hashlib.sha256(case.read_bytes()).hexdigest())
 def test_counts_optional(self):
  from vendor_open_guji.profiles import _row_runs
  self.assertEqual(_row_runs(np.array([0,1,1,0,1,0,0,1],bool),1),[(1,4),(7,7)])
if __name__=='__main__':unittest.main()
