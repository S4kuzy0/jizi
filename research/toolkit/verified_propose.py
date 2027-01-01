"""Generate an isolated AutoCut proposal once and recheck exact local evidence before reuse.
Not approval, not a digital signature, not a production cache. Refuses every changed input/output.
"""
import argparse,json,os,platform,sys,subprocess
from pathlib import Path
import PIL,numpy
from artifact_gate import digest,native_gate,read,require
from research_paths import candidate_path,review_font
HERE=Path(__file__).resolve().parent
SCHEMA='jizi.verified-propose.v1'
CODE=['autocut.py','partition_candidate.py','png_jobs.py','artifact_gate.py','research_paths.py','review_app.py','review_identity.py','editor.js','vendor_open_guji/profiles.py','verified_propose.py']
def linked(p):return p.is_symlink() or (hasattr(p,'is_junction') and p.is_junction())
def input_signature(config,engine,n):
 cfg=read(config);src=(config.parent/cfg['image']).resolve()
 items={'config':config,'source':src}
 if cfg.get('nativeDiagnosticEvidence'):
  diagnostic=(config.parent/cfg['nativeDiagnosticEvidence']).resolve();d=read(diagnostic)
  items.update(diagnostic=diagnostic,external_alpha=(diagnostic.parent/d['perPixelAlphaPath']).resolve())
 font=review_font(16);path=getattr(font,'path',None);font_state={}
 if isinstance(path,(str,bytes,os.PathLike)):
  p=Path(os.fsdecode(path))
  if p.is_file():font_state={'path':str(p.resolve()),'sha256':digest(p)}
 return dict(schema=SCHEMA,engine=engine,pngWorkers=n,inputs={k:[str(p.resolve()),digest(p)] for k,p in items.items()},
             runtime={'python':sys.version,'platform':platform.platform(),'pillow':PIL.__version__,'numpy':numpy.__version__,'fontEnv':os.environ.get('JIZI_REVIEW_FONT'),'font':font_state},
             code={name:digest(HERE/name) for name in CODE})
def output_signature(path):
 require(path.is_dir() and not linked(path),'missing or linked proposal')
 files={}
 for p in path.rglob('*'):
  require(not linked(p),'linked artifact not eligible')
  if p.is_file():files[p.relative_to(path).as_posix()]=digest(p)
 return files
def run(config,out,seal,engine,n):
 config=config.resolve();out=candidate_path(out);seal=candidate_path(seal)
 require(not seal.is_relative_to(out) and seal!=out,'seal must be outside the candidate folder')
 sig=input_signature(config,engine,n)
 if seal.exists():
  require(not linked(seal),'linked witness not eligible');old=read(seal)
  require(old['signature']==sig and old['casePath']==str(out) and old['outputs']==output_signature(out),'content changed; a new candidate and witness required')
  return dict(status='UNCHANGED_EVIDENCE_ONLY',generated=False,slots=old['verdict']['slots'],admissions=0)
 require(not out.exists(),'existing proposal without this seal is not reusable; choose new paths')
 cli=[sys.executable,str(HERE/'autocut.py'),str(config),str(out),'--partition-engine',engine,'--png-workers',str(n)]
 p=subprocess.run(cli,capture_output=True,env=dict(os.environ,PYTHONUTF8='1'))
 if p.returncode:raise RuntimeError(p.stderr.decode('utf8',errors='replace'))
 require(sig==input_signature(config,engine,n),'evidence changed during solve; no seal')
 a=output_signature(out);verdict=native_gate(out)
 require(a==output_signature(out) and sig==input_signature(config,engine,n),'evidence changed during verification')
 with seal.open('x',encoding='utf8') as f:json.dump(dict(signature=sig,casePath=str(out),outputs=a,verdict=verdict),f,ensure_ascii=False,indent=1)
 return dict(status='SEALED_FULL_NATIVE_CHECK',generated=True,slots=verdict['slots'],admissions=0)
def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('config',type=Path);p.add_argument('output',type=Path);p.add_argument('seal',type=Path);p.add_argument('--partition-engine',choices=('original','vectorized'),default='original');p.add_argument('--png-workers',type=int,choices=(1,2),default=1);a=p.parse_args()
 try:print(json.dumps(run(a.config,a.output,a.seal,a.partition_engine,a.png_workers),ensure_ascii=False))
 except (OSError,ValueError,KeyError,TypeError,RuntimeError) as e:print('RECHECK_REQUIRED',e,file=sys.stderr);sys.exit(2)
if __name__=='__main__':main()
