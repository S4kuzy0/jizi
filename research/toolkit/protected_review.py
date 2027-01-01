"""Compare a proposal against an existing same-source curated acceptance list.
Read-only evidence overlay, never a promotion or inferred repair.
"""
import argparse,json
from pathlib import Path
from PIL import Image
from artifact_gate import digest,sha_bytes,read,require
from research_paths import candidate_path
def audit(case,gold):
 p=read(case/'input.json');g=read(gold);h=g['bodyImageSHA256'];s=p['source'];native=Path(s['imagePath'])
 require(digest(native)==h==s['imageSHA256'],'different original scan')
 prop={(c['column'],c['row']):c for c in p['cells']};keys={(c['column'],c['row']) for c in g['cells']};require(len(prop)==len(p['cells']) and len(keys)==len(g['cells']) and keys==set(prop),'row/column coverage differs; not comparable')
 out=[];holds=[];uncertain=[];clear_in_held=[];lost_count=0;outside=0
 def file_check(node,key,hashkey):f=Path(node[key]);f=f if f.is_absolute() else gold.parent/f;require(digest(f)==node[hashkey],'archived evidence bytes mismatch');return f
 with Image.open(native) as nt:
  rgb=nt.convert('RGB')
 def origin(node):
  q=file_check(node,'rawSourceCropPath','rawCropPNGSHA256')
  with Image.open(q) as z:
   require(z.size==rgb.crop(node['sourceBox']).size and sha_bytes(z.convert('RGB').tobytes())==node['originalRGBRawSHA256']==sha_bytes(rgb.crop(node['sourceBox']).tobytes()),'raw evidence differs from original')
 for c in g['cells']:
  idx=(c['column'],c['row']);v=prop[idx];require(c['reading']==v['reading'],'reading does not match existing field; cannot use this gold list')
  if c['status']=='accepted':
   origin(c);mp=file_check(c,'maskPath','maskPNGSHA256')
   with Image.open(mp) as z:
    require(z.mode=='L' and sha_bytes(z.tobytes())==c['maskSHA256'],'verified mask mismatch')
    a,b,e,f=c['maskRegion'];require(z.size==(e-a,f-b),'verified mask size mismatch');x,y,r,t=v['sourceBox'];ix=max(x,a);iy=max(y,b);ir=min(r,e);it=min(t,f)
    tot=z.width*z.height-z.histogram()[0];require(tot>0,'empty verified mask');kept=0
    if ix<ir and iy<it:
     sub=z.crop((ix-a,iy-b,ir-a,it-b));kept=sub.width*sub.height-sub.histogram()[0]
    miss=tot-kept;lost_count+=int(miss>0);outside+=miss
    local_box=z.getbbox();l0,t0,r0,b0=local_box;ink_box=[a+l0,b+t0,a+r0,b+b0]
    union=[min(x,ink_box[0]),min(y,ink_box[1]),max(r,ink_box[2]),max(t,ink_box[3])]
    # Long thin strokes remain included at alpha=1. Expansion may capture other ink; it is not a new segmentation.
    out.append(dict(id=c['id'],reading=c['reading'],old_verified_ink_pixels=tot,outside_new_box=miss,proposal_held=v['held'],
                    candidate_box=v['sourceBox'],reference_raw_box=c['sourceBox'],reviewed_mask_sha256=c['maskSHA256'],positive_ink_bbox=ink_box,
                    review_only_union_box=union if miss else None,
                    disposition='hold_box_clips_archived_mask' if miss else 'covered_not_accepted'))
  else:require(c['status']=='held','unknown reference status')
 covered=[]
 for group in g['heldGroups']:
  require(group['state'] in ('shared','uncertain'),'unknown reference group state');origin(group);members=[prop[(group['column'],r)] for r in group['rows']]
  require(all(next(c for c in g['cells'] if c['row']==r and c['column']==group['column']).get('sharedGroupId')==group['id'] for r in group['rows']),'held group mismatch')
  covered.extend((group['column'],r) for r in group['rows'])
  unflagged=[c['id'] for c in members if not c['held']];clear_in_held+=unflagged
  row=dict(id=group['id'],state=group['state'],rows=group['rows'],unflagged_proposals=unflagged,sourceBox=group['sourceBox'],original_rgb_sha=group['originalRGBRawSHA256'],disposition='keep_original_group_do_not_split')
  (holds if group['state']=='shared' else uncertain).append(row)
 held_keys=set((c['column'],c['row']) for c in g['cells'] if c['status']=='held');require(len(covered)==len(set(covered)) and held_keys==set(covered),'some held character did not retain unique group attribution')
 return dict(sha256=h,positions=len(prop),accepted_reference_count=len(out),accepted_masks_clipped=lost_count,missing_verified_mask_pixels=outside,shared_groups=len(holds),uncertain_groups=len(uncertain),held_positions=len(covered),unflagged_but_previously_held=len(clear_in_held),unflagged_held_ids=clear_in_held,accepted_mask_comparisons=out,group_holds=holds+uncertain,admissions=0,production_writes=0,note='No inferred segmentation or expert decision. Zero clipped pixels does not exclude excess neighboring ink.')
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('case',type=Path);p.add_argument('gold',type=Path);p.add_argument('--out',type=Path);a=p.parse_args();result=audit(a.case,a.gold)
 if a.out:
  with candidate_path(a.out).open('x',encoding='utf8') as f:json.dump(result,f,ensure_ascii=False,indent=2)
 print(json.dumps({k:v for k,v in result.items() if not isinstance(v,list)},ensure_ascii=False))
