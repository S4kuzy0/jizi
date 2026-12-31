"""Offline review renderer for measured native-frame QA evidence."""
from __future__ import annotations
import html,json,re,os,hashlib
from pathlib import Path
from collections import defaultdict
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from frameqa_core import box,join,expand,intersect,slices,contains,load_alpha,h,file_hash,resolve,atomic_json

from research_paths import frameqa_path, review_font
def E(v):return html.escape(str(v),quote=True)
def safe_out(p):return frameqa_path(p)
def font(sz):return review_font(sz)
def uri(p):return Path(p).resolve().as_uri()
def draw_box(draw,b,roi,color,width=1,label=None):
    b=intersect(b,roi)
    if not b:return
    x,y,X,Y=b; ox,oy=roi[:2]
    draw.rectangle((x-ox,y-oy,X-ox-1,Y-oy-1),outline=color,width=width)
    if label:
        draw.text((x-ox+1,max(0,y-oy-11)),label,fill=color,font=font(10),stroke_width=1,stroke_fill="#111")
def bounded_image(im,maxdim=660):
    # Keep exact native pixels for small crops. For huge crops, image display
    # is scaled only; coordinate labels and original data remain available.
    if max(im.size)>maxdim:
        im=im.copy();im.thumbnail((maxdim,maxdim),Image.Resampling.NEAREST)
    return im
def write_png(p,im):
    im.save(p,format="PNG")
def get_old(cell,base):
    if not cell.get("maskPath"):return None,None
    reg=box(cell["maskRegion"])
    return load_alpha(resolve(base,cell["maskPath"]),reg,cell["maskSHA256"]),reg

