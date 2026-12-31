"""Detect long low-ink bands from a native-ink column. Returns review proposals only, never moves source pixels."""
import numpy as np
from autocut import smooth,partition,range_active
from vendor_open_guji.profiles import _row_runs

def propose(profile,n):
 p=np.asarray(profile,dtype=float);h=len(p);lo,hi=range_active(p,.11);g=p[lo:hi];pitch=len(g)/n
 raw=[lo+x for x in partition(g,n)]
 cut=max(.008,np.percentile(g,85)*.085)
 quiet=smooth(g,max(3,round(.035*pitch)))<cut
 gaps=[(a,b+1) for a,b in _row_runs(quiet,0) if b-a+1>=.72*pitch]
 if not gaps:return {'baseline':raw,'proposed':raw,'gaps':[]}
 # large blank spanning the body is genuine paper evidence, not a full character.
 # compress blank *in search space only*; preserve entire original region when mapping back.
 indices=list(range(len(g))); keep=np.ones(len(g),bool)
 for a,b in gaps:
  need=max(3,int(.10*pitch))
  if b-a>need:
   keep[a:b]=False;keep[np.linspace(a,b-1,need).round().astype(int)]=True
 ind=np.flatnonzero(keep); bnew=[0]+[int(ind[k]) for k in partition(g[ind],n)[1:-1]]+[len(g)]
 # A cut that landed in blank gets centered in the full blank, not through an adjacent stroke.
 for k in range(1,n):
  for a,b in gaps:
   if a<=bnew[k]<=b:bnew[k]=(a+b)//2
 return {'baseline':raw,'proposed':[lo+b for b in bnew],'gaps':[(lo+a,lo+b) for a,b in gaps]}
