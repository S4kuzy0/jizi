"""Isolated synthetic stress only; no historical truth access."""
from pathlib import Path
import tempfile,json,hashlib
import numpy as np
from PIL import Image
from frameqa_core import analyze_case,rollback,h,slices,file_hash
def run(tmp,label,variant):
 p=tmp/label;p.mkdir()
 a=np.zeros((80,80),np.uint8)
 # Nonuniform uint8 original synthetic alpha, two physical source glyph cells.
 a[25:36,25:29]=180;a[34:38,25:32]=198;a[37:40,29:32]=145
 a[23:36,52:56]=190
 if variant=="shared":a[34:38,32:53]=180
 if variant=="weak-shared":a[34:38,32:53]=30
 if variant=="unowned":a[38:40,33:36]=210
 im=p/"native.png";Image.fromarray(255-a).convert("RGB").save(im)
 alpha=p/"alpha.png";Image.fromarray(a).save(alpha)
 sr=(0,0,80,80);cells=[]
 for k,reg,domain in [("a",(20,20,36,37),(16,16,44,46)),("b",(47,18,61,42),(44,16,68,46))]:
  old=a[slices(reg,sr)].copy()
  out=p/(k+".png");Image.fromarray(old).save(out)
  cells.append(dict(id=k,reading=k,kind="body",column=1,row=1 if k=="a" else 2,maskPath=out.name,
    maskRegion=list(reg),sourceBox=list(domain), maskSHA256=h(old),analysisOnly=(variant=="analysis" and k=="a"),
    held=(variant=="held" and k=="a"),allowExpand=True))
 data=dict(schema="jizi-frameqa-native-v1",caseId=label,workKey="synthetic",script="test",split="synthetic-stress",
   source=dict(imagePath=im.name,imageSHA256=file_hash(im),imageSize=[80,80],alphaPath=alpha.name,alphaSHA256=h(a),
               alphaRegion=list(sr),method="synthetic",sourceExact=True),cells=cells,
   layout=dict(direction="right-to-left",sourcePhotoId="synthetic"))
 if variant=="no-domain":
  cells[0].pop("sourceBox"); cells[1]["column"]=2;cells[1]["row"]=1
 if variant in ("analysis-mismatch","unexpected-mismatch"):
  old=np.array(Image.open(p/"a.png"));old[old>0]=100;Image.fromarray(old).save(p/"a.png");cells[0]["maskSHA256"]=h(old)
  cells[0]["analysisOnly"]=variant=="analysis-mismatch"
 if variant=="known-blank":
  cells[0].update(kind="blank",maskPath=None,maskRegion=[0,0,10,10],sourceBox=[0,0,10,10])
 if variant=="blank-ink":cells[0]["kind"]="blank"
 if variant in ("missing","known-held-missing"):
  cells[0]["maskPath"]=None;cells[0]["held"]=variant=="known-held-missing"
 if variant=="bad-source":data["source"]["alphaSHA256"]="0"*64
 if variant in ("diagnostic","geometry"):
  data["source"]["sourceExact"]=False
  if variant=="geometry":data["source"]["alphaPath"]=None;data["source"]["alphaSHA256"]=None
 ip=p/"input.json";ip.write_text(json.dumps(data),"utf8")
 if variant=="bad-source":
  try:analyze_case(ip,p/"out")
  except ValueError:return
  raise AssertionError("bad source not rejected")
 oldhash=file_hash(p/"a.png")
 r=analyze_case(ip,p/"out")
 if variant=="clean":
  assert r["summary"]["autoExpandedCells"]==1,r["findings"]
  patch=r["patches"][0];assert patch["addedPixels"]>0 and patch["removedPixels"]==0
  new=np.array(Image.open(p/"out"/patch["candidatePath"]));old=np.array(Image.open(p/"a.png"))
  assert np.array_equal(new[slices(patch["oldRegion"],patch["newRegion"])],old)
  assert np.all((new==0)|(new==a[slices(patch["newRegion"],sr)]))
  receipt=rollback(p/"out");assert len(receipt)==1 and receipt[0]["maskSHA256"]==h(old)
 else:assert r["summary"]["autoExpandedCells"]==0,(variant,r["findings"])
 if variant=="weak-shared":assert any(f["type"]=="source-shared" and f["action"]=="none" and f["pixelEvidence"]["autoBlocked"] for f in r["findings"])
 if variant=="analysis-mismatch":
  assert any(f["type"]=="identity" and f["action"]=="none" and f["id"]=="a" and f["pixelEvidence"].get("protectionOnly") for f in r["findings"])
  assert not any(f["type"]=="identity" and f["action"]=="review" and f["id"]=="a" for f in r["findings"])
 if variant in ("unexpected-mismatch","missing"):
  assert any(f["type"]=="identity" and f["action"]=="review" and f["id"]=="a" for f in r["findings"])
 if variant in ("known-blank","known-held-missing"):
  assert not any(f["action"]=="review" and f["id"]=="a" for f in r["findings"])
 if variant=="blank-ink":
  assert any(f["type"]=="neighbor" and f["action"]=="review" and f["id"]=="a" for f in r["findings"])
 assert file_hash(p/"a.png")==oldhash
 print(variant,"PASS",r["summary"])
