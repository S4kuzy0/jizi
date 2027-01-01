"""Exact-source read-only review scheduling and evidence deduplication.
Never changes FrameQA flags, masks, geometry, notes, approval or production data.
"""
import copy,collections,hashlib,json
from pathlib import Path
def require(ok,msg):
 if not ok:raise ValueError(msg)
def canonical(v):return json.dumps(v,sort_keys=True,ensure_ascii=False,separators=(',',':')).encode()
def sha_bytes(v):return hashlib.sha256(v).hexdigest()
def digest(p):
 with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def read(p):return json.loads(p.read_text('utf8'))
def physical_key(cell):return (cell['column'],cell['row'])
def req(f):
 # Preserve the native warning decisions, but an unknown or high-severity finding is never demoted.
 return f['needsHuman'] or f['action']!='none' or f.get('risk') not in ('low','medium')
def geometry(b,size):
 return isinstance(b,list) and len(b)==4 and all(type(v) is int for v in b) and 0<=b[0]<b[2]<=size[0] and 0<=b[1]<b[3]<=size[1]
def event_key(f,cellset):
 if f['type']=='source-shared':
  e=f['pixelEvidence'];owners=e.get('ownerIDs');comp=f.get('componentIds')
  # Without complete explicit component identity and physical owner set, use the full record.
  if isinstance(owners,list) and owners and isinstance(comp,list) and comp and len(owners)==len(set(owners)) and len(comp)==len(set(comp)) and all(type(v) is int for v in comp) and 'strongBridgeThreshold' in e:
   require(f['id'] in owners and set(owners)<=cellset,'source-shared ownership outside page')
   n=copy.deepcopy(f);n.pop('id');n['pixelEvidence'].pop('oldMaskSHA256');n['pixelEvidence']['ownerIDs']=sorted(owners);n['componentIds']=sorted(comp)
   # Lossless: every other action, severity, measurement, coordinate, threshold and reason must be identical.
   return 'same_component_projection',canonical(n)
 return 'identical_record',canonical(f)
