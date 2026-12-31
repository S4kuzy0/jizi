from pathlib import Path
import tempfile,json,numpy as np
from PIL import Image
from frameqa_core import analyze_case,rollback,h,slices,file_hash,config_of

def test(root,kind):
 p=root/kind;p.mkdir();a=np.zeros((80,80),np.uint8)
 a[25:36,25:29]=180;a[34:38,25:32]=198;a[37:40,29:32]=145;a[23:36,52:56]=190
 if kind in ('thin','weak'):
  a[36:38,25:32]=0;a[36:39,28]=180 if kind=='thin' else 30;a[38:40,27:30]=145
  a[35,28]=180
 alpha=p/'alpha.png';im=p/'native.png';Image.fromarray(a).save(alpha);Image.fromarray(255-a).convert('RGB').save(im)
 cells=[];regions=[(20,20,36,37),(47,18,61,42)];sr=(0,0,80,80)
 for n,reg in enumerate(regions):
  old=a[slices(reg,sr)].copy();mask=p/f'{n}.png';Image.fromarray(old).save(mask);cells.append(dict(id=str(n),reading=str(n),kind='body',column=1,row=n+1,maskPath=mask.name,maskRegion=list(reg),sourceBox=list((16,16,44,46)if n==0 else(44,16,68,46)),maskSHA256=h(old),analysisOnly=False,held=False,allowExpand=True))
 inp=dict(schema='jizi-frameqa-native-v1',caseId=kind,workKey='synthetic-only-v13',script='test',split='synthetic-stress',source=dict(imagePath=im.name,imageSHA256=file_hash(im),imageSize=[80,80],alphaPath=alpha.name,alphaSHA256=h(a),alphaRegion=list(sr),method='synthetic',sourceExact=True),cells=cells)
 ip=p/'input.json';ip.write_text(json.dumps(inp),'utf8');r=analyze_case(ip,p/'out',apply_auto=True)
 if kind=='healthy':
  assert r['summary']['autoExpandedCells']==1 and r['summary']['wholeGlyphAcceptedCells']==0
  x=r['patches'][0];assert x['humanApprovalRequired'] is True and x['wholeGlyphAccepted'] is False
  assert any(f['pixelEvidence'].get('strongEdgeContactPixels',0)>=3 for f in r['findings'] if f['action']=='auto-expand')
  assert rollback(p/'out')[0]['maskSHA256']==cells[0]['maskSHA256']
 else:
  assert r['summary']['autoExpandedCells']==0,(kind,r['findings'])
  assert any('thin or weak native cross-frame seam' in f['reason'] and f['action']=='review' for f in r['findings']),r['findings']
 print(kind,'PASS')
with tempfile.TemporaryDirectory() as d:
 for kind in ('healthy','thin','weak'):test(Path(d),kind)
for k,v in [('minStrongEdgeContactPixels',2),('minDirectStrongEdgeContactPixels',1),('edgeContactAlpha',127)]:
 try:config_of({k:v});raise AssertionError('unsafe contact threshold accepted')
 except ValueError:pass
print('unsafe overrides rejected')