if __name__=="__main__":
 with tempfile.TemporaryDirectory() as t:
  for name in ["clean","analysis","held","shared","weak-shared","unowned","no-domain","diagnostic","geometry","analysis-mismatch","unexpected-mismatch","known-blank","blank-ink","missing","known-held-missing","bad-source"]:run(Path(t),name,name)

def local_stress(tmp,axis):
 p=tmp/f"local-{axis}";p.mkdir();a=np.zeros((84,84),np.uint8)
 # A clear body and adjacent physical body, plus a true detached candidate fragment
 # near the adjacent body. A remote aggregate of tiny grain tests review ranking.
 a[22:34,22:32]=180;a[50:63,22:32]=180
 a[44:48,24:28]=200
 a[14:16,12:15]=175;a[17:18,12:14]=150
 if axis=="column":a=a.T.copy()
 sr=(0,0,84,84);im=p/"native.png";alpha=p/"alpha.png"
 Image.fromarray(255-a).convert("RGB").save(im);Image.fromarray(a).save(alpha)
 specs=[("donor",(10,10,44,49),1,1),("receiver",(10,43,44,72),1,2)]
 cells=[]
 for k,reg,col,row in specs:
  if axis=="column":reg=(reg[1],reg[0],reg[3],reg[2]);col,row=row,col
  old=a[slices(reg,sr)].copy()
  if k=="receiver":
   # Neighboring true fragment belongs entirely to donor candidate initially.
   if axis=="row":old[:6,:]=0
   else:old[:,:6]=0
  out=p/(k+".png");Image.fromarray(old).save(out)
  cells.append(dict(id=k,reading=k,kind="body",column=col,row=row,maskPath=out.name,maskRegion=list(reg),
                    maskSHA256=h(old),analysisOnly=False,held=False,allowExpand=False))
 data=dict(schema="jizi-frameqa-native-v1",caseId=f"local-{axis}",workKey="synthetic",split="synthetic-stress",
   source=dict(imagePath=im.name,imageSHA256=file_hash(im),imageSize=[84,84],alphaPath=alpha.name,alphaSHA256=h(a),
               alphaRegion=list(sr),method="synthetic",sourceExact=True),cells=cells)
 ip=p/"input.json";ip.write_text(json.dumps(data),"utf8");r=analyze_case(ip,p/"out")
 assert r["summary"]["autoExpandedCells"]==0
 found=[f for f in r["findings"] if f["id"]=="donor" and f["type"]==axis and f["pixelEvidence"].get("possibleRecipient")=="receiver"]
 assert found,(axis,r["findings"])
 assert any("candidateLocalComponents" in f["pixelEvidence"] for f in found)
 assert any(f["type"]=="neighbor" for f in r["findings"]),(axis,r["findings"])
 print("local",axis,"PASS")
if __name__=="__main__":
 with tempfile.TemporaryDirectory() as t:
  for axis in ("row","column"):local_stress(Path(t),axis)
