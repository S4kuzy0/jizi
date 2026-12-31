"""Stage explicitly reviewed local expansion candidates; never writes production."""
from pathlib import Path
import json,hashlib,shutil,re,os
import numpy as np
from frameqa_core import file_hash,h,load_alpha,resolve,box,slices,contains,atomic_json
from frameqa_review import safe_out

def J(p):return json.loads(Path(p).read_text('utf-8-sig'))
def stage_reviewed(output_dir,input_path,decision_path,dest):
 od=safe_out(output_dir);ip=Path(input_path).resolve();dp=Path(decision_path).resolve();out=safe_out(dest)
 if out.exists() or out==od or od in out.parents or out==ip.parent or out in ip.parents or ip.parent in out.parents:raise ValueError('Use new separate workspace output folder')
 r=J(od/'result.json');m=J(od/'patch-manifest.json');d=J(dp);c=J(ip)
 if ip.name!='input.json' or c.get('caseId')!=r.get('caseId') or m.get('patches')!=r.get('patches') or not(r.get('candidateOnly')and m.get('candidateOnly')):raise ValueError('Wrong isolated case')
 expected={'schema':'jizi-frameqa-human-decisions-v1','caseId':r['caseId'],'inputSHA256':file_hash(ip),'resultSHA256':file_hash(od/'result.json'),'patchManifestSHA256':file_hash(od/'patch-manifest.json'),'sourceImageSHA256':r['source']['imageSHA256'],'candidateOnly':True}
 if any(d.get(k)!=v for k,v in expected.items()) or r['inputSHA256']!=expected['inputSHA256']:raise ValueError('Review decision source/result identity mismatch')
 cells={x['id']:x for x in c['cells']};patches={x['id']:x for x in m['patches']};source=c['source'];sr=box(source['alphaRegion']);par=ip.parent
 if source.get('sourceExact') is not True or file_hash(resolve(par,source['imagePath']))!=source['imageSHA256']:raise ValueError('Original source changed or not exact')
 a=load_alpha(resolve(par,source['alphaPath']),sr,source['alphaSHA256']);seen=set();approved=[]
 owner=np.zeros(a.shape,np.int32)
 for n,cell in enumerate(c['cells'],1):
  if not cell.get('maskPath'):continue
  reg=box(cell['maskRegion']);old=load_alpha(resolve(par,cell['maskPath']),reg,cell['maskSHA256']);q=owner[slices(reg,sr)];pos=old>0
  if np.any(q[pos]>0):raise ValueError('Current input ownership collision')
  q[pos]=n
 for v in d['decisions']:
  cid=v['id'];dec=v['decision'];cell=cells.get(cid);p=patches.get(cid)
  if not cell or cid in seen or dec not in ('approve-local','reject','needs-human','reviewed-no-change') or cell.get('maskSHA256')!=v.get('oldMaskSHA256'):raise ValueError('Invalid/duplicate human decision')
  seen.add(cid);actual=p['newMaskSHA256'] if p and p.get('applied') else None
  if actual!=v.get('candidateMaskSHA256'):raise ValueError('Candidate changed since review')
  if dec!='approve-local':continue
  if not p or not p.get('applied') or p.get('candidateOnly') is not True or p.get('humanApprovalRequired') is not True or p.get('wholeGlyphAccepted') is not False:raise ValueError('Not an actual V1.3 review-only candidate')
  reg=box(p['oldRegion']);nr=box(p['newRegion'])
  if not contains(nr,reg) or not contains(sr,nr) or list(reg)!=cell['maskRegion']:raise ValueError('Candidate geometry invalid')
  oldpath=resolve(od,p['oldCopy']);newpath=resolve(od,p['candidatePath'])
  if od not in oldpath.parents or od not in newpath.parents:raise ValueError('Candidate path escape')
  old=load_alpha(oldpath,reg,p['oldMaskSHA256']);normal=load_alpha(resolve(par,cell['maskPath']),reg,cell['maskSHA256']);new=load_alpha(newpath,nr,p['newMaskSHA256'])
  if not np.array_equal(old,normal) or not np.array_equal(new[slices(reg,nr)],old) or np.any((new>0)&(new!=a[slices(nr,sr)])):raise ValueError('Exact source/from-mask verification failed')
  before=np.zeros_like(new);before[slices(reg,nr)]=old;add=(new>0)&(before==0)
  if int(add.sum())!=p['addedPixels'] or p['removedPixels']!=0 or np.any(owner[slices(nr,sr)][add]!=0):raise ValueError('Added pixel count/physical ownership conflict')
  owner[slices(nr,sr)][add]=-1
  approved.append((p,v,oldpath,newpath))
 if not approved:raise ValueError('No explicitly approved local candidate; choose one in review first')
 # All validations complete before writing; no overwrite, no original writes.
 tmp=out.with_name(out.name+'.staging');assert not tmp.exists();tmp.mkdir(parents=True);(tmp/'old').mkdir();(tmp/'candidate').mkdir();items=[]
 for i,(p,v,oldpath,newpath) in enumerate(approved,1):
  stem=f"{i:04}-{re.sub(r'[^A-Za-z0-9_.-]','_',p['id'])[:70]}.png";op=tmp/'old'/stem;npth=tmp/'candidate'/stem;shutil.copyfile(oldpath,op);shutil.copyfile(newpath,npth)
  assert h(load_alpha(op,box(p['oldRegion']),p['oldMaskSHA256']))==p['oldMaskSHA256'] and h(load_alpha(npth,box(p['newRegion']),p['newMaskSHA256']))==p['newMaskSHA256']
  items.append({'id':p['id'],'oldRegion':p['oldRegion'],'newRegion':p['newRegion'],'oldMaskSHA256':p['oldMaskSHA256'],'newMaskSHA256':p['newMaskSHA256'],'oldPath':f'old/{stem}','newPath':f'candidate/{stem}','addedPixels':p['addedPixels'],'removedPixels':0,'decision':'approve-local','reviewNote':str(v.get('note','')),'wholeGlyphAccepted':False,'remainingFindings':p.get('unresolvedSameGlyphFindings',[])})
 atomic_json(tmp/'approved-local-receipt.json',{**expected,'reviewDecisionFileSHA256':file_hash(dp),'approvedCount':len(items),'candidates':items,'productionWrites':False,'wholeGlyphAcceptedCount':0})
 tmp.replace(out)
 return out/'approved-local-receipt.json'
