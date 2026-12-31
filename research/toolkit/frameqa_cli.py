"""FrameQA isolated CLI. No production writes, no ground truth access."""
from __future__ import annotations
import argparse,json,sys
from pathlib import Path
from frameqa_core import analyze_case,rollback,atomic_json,file_hash
from frameqa_review import generate_review,safe_out
from frameqa_approved import stage_reviewed

def existing_output(output):
    od=safe_out(output)
    for name in ("result.json","patch-manifest.json"):
        if not (od/name).is_file():raise ValueError("Not a FrameQA candidate output")
    result=json.loads((od/"result.json").read_text("utf8"))
    manifest=json.loads((od/"patch-manifest.json").read_text("utf8"))
    if result.get("candidateOnly") is not True or result.get("schema")!="jizi-frameqa-result-v1":
        raise ValueError("Not an exact isolated FrameQA result")
    if manifest.get("candidateOnly") is not True or manifest.get("inputSHA256")!=result.get("inputSHA256") or manifest.get("patches")!=result.get("patches"):
        raise ValueError("Patch/result identity mismatch")
    return od,result

def explicit_input(p):
    ip=Path(p).resolve()
    if ip.name!="input.json" or not ip.is_file():raise ValueError("Specify an existing input.json")
    return ip

def main(argv=None):
    parser=argparse.ArgumentParser(prog="frameqa_cli",description="Native-pixel review and isolated reversible expansion candidates")
    sub=parser.add_subparsers(dest="cmd",required=True)
    sc=sub.add_parser("scan",help="Review input; --auto writes ONLY isolated candidate + backup")
    sc.add_argument("input");sc.add_argument("--out",required=True);sc.add_argument("--auto",action="store_true")
    sc.add_argument("--config",help="Optional JSON config overrides (documented core thresholds)")
    rp=sub.add_parser("report",help="Build offline source evidence review HTML")
    rp.add_argument("output");rp.add_argument("--input",help="Required for direct core outputs without CLI receipt")
    rb=sub.add_parser("rollback",help="Verify old/new SHA and write old masks to isolated rollback evidence")
    rb.add_argument("output")
    ap=sub.add_parser("stage-reviewed",help="Verify exported review and stage explicitly accepted local candidate only")
    ap.add_argument("output");ap.add_argument("--input",required=True);ap.add_argument("--decisions",required=True);ap.add_argument("--out",required=True)
    a=parser.parse_args(argv)
    try:
        if a.cmd=="scan":
            ip=explicit_input(a.input);out=safe_out(a.out)
            if out==ip.parent or out in ip.parents:raise ValueError("Output must be separate from original input directory")
            cfg=None
            if a.config:
                q=Path(a.config).resolve()
                if q.name=="truth.json":raise ValueError("ground truth cannot be input/config")
                cfg=json.loads(q.read_text("utf8"))
            r=analyze_case(ip,out,config=cfg,apply_auto=a.auto)
            atomic_json(out/"cli-receipt.json",{"schema":"jizi-frameqa-cli-v1","inputPath":str(ip),"inputSHA256":file_hash(ip),"resultSHA256":file_hash(out/"result.json"),"candidateOnly":True,"autoCandidateEnabled":a.auto})
            print(json.dumps({"output":str(out),"summary":r["summary"],"mode":r.get("analysisMode"),"autoCandidateEnabled":a.auto},ensure_ascii=False))
        elif a.cmd=="report":
            od,r=existing_output(a.output)
            if a.input:ip=explicit_input(a.input)
            else:
                q=od/"cli-receipt.json"
                if not q.is_file():raise ValueError("Direct-core result: supply --input PATH/input.json")
                rec=json.loads(q.read_text("utf8"))
                if rec.get("resultSHA256")!=file_hash(od/"result.json"):raise ValueError("CLI receipt result SHA mismatch")
                ip=explicit_input(rec["inputPath"])
            if file_hash(ip)!=r["inputSHA256"]:raise ValueError("Input changed since original scan")
            result=generate_review(ip,od)
            print(json.dumps({"html":str(result),"candidateOnly":True},ensure_ascii=False))
        elif a.cmd=="stage-reviewed":
            od,r=existing_output(a.output);ip=explicit_input(a.input);result=stage_reviewed(od,ip,a.decisions,a.out)
            print(json.dumps({"approvedReceipt":str(result),"productionWrites":False},ensure_ascii=False))
        else:
            od,r=existing_output(a.output)
            result=rollback(od)
            print(json.dumps({"restored":len(result),"output":str(od/"rollback"),"originalsChanged":False},ensure_ascii=False))
        return 0
    except (ValueError,KeyError,OSError,TypeError) as e:
        print(f"FrameQA refused: {e}",file=sys.stderr);return 2

if __name__=="__main__":raise SystemExit(main())
