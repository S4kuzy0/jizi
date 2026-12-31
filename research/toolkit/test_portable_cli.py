"""End-to-end CLIs with synthetic images created only in a TemporaryDirectory."""
from pathlib import Path
import tempfile,hashlib,json,sys,os,subprocess,unittest
import numpy as np
from PIL import Image,ImageDraw
from research_paths import candidate_path
from autocut import partition as original_partition
from partition_candidate import partition as optimized_partition
from plate_seams import analyze
from ink_topology_eval import evaluate
def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()
def write_json(p,d):
    p.write_text(json.dumps(d,ensure_ascii=False),encoding="utf8")
T=Path(__file__).resolve().parent
class Ports(unittest.TestCase):
    def call(self,command,p,extra=None,ok=True):
        env={**os.environ,"PYTHONUTF8":"1","PYTHONDONTWRITEBYTECODE":"1",**(extra or {})}
        v=subprocess.run([sys.executable,str(T/command[0]),*map(str,command[1:])],cwd=p,env=env,capture_output=True,text=True,timeout=30)
        if ok:self.assertEqual(v.returncode,0,v.stdout+v.stderr)
        else:self.assertNotEqual(v.returncode,0,v.stdout+v.stderr)
        return v
    def test_autocut_frameqa_cli_and_production_guard(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d); im=Image.new("RGB",(520,450),"white");dr=ImageDraw.Draw(im)
            for x in (55,210,365):
                for y in (40,160,280):
                    dr.rectangle((x,y,x+56,y+60),fill="#222222")
            im.save(p/"n.png");write_json(p/"config.json",{"workKey":"synthetic","name":"synthetic","image":"n.png","body":[24,13,475,392],"polarity":"dark","inkFloor":140,"columnsRTL":["甲乙丙","丁戊己","庚辛壬"]})
            prev=sha(p/"n.png");out=p/"autocut-out"
            self.call(["autocut.py",p/"config.json",out],p)
            rec=json.loads((out/"receipt.json").read_text("utf8"));self.assertEqual(rec["admittedToFormalLibrary"],0);self.assertEqual(rec["candidateCount"],9)
            q=p/"qa-workspace";q.mkdir();env={"JIZI_FRAMEQA_WORKSPACE":str(q)}
            self.call(["frameqa_cli.py","scan",out/"input.json","--out",q/"case"],p,env)
            self.call(["frameqa_cli.py","report",q/"case"],p,env)
            self.assertTrue((q/"case"/"result.json").exists());self.assertTrue(json.loads((q/"case"/"result.json").read_text("utf8"))["candidateOnly"])
            self.assertEqual(sha(p/"n.png"),prev)
            self.call(["autocut.py",p/"config.json",out],p,ok=False)
            formal=p/"simulated-formal";(formal/"tools").mkdir(parents=True)
            for rel in ("tools/works.json","build.cjs","page.html.in"):(formal/rel).write_text("synthetic")
            with self.assertRaises(ValueError):candidate_path(formal/"new")
            self.call(["autocut.py",p/"config.json",formal/"new"],p,ok=False)
            self.assertFalse((formal/"new").exists())
            reorganized=p/"simulated-remote-layout";(reorganized/"tools").mkdir(parents=True);(reorganized/"src").mkdir()
            for rel in ("tools/works.json","build.cjs","src/page.html.in"):(reorganized/rel).write_text("synthetic")
            with self.assertRaises(ValueError):candidate_path(reorganized/"new")
            self.call(["autocut.py",p/"config.json",reorganized/"new"],p,ok=False)
            self.assertFalse((reorganized/"new").exists())

    def test_quality_cli_and_topology(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d);a=np.full((64,96),235,np.uint8);a[12:50,10:25]=25;a[12:50,50:65]=25
            src=Image.fromarray(a).convert("RGB");src.save(p/"source.png")
            write_json(p/"manifest.json",{"crops":[{"id":"generated","source":"synthetic rectangles","file":"source.png","dimensions":list(src.size),"pngSHA256":sha(p/"source.png"),"rgbSHA256":hashlib.sha256(src.tobytes()).hexdigest()}]})
            write_json(p/"manual-anchors.json",{"cases":[{"id":"generated","case":"synthetic two parts","anchorA":[17,22],"anchorB":[57,22],"radius":2,"expectedVisibleConnectivity":"separate"}]})
            self.call(["sample_quality_measure.py","--samples",p,"--manifest-sha256",sha(p/"manifest.json"),"--anchors-sha256",sha(p/"manual-anchors.json"),"--output",p/"quality.json"],p)
            self.assertEqual(json.loads((p/"quality.json").read_text("utf8"))["fixedSyntheticScenarios"],3)
            self.call(["sample_quality_measure.py","--samples",p,"--manifest-sha256","0"*64,"--anchors-sha256",sha(p/"manual-anchors.json"),"--output",p/"wrong.json"],p,ok=False)
            self.assertFalse((p/"wrong.json").exists())
            mask=np.zeros(a.shape,np.uint8);mask[12:50,10:25]=255;mask[12:50,50:65]=255;Image.fromarray(mask).save(p/"separate.png");mask[21:24,24:51]=255;Image.fromarray(mask).save(p/"bridge.png")
            def mask_rec(n):return {"method":n,"file":n+".png","sha256":sha(p/(n+".png")),"size":[96,64]}
            cases={"schema":"jizi-manually-anchored-connectivity-v1","cases":[{"id":"generated","expected":"separate","anchorA":[17,22],"anchorB":[57,22],"radius":1,"roi":[0,0,96,64],"masks":[mask_rec("separate"),mask_rec("bridge")]}]}
            write_json(p/"topology.json",cases)
            self.call(["ink_topology_eval.py",p/"topology.json",p/"topology-report.json"],p)
            r=json.loads((p/"topology-report.json").read_text("utf8"));self.assertEqual(r["counts"]["separate"]["correctSeparate"],1);self.assertEqual(r["counts"]["bridge"]["falseBridge"],1)
            cases["cases"][0]["expected"]="connected";write_json(p/"topology.json",cases);r=evaluate(p/"topology.json");self.assertEqual(r["counts"]["separate"]["brokenConnection"],1)
    def test_adjacent_plate_report_cli(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d);w,h=780,520;im=Image.new("RGB",(w,h),(240,231,208));dr=ImageDraw.Draw(im);rng=np.random.default_rng(77)
            for x in range(30,w-40,47):
                for y in range(20,h-30,41):
                    for n in range(4):
                        dx,dy=rng.integers(0,20,2);dr.line((x+int(dx),y+int(dy),x+int(rng.integers(5,30)),y+int(rng.integers(5,32))),fill=(25,28,24),width=int(rng.integers(2,6)))
            a,b=p/"right.jpg",p/"left.jpg";im.crop((280,0,w,h)).save(a,quality=93);im.crop((0,0,490,h)).save(b,quality=93)
            old=[sha(a),sha(b)];write_json(p/"order.json",[a.name,b.name])
            self.call(["plate_seams.py",p,"--order",p/"order.json","--out",p/"report.json"],p)
            result=json.loads((p/"report.json").read_text("utf8"));self.assertTrue(result["neighbors"][0]["flag"]);self.assertEqual(old,[sha(a),sha(b)])
            self.call(["plate_seams.py",p,"--order",p/"order.json","--out",p/"report.json"],p,ok=False)
    def test_partition_candidate_same_outputs_and_errors(self):
        rng=np.random.default_rng(261231)
        for j in range(36):
            n=1+j%12; L=30+j*17; a=rng.random(L)
            try:r=original_partition(a,n)
            except ValueError:
                with self.assertRaises(ValueError):optimized_partition(a,n)
            else:self.assertEqual(optimized_partition(a,n),r)
        for n in (0,51):
            with self.assertRaises(ValueError):optimized_partition(np.ones(24),n)
if __name__=="__main__":unittest.main()
