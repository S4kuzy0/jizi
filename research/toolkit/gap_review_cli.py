"""Read-only review of irregular whitespace in a previously generated AutoCut stage.
Usage: python gap_review_cli.py propose-directory new-output.json. Proposes no writes to that stage."""
import argparse,hashlib,json
from pathlib import Path
from PIL import Image
import numpy as np
from wide_blank_gate import propose
from research_paths import candidate_path
def checksum(p):
 h=hashlib.sha256()
 with p.open('rb') as f:
  for chunk in iter(lambda:f.read(1<<20),b''):h.update(chunk)
 return h.hexdigest()
def analyze(directory, source=None):
 d=Path(directory);rc=json.loads((d/'receipt.json').read_text('utf8'));c=json.loads((d/'input.json').read_text('utf8'));s=c['source'];x,y,X,Y=rc['body']
 with Image.open(d/'alpha.png') as im: a=im.copy()
 if a.mode!='L' or a.size!=(X-x,Y-y) or [x,y,X,Y]!=s['alphaRegion']:raise ValueError('not a source-native alpha')
 A=np.asarray(a);sha=hashlib.sha256(A.tobytes()).hexdigest()
 if sha!=s['alphaSHA256'] or rc['imageSHA256']!=s['imageSHA256'] or checksum(Path(source or s['imagePath']))!=s['imageSHA256']:raise ValueError('source or native alpha hash changed')
 cols=[]
 for col in rc['columns']:
  l,r=col['x'];n=col['draftCount']
  if not x<=l<r<=X or not isinstance(n,int) or n<1:raise ValueError('malformed mapped column')
  if n==1:continue
  q=propose(np.mean(A[:,l-x:r-x]>=128,axis=1),n)
  if not q['gaps']:continue
  cols.append({'column':col['col'],'xNative':[l,r],'longQuietRunsNativeY':[[y+i,y+j] for i,j in q['gaps']],'originalHeuristicNativeY':[y+i for i in q['baseline']],'alternativeProposalNativeY':[y+i for i in q['proposed']],'notReviewed':True})
 return {'schema':'jizi-long-blank-review-v1','sourceSHA256':s['imageSHA256'],'alphaSHA256':sha,'sourceWidthHeight':s['imageSize'],'coordinateSystem':'source-native; y seams; never crops or silently accepts','columnsScanned':len(rc['columns']),'columnsWithLongBlank':len(cols),'columns':cols,'limitations':'Wide pale ink/blank edits can mimic gaps. The existing approved FrameQA geometry is not replaced. Check both image and reading; center containment does not prove a complete glyph.'}
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('proposals',type=Path);p.add_argument('new_json',type=Path);p.add_argument('--source',type=Path,help='optional moved original, same SHA required');a=p.parse_args();z=analyze(a.proposals,a.source)
 with candidate_path(a.new_json).open('x',encoding='utf8') as f:json.dump(z,f,ensure_ascii=False,indent=1)
 print('review-only',z['columnsScanned'],'columns;',z['columnsWithLongBlank'],'unusual gaps')
