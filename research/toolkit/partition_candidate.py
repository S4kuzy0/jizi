"""An optional drop-in replacement for AutoCut 0.4.3's partition for valid CPU input.
Keep upstream smooth() or use this equivalent helper. No image, classification, approval, or CAS writes.
Nothing installed. First benchmark against the pinned unmodified original; default remains original.
"""
import numpy as np

def smooth(x,k):
    return np.convolve(x,np.ones(max(1,k))/max(1,k),'same')

def partition(profile, n, scale=1.0, limits=(.31,1.85)):
    L=len(profile)
    if n<1 or n>min(250,L//3): raise ValueError("impossible text count for band")
    if n==1:return [0,L]
    pitch=L/n; k=max(1,round(pitch*.028)); p=smooth(profile,k)
    step=max(1,round(pitch/110)); grid=np.unique(np.r_[np.arange(0,L,step),L]).astype(int)
    dp=np.full(len(grid),np.inf);dp[0]=0.;prev=[]
    norm=max(.008,float(np.quantile(p,.8)))
    # These bounds depend only on the grid and pitch, not the DP stage.
    lows=np.searchsorted(grid,grid-limits[1]*pitch)
    highs=np.searchsorted(grid,grid-limits[0]*pitch,side='right')
    for i in range(1,n+1):
        nxt=np.full(len(grid),np.inf);ids=np.full(len(grid),-1,int)
        cand=np.array([len(grid)-1],int) if i==n else np.flatnonzero((grid>=max(1,(i-1.05)*pitch))&(grid<=min(L-1,(i+1.05)*pitch)))
        for off in range(0,len(cand),32):
            j=cand[off:off+32]
            sizes=highs[j]-lows[j]; valid=sizes>0
            if not np.any(valid):continue
            j=j[valid];sizes=sizes[valid]
            offidx=np.arange(int(sizes.max()))[None,:]
            # Invalid right padding is assigned +inf; never influences finite minima.
            z=np.minimum(lows[j,None]+offidx,len(grid)-1)
            costs=dp[z]+scale*.23*((grid[j,None]-grid[z])/pitch-1)**2
            costs[offidx>=sizes[:,None]]=np.inf
            m=costs.argmin(axis=1) # leftmost argmin exactly as the original scalar row
            rows=np.arange(len(j));v=costs[rows,m]; valid=np.isfinite(v)
            if np.any(valid):
                dest=j[valid]
                # Use original scalar penalty to preserve tie behaviour across numpy/libm versions.
                pen=0. if i==n else np.array([(p[t]/norm)**.85+.02*((t-i*pitch)/pitch)**2 for t in grid[dest]])
                nxt[dest]=v[valid]+pen
                ids[dest]=z[rows,m][valid]
        dp=nxt;prev.append(ids)
    j=len(grid)-1
    if not np.isfinite(dp[j]):raise ValueError("no feasible seams")
    out=[L]
    for a in reversed(prev):j=int(a[j]);out.append(int(grid[j]))
    return out[::-1]