def schedule(case,frame,reference):
 source=case['source'];cells={c['id']:c for c in case['cells']};ids=set(cells)
 require(len(cells)==len(case['cells']) and len({physical_key(c) for c in cells.values()})==len(cells),'duplicate physical id/position')
 require(frame['schema']=='jizi-frameqa-result-v1' and frame['candidateOnly'] is True and frame['analysisMode']=='diagnostic-alpha' and not frame['patches'],'not an unchanged diagnostic-only FrameQA result')
 for key in ('imageSHA256','alphaSHA256','alphaRegion','imageSize','sourceExact'):
  require(frame['source'][key]==source[key],'FrameQA source binding differs: '+key)
 require(reference['source_sha']==source['imageSHA256'] and reference['case_sha']==frame['inputSHA256'] and reference['positions']==len(cells) and reference['admissions']==0,'different reference generation/source/physical coverage')
 raw=frame['findings'];require(isinstance(raw,list) and len(raw)==frame['summary']['findings'],'finding count mismatch')
 by_id=collections.defaultdict(list);events={}
 for i,f in enumerate(raw):
  who=f['id'];require(who in cells,'unknown FrameQA physical id')
  require(type(f['needsHuman']) is bool and isinstance(f['type'],str) and isinstance(f['action'],str),'invalid severity/action')
  e=f['pixelEvidence'];require(e['oldMaskSHA256']==cells[who]['maskSHA256'] and e['sourceRegion']==source['alphaRegion'],'finding mask/source position mismatch')
  if 'sourceAlphaSHA256' in e:require(e['sourceAlphaSHA256']==source['alphaSHA256'],'finding source alpha mismatch')
  require(geometry(f['sourceBox'],source['imageSize']),'finding outside original')
  mode,key=event_key(f,ids);evkey=sha_bytes(canonical([mode,sha_bytes(key)]))
  ev=events.setdefault(evkey,{'id':'E'+str(len(events)+1).zfill(3),'keySHA':evkey,'mode':mode,'required':req(f),'type':f['type'],'action':f['action'],'risk':f['risk'],'componentIds':f.get('componentIds',[]),'bbox':f['sourceBox'],'reason':f['reason'],'owners':[],'rawIndexes':[]})
  require(ev['required']==req(f),'event severity mismatch')
  ev['owners'].append(who);ev['rawIndexes'].append(i)
  by_id[who].append((ev['id'],i,req(f)))
 # Count native as declared, and keep more conservative priority if a future high-risk mismatch occurs.
 originalHuman={f['id'] for f in raw if f['needsHuman']}
 require(len(originalHuman)==frame['summary']['requiredReviewCells'],'FrameQA human ID count mismatch')
 require(sum(bool(f['needsHuman']) for f in raw)==frame['summary']['reviewFindings'],'FrameQA review finding count mismatch')
 group_cards=[];used=set();r_cards=reference['cards']
 def bind(ref,members):
  require(members and len(members)==len(set(members)) and set(members)<=ids,'invalid reference member IDs')
  require(not (used&set(members)),'duplicate reference physical member')
  used.update(members)
  if ref['kind']=='clipped':
   c=cells[members[0]]
   require(len(members)==1 and physical_key(c)==tuple(ref['position']) and c['reading']==ref['reading'] and c['sourceBox']==ref['oldBox'] and ref['missingPixels']>0,'different clipped reference physical identity')
   require((not ref['oldFlagged'])==(not c['held']),'old flag mismatch')
  else:
   require(ref['kind']=='group','unknown reference card category')
   col=ref['position'][0];rows=ref['rows']
   require({physical_key(cells[id]) for id in members}=={(col,n) for n in rows},'different group physical identity')
   require({m['id']:m['box'] for m in ref['splitBoxes']}=={id:cells[id]['sourceBox'] for id in members},'group split geometry mismatch')
   require(not any(k in ref for k in ('suggestedBox','lost')),'retained group has unsafe independent proposal')
 def card(id,kind,members,ref=None):
  allrows=[r for m in members for r in by_id.get(m,[])]
  ridx=sorted(row[1] for row in allrows)
  required={x[0] for x in allrows if x[2]}
  protection={x[0] for x in allrows if not x[2]}
  if kind=='clipped':priority='P0';why='Known reviewed ink outside original candidate; exact same source'
  elif kind=='group':priority='P1';why='Preserve archived shared or unresolved physical group; no independent glyph'
  elif required:priority='P2';why='FrameQA human review without same-source missing-ink proof'
  else:priority='P3';why='Protective or low-only evidence, retained for inspection; not certified clean'
  return {'cardID':id,'kind':kind,'priority':priority,'why':why,'members':members,'position':list(physical_key(cells[members[0]])),
          'reading':ref['reading'] if ref else cells[members[0]]['reading'],'locked':kind=='group' or bool(ref and ref.get('conflicts')),
          'originalAutoCutUnflagged':[m for m in members if not cells[m]['held']],
          'frameqaNoHuman':[m for m in members if m not in originalHuman],
          'requiredEvents':sorted(required),'protectiveEvents':sorted(protection),'rawIndexes':ridx,'referenceID':ref['id'] if ref else None}
 require(len({r['id'] for r in r_cards})==len(r_cards),'duplicate reference card IDs')
 for ref in r_cards:
  members=[ref['proposalID']] if ref['kind']=='clipped' else [c['id'] for c in ref['splitBoxes']]
  bind(ref,members);group_cards.append(card(ref['id'],ref['kind'],members,ref))
 rc={c['id']:c for c in r_cards};nclip=sum(c['kind']=='clipped' for c in r_cards);groups=[c for c in r_cards if c['kind']=='group']
 require(nclip==reference['clipped'] and sum(c['missingPixels'] for c in r_cards if c['kind']=='clipped')==reference['missingPixels'],'clipped count mismatch')
 require(all(c.get('groupState') in ('shared','uncertain') for c in groups) and sum(c['groupState']=='shared' for c in groups)==reference['sharedGroups'] and sum(c['groupState']=='uncertain' for c in groups)==reference['uncertainGroups'] and sum(len(c['rows']) for c in groups)==reference['heldPositions'],'group counts mismatch')
 for id,c in cells.items():
  if id not in used:group_cards.append(card(id,'residual',[id]))
 # The merged list includes all physical slots, including cells with no findings.
 flat=[m for c in group_cards for m in c['members']];require(len(flat)==len(set(flat))==len(cells) and set(flat)==ids,'unaccounted physical slots')
 all_indexes=[i for c in group_cards for i in c['rawIndexes']];require(sorted(all_indexes)==list(range(len(raw))),'raw finding lost or duplicated across cards')
 for ev in events.values():
  ev['owners']=sorted(set(ev['owners']));ev['projectedCount']=len(ev['rawIndexes'])
 all_events=list(events.values());all_items=[j for e in all_events for j in e['rawIndexes']];require(sorted(all_items)==list(range(len(raw))),'raw event not preserved')
 group_cards.sort(key=lambda c:(int(c['priority'][1:]),not bool(c['originalAutoCutUnflagged']),not bool(c['frameqaNoHuman']),-int(rc.get(c['referenceID'],{}).get('missingPixels',0)),*c['position'],c['cardID']))
 pri=collections.Counter(c['priority'] for c in group_cards)
 totals=dict(physicalPositions=len(cells),frameqaRawFindings=len(raw),frameqaDeclaredHumanFindings=frame['summary']['reviewFindings'],frameqaDeclaredHumanPositions=len(originalHuman),referenceCards=len(r_cards),referencePositions=len(used),baselineCombinedAllCards=len(cells)+len(r_cards),baselineCombinedHumanCards=len(originalHuman)+len(r_cards),mergedAllCards=len(group_cards),mergedPrimaryCards=sum(c['priority']!='P3' for c in group_cards),priorityCounts=dict(sorted(pri.items())),globalUniqueEvents=len(all_events),globalRequiredEvents=sum(e['required'] for e in all_events),globalProtectiveEvents=sum(not e['required'] for e in all_events),rawRequiredFindings=sum(req(f) for f in raw),clippedLockedConflicts=sum(c['kind']=='clipped' and c['locked'] for c in group_cards),sourceSharedRaw=sum(f['type']=='source-shared' for f in raw),sourceSharedEvents=sum(e['type']=='source-shared' for e in all_events),admissions=0)
 return {'schema':'jizi.priority-review.v1','sourceSHA':source['imageSHA256'],'counts':totals,'cards':group_cards,'events':all_events,'findings':raw}