def generate_review(input_path,output_dir):
    od=safe_out(output_dir);ip=Path(input_path).resolve()
    if ip.name!="input.json":raise ValueError("review must read explicit input.json only")
    inp=json.loads(ip.read_text("utf8"));r=json.loads((od/"result.json").read_text("utf8"))
    if r.get("inputSHA256")!=file_hash(ip) or r.get("caseId")!=inp.get("caseId"):raise ValueError("input/result identity mismatch")
    if r.get("candidateOnly") is not True:raise ValueError("not an isolated FrameQA result")
    manifest=json.loads((od/"patch-manifest.json").read_text("utf8"))
    if manifest.get("candidateOnly") is not True or manifest.get("inputSHA256")!=r["inputSHA256"] or manifest.get("patches")!=r.get("patches"):
        raise ValueError("patch manifest/result mismatch")
    par=ip.parent;s=inp["source"];impath=resolve(par,s["imagePath"])
    if file_hash(impath).lower()!=str(s["imageSHA256"]).lower():raise ValueError("native image changed")
    src=Image.open(impath)
    if list(src.size)!=s["imageSize"]:raise ValueError("source image size changed")
    sr=box(s["alphaRegion"]);alpha=None
    if s.get("alphaPath"):
        alpha=load_alpha(resolve(par,s["alphaPath"]),sr,s["alphaSHA256"])
    rv=od/"review"
    if rv.exists():raise FileExistsError("review folder already exists; preserve previous review")
    rv.mkdir();assets=rv/"assets";assets.mkdir()
    by=defaultdict(list)
    for f in r["findings"]:by[f["id"]].append(f)
    cells={c["id"]:c for c in inp["cells"]}
    original_order=list(cells)
    patchmap={p["id"]:p for p in r["patches"]}
    if any(k not in cells for k in by) or any(k not in cells for k in patchmap):raise ValueError("unknown stable ID")
    types=sorted({f["type"] for f in r["findings"]});actions=sorted({f["action"] for f in r["findings"]})
    confs=sorted({f["confidence"] for f in r["findings"]})
    blocks=[];rendered=[];source_box=(0,0,*src.size)
    for ix,ident in enumerate(original_order):
        if ident not in by:continue
        c=cells[ident];finds=by[ident];patch=patchmap.get(ident)
        old,oreg=get_old(c,par);bounds=oreg or box(c["sourceBox"])
        after=None;nreg=None
        if patch and patch.get("applied"):
            candidate=resolve(od,patch["candidatePath"]);backup=resolve(od,patch["oldCopy"])
            if od not in candidate.parents or od not in backup.parents:raise ValueError("candidate path escape")
            nreg=box(patch["newRegion"]);after=load_alpha(candidate,nreg,patch["newMaskSHA256"])
            oldcopy=load_alpha(backup,box(patch["oldRegion"]),patch["oldMaskSHA256"])
            if old is None or not np.array_equal(oldcopy,old) or tuple(patch["oldRegion"])!=oreg:raise ValueError("old backup mismatch")
            if alpha is None or np.any((after>0)&(after!=alpha[slices(nreg,sr)])):raise ValueError("candidate no longer exact source alpha")
            bounds=join(bounds,nreg)
        for f in finds:
            q=f.get("sourceBox")
            if q:bounds=join(bounds,box(q))
        # Avoid accidentally rasterizing a gigantic whole-page crop per finding.
        # A remote sourceBox gets disclosed numerically and via original hyperlink.
        basebox=oreg or box(c["sourceBox"]);candidate_bounds=bounds
        max_extent=max(basebox[2]-basebox[0],basebox[3]-basebox[1])
        limit=max(400,5*max_extent)
        clipped_context=False
        if max(bounds[2]-bounds[0],bounds[3]-bounds[1])>limit:
            bounds=join(basebox,nreg) if nreg is not None else basebox
            clipped_context=True
        roi=expand(bounds,max(12,int(max_extent*.20)),source_box)
        raw=src.crop(roi).convert("RGB");ann=raw.copy();d=ImageDraw.Draw(ann)
        if oreg:draw_box(d,oreg,roi,"#ff364c",2,"old")
        if nreg:draw_box(d,nreg,roi,"#31f2a2",2,"candidate")
        for oc in inp["cells"]:
            if oc["id"]==ident:continue
            b=oc.get("sourceBox") or oc.get("maskRegion")
            if b and intersect(box(b),roi):
                draw_box(d,box(b),roi,"#4cc9f0",1,str(oc["id"]))
        for f in finds:
            q=f.get("sourceBox")
            if q:draw_box(d,box(q),roi,"#ffca3a",1,str(f["type"]))
        stem=f"{ix+1:05d}-{re.sub(r'[^A-Za-z0-9_.-]','_',ident)[:70]}"
        files={}
        for k,img in [("native",raw),("annotated",ann)]:
            name=f"{stem}-{k}.png";write_png(assets/name,bounded_image(img));files[k]=name
        if old is not None:
            name=f"{stem}-old.png";write_png(assets/name,bounded_image(Image.fromarray(255-old,"L")));files["old"]=name
        if after is not None:
            name=f"{stem}-candidate.png";write_png(assets/name,bounded_image(Image.fromarray(255-after,"L")));files["candidate"]=name
            before=np.zeros(after.shape,np.uint8);before[slices(oreg,nreg)]=old
            added=(after>0)&(before==0);removed=(before>0)&(after==0);changed=(before>0)&(after>0)&(before!=after)
            if np.count_nonzero(added)!=patch["addedPixels"] or np.count_nonzero(removed)!=patch["removedPixels"] or np.any(changed):
                raise ValueError("actual before/after diff mismatch")
            diff=np.repeat((255-after)[:,:,None],3,2)
            diff[added]=[20,150,72];diff[removed]=[220,40,50];diff[changed]=[245,165,20]
            name=f"{stem}-diff.png";write_png(assets/name,bounded_image(Image.fromarray(diff,"RGB")));files["diff"]=name
        # Diagnostic/source alpha can be viewed, never shown as after candidate.
        if alpha is not None:
            ar=intersect(roi,sr)
            if ar:
                name=f"{stem}-source-alpha.png";write_png(assets/name,bounded_image(Image.fromarray(255-alpha[slices(ar,sr)],"L")));files["sourceAlpha"]=name
        tags={"types":" ".join(sorted({f["type"] for f in finds})),"actions":" ".join(sorted({f["action"] for f in finds})),
              "confs":" ".join(sorted({f["confidence"] for f in finds})),
              "search":" ".join([ident,str(c.get("reading","")),str(c.get("row","")),str(c.get("column",""))]+[f["reason"] for f in finds])}
        status="自动生成可逆候选（整字未验收）" if after is not None else "仅待审／未生成修复候选"
        if after is not None and patch.get("wholeGlyphStatus")=="partial-candidate-review-required":
            status="局部补墨候选 · 同字仍有待审问题"
        if c.get("held") or c.get("analysisOnly") or inp["source"].get("sourceExact") is not True:
            status="不可自动修改：仅原始证据／诊断"
        image_titles={"native":"原DCT局部（无叠框）","annotated":"原DCT叠框","old":"现有原掩膜","candidate":"实际自动候选","diff":"差分：绿=新增原墨，红=删除，橙=变值","sourceAlpha":"全源测量alpha（非最终字）"}
        pictures="".join(f'<figure><a href="assets/{E(name)}" target="_blank"><img loading="lazy" src="assets/{E(name)}" alt="{E(image_titles[k])}"></a><figcaption>{E(image_titles[k])}</figcaption></figure>' for k,name in files.items())
        ff=[]
        for f in finds:
            ev=f.get("pixelEvidence",{})
            ff.append(f'<li><strong>{E(f["type"])} · {E(f["risk"])} · {E(f["confidence"])} · {E(f["action"])}</strong><p>{E(f["reason"])}</p><p>真实源框 {E(f.get("sourceBox"))}；连通分量 {E(f.get("componentIds"))}；测量像素 {E(ev.get("area"))}；{"需人工" if f.get("needsHuman") else "已生成候选，未发布"}</p><details><summary>原坐标与哈希证据</summary><pre>{E(json.dumps(ev,ensure_ascii=False,indent=2))}</pre></details></li>')
        ptext=f'<p>新增真实alpha像素：{patch["addedPixels"]}；移除：{patch["removedPixels"]}；旧SHA <code>{E(patch["oldMaskSHA256"])}</code>；新SHA <code>{E(patch["newMaskSHA256"])}</code></p>' if after is not None else '<p>没有真实前后候选，不展示模拟修复。</p>'
        if after is not None:
            ptext+=f'<p>整字通过：否（工具未认证）。同字未消解风险 {len(patch.get("unresolvedSameGlyphFindings",[]))} 项；只允许接受局部补墨候选，不表示该字已完整。</p>'
        options_review='<option value="">待处理</option>'
        if after is not None: options_review+='<option value="approve-local">接受此次局部候选（不确认整字）</option><option value="reject">拒绝此次候选</option>'
        options_review+='<option value="needs-human">需进一步人工核对</option><option value="reviewed-no-change">已审、保持原样</option>'
        decision=f'<div class="decision"><label>人工决策 <select class="decision-select">{options_review}</select></label><input class="review-note" placeholder="人工备注（可选）" maxlength="600"></div>'
        cliptxt=f'<p>全证据范围 {E(candidate_bounds)} 过大，局部缩小至 {E(roi)}；请点击原图查看完整范围。</p>' if clipped_context else ""
        actual_meta={"id":ident,"oldMaskSHA256":c.get("maskSHA256"),"candidateMaskSHA256":patch.get("newMaskSHA256") if after is not None else None,"candidateStatus":patch.get("wholeGlyphStatus") if after is not None else None}
        block=f'<article data-review="{E(json.dumps(actual_meta,ensure_ascii=False,separators=(",",":")))}" data-types="{E(tags["types"])}" data-actions="{E(tags["actions"])}" data-confs="{E(tags["confs"])}" data-search="{E(tags["search"])}"><header><h2>{E(c.get("reading",""))} <code>{E(ident)}</code></h2><b>{E(status)}</b></header><p>列 {E(c.get("column"))} / 位 {E(c.get("row"))}；原坐标 {E(roi)}；原页 <a href="{E(uri(impath))}" target="_blank">打开原DCT图</a></p>{cliptxt}<div class="legend">框色：红旧框、绿自动候选框、蓝邻位、黄待审源证据。</div><div class="figs">{pictures}</div>{ptext}{decision}<ul>{"".join(ff)}</ul></article>'
        blocks.append(block);rendered.append({"id":ident,"assets":files,"nativeROI":list(roi),"actualCandidate":after is not None})
    src.close()
    options=lambda vals:"".join(f'<option value="{E(v)}">{E(v)}</option>' for v in vals)
    title=f'原图切框核验 · {inp.get("workName",inp["caseId"])}'
    decision_meta=json.dumps({"schema":"jizi-frameqa-human-decisions-v1","caseId":r["caseId"],"inputSHA256":r["inputSHA256"],"resultSHA256":file_hash(od/"result.json"),"patchManifestSHA256":file_hash(od/"patch-manifest.json"),"sourceImageSHA256":s["imageSHA256"],"candidateOnly":True},ensure_ascii=True,separators=(",",":")).replace("<","\u003c")
    page=f'''<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{E(title)}</title><style>
:root{{--ink:#261e17;--paper:#f8f3e9;--line:#d5c8b7;--accent:#884726}}*{{box-sizing:border-box}}body{{font:15px/1.65 system-ui,"Microsoft YaHei",sans-serif;color:var(--ink);background:var(--paper);margin:0}}main{{max-width:1280px;margin:auto;padding:22px}}h1{{font-size:28px;margin:0}}h2{{font-size:20px;margin:0}}.toolbar{{position:sticky;top:0;z-index:2;background:#fcfaf4;padding:12px;border:1px solid var(--line);display:flex;gap:8px;flex-wrap:wrap}}input,select,button{{padding:8px;border:1px solid #ab9f90;border-radius:5px;background:white;font:inherit}}article{{margin:15px 0;background:#fffefa;border:1px solid var(--line);border-radius:8px;padding:15px}}article[hidden]{{display:none}}.decision{{display:flex;gap:8px;flex-wrap:wrap;padding:8px;background:#f1ece2;border:1px solid var(--line);border-radius:6px;margin:8px 0}}button{{cursor:pointer;color:var(--accent);font-weight:bold}}.review-note{{flex:1;min-width:180px}}header{{display:flex;align-items:center;justify-content:space-between;gap:10px}}header b{{color:var(--accent)}}.figs{{display:flex;gap:8px;flex-wrap:wrap;align-items:flex-start}}figure{{margin:0;padding:7px;border:1px solid var(--line);max-width:100%;min-width:90px;background:#fff}}figure img{{max-width:240px;max-height:300px;object-fit:contain;image-rendering:auto}}figcaption{{font-size:12px;color:#604d3d}}pre,code{{overflow-wrap:anywhere;white-space:pre-wrap;font-size:12px}}p{{margin:6px 0}}a{{color:#986040}}.legend{{font-size:12px;color:#594d3f}}li{{margin:8px 0}}@media(max-width:600px){{main{{padding:8px}}figure img{{max-width:150px}}}}
</style></head><body><main><h1>{E(title)}</h1><p>病例 {E(r["caseId"])} · 算法 {E(r.get("algorithmVersion"))} · 分析模式 {E(r.get("analysisMode"))} · 原图SHA <code>{E(s["imageSHA256"])}</code></p><p>自动候选仅隔离保存；本页不执行生产修改。原图坐标为半开XYXY；局部高清原像可点击查看，缩放仅显示。</p><p>统计：{E(json.dumps(r.get("summary"),ensure_ascii=False))}</p><p>全局自动限制：{E("; ".join(r.get("globalAutoBlocks",[])) or "无")}</p><p>仅源问题的诊断结果与实际修复严格区分。接受只表示确认本次局部补墨，不等于整字合格。人工决策先保存在本页，导出JSON后另行隔离核验，不写正式库。</p><div class="toolbar"><input id="q" placeholder="搜字 / ID / 理由"><select id="type"><option value="">全部问题</option>{options(types)}</select><select id="action"><option value="">全部动作</option>{options(actions)}</select><select id="conf"><option value="">全部置信</option>{options(confs)}</select><span id="count"></span><span id="review-count"></span><button type="button" id="export-decisions">导出人工审核记录（JSON）</button></div><div id="items">{"".join(blocks) or '<p>无异常发现（仅限现有检测范围，不证明字形全正确）。</p>'}</div></main><script>
const controls=[...document.querySelectorAll('.toolbar input,.toolbar select')], articles=[...document.querySelectorAll('article')];
const decisionMeta={decision_meta};const reviewKey='frameqa-review:'+decisionMeta.resultSHA256;
function collectDecisions(){{return {{...decisionMeta,decisions:articles.map(el=>{{let m=JSON.parse(el.dataset.review);return {{...m,decision:el.querySelector('.decision-select').value,note:el.querySelector('.review-note').value}};}}).filter(x=>x.decision)}};}}
function saveDecisions(){{let d=collectDecisions();document.getElementById('review-count').textContent=d.decisions.length+' / '+articles.length+' 已决定';try{{localStorage.setItem(reviewKey,JSON.stringify(d));}}catch(e){{}}}}
try{{let saved=JSON.parse(localStorage.getItem(reviewKey)||'null');if(saved&&saved.resultSHA256===decisionMeta.resultSHA256){{let by=new Map(saved.decisions.map(x=>[x.id,x]));for(let el of articles){{let m=JSON.parse(el.dataset.review),v=by.get(m.id);if(v&&v.oldMaskSHA256===m.oldMaskSHA256&&v.candidateMaskSHA256===m.candidateMaskSHA256){{el.querySelector('.decision-select').value=v.decision;el.querySelector('.review-note').value=v.note||'';}}}}}}}}catch(e){{}}
for(let el of articles){{el.querySelector('.decision-select').addEventListener('change',saveDecisions);el.querySelector('.review-note').addEventListener('input',saveDecisions);}}saveDecisions();
document.getElementById('export-decisions').addEventListener('click',()=>{{let d=collectDecisions();let v=new Blob([JSON.stringify(d,null,2)],{{type:'application/json'}});let u=URL.createObjectURL(v);let a=document.createElement('a');a.href=u;a.download='FrameQA-审核-'+decisionMeta.caseId.replace(/[^a-zA-Z0-9_.-]/g,'_')+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}});
function apply(){{let q=document.getElementById('q').value.toLowerCase(),t=document.getElementById('type').value,a=document.getElementById('action').value,c=document.getElementById('conf').value,n=0;for(const el of articles){{let ok=el.dataset.search.toLowerCase().includes(q)&&(!t||el.dataset.types.split(' ').includes(t))&&(!a||el.dataset.actions.split(' ').includes(a))&&(!c||el.dataset.confs.split(' ').includes(c));el.hidden=!ok;if(ok)n++;}}document.getElementById('count').textContent=n+' / '+articles.length+' 字位';}}controls.forEach(x=>x.addEventListener('input',apply));apply();</script></body></html>'''
    temp=rv/"index.html.tmp";temp.write_text(page,"utf8");os.replace(temp,rv/"index.html")
    atomic_json(rv/"review-receipt.json",{"schema":"jizi-frameqa-review-v1","caseId":r["caseId"],"inputSHA256":r["inputSHA256"],"resultSHA256":file_hash(od/"result.json"),
                 "renderedCells":rendered,"originalsChanged":False,"html":"index.html"})
    return rv/"index.html"
