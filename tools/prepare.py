"""Verify local source files and unpack them into a new working directory."""
import argparse
import hashlib
import json
import shutil
from pathlib import Path
from zipfile import ZipFile

# For edition-specific coordinates only accept the plates used for annotation.
# Values for PDF files give the 1-based pages used in the character index.
SOURCES = [
    ("NPM-故書000081_元趙孟頫書前後赤壁賦_卷.pdf",
     "AEE02914116A2AA5C3654B9553D6C3C2EA50B02EA61F7B3FF7775C971CA3D5DD", "zhao", 1, 13),
    ("NPM-故書000615_元趙孟頫行草書千字文_冊.pdf",
     "1D29955E0E5FD5C526600F1027645E48F43A732E4B081CA0EEACADAE9AD14577", "qian", 1, 12),
    ("NPM-故書000412_元趙孟頫自書詩帖_卷.pdf",
     "DFF413896ADF817DABCEAF5434DE6BCBFF4AE7D8BEF2C6C72D18936E94EB6FDB", "shi", 5, 8),
    ("NPM-故書000253_元趙孟頫趙氏一門法書_冊.pdf",
     "9693569188DAE6586F3733C5A7C8C3C22CC4E3B07302AE9C8189E029FD57168C", "letters", 3, 12),
    ("NPM-故書000071_宋米芾蜀素帖_卷.pdf",
     "57DE5DE5CFD485C6DAC7E8F28957D54240D72584F7EA0E37B9F40CDD4D547D6A", "shusu", 3, 9),
    ("NPM-故書000622_元趙孟頫摹黃庭經並寫羲之換鵝圖_冊.pdf",
     "27D96AEACF52583D7D7299A589FE2B7AA7C63B2B9F029DEA103CBA2CBA78212E", "ting", 2, 5),
    ("NPM-故書000161_元趙雍草書千文_冊.pdf",
     "003C2E0ED305A05A5F8A699BB2DB61EBC034765FC8447549B4D9ECA860ABD0CB", "yong", 1, 8),
    ("NPM-贈書000205_清何紹基臨西狹頌_冊.pdf",
     "A3C94B02AF39247332D1A9092CF480F329602F29BA7170A9B76AACC94DD5C443", "xi", 1, 21),
    ("NPM-贈書000417_清何紹基隸書七言聯_軸.pdf",
     "B26A370656AA7D02459B23D254338B9782180CA5B5CC15D938B89981ECF0C548", "lian", 1, 1),
    ("趙孟頫洛神賦.jpg",
     "97001D0DC8C13A332253BD83244C2D11056A9F4D3D88F0177739282F8903D27C", None, 0, 0),
    ("神龍蘭亭序全.JPG",
     "534F9B912F0A1B25FFF9A125696B74D62E1090C6185F5F04748850187ADAA7CC", None, 0, 0),
]
ADDITIONS = json.loads(Path(__file__).with_name("works.json").read_text(encoding="utf-8"))
STYLES = ("data.zip", "BDA7ED6E67CE32074A7FE5B1B8F2243CA79DD7BB51CE2D74FACA0D7C358C95F2")
GROUPS = [row[3] for row in json.loads(
    (Path(__file__).resolve().parent.parent / "src" / "collections.json").read_text(encoding="utf-8")
)]


def verify(name, digest):
    with name.open("rb") as stream:
        actual = hashlib.file_digest(stream, "sha256").hexdigest().upper()
    if actual != digest:
        raise ValueError(f"{name.name} 图版校验不符，请核对版本和文件名")
    print("已核对", name.name)


def styles(source, dest):
    with ZipFile(source) as archive:
        folder = "calligraphy-community-f098221767ccf46a56dfde325c60563de1f11f1d/"
        index = json.loads(archive.read(folder + "index.json"))
        (dest / "LICENSE.txt").write_bytes(archive.read(folder + "LICENSE"))
        out = dest / "gif"
        out.mkdir()
        entries = []
        for char, groups in index.items():
            for i, group in enumerate(GROUPS):
                for name in groups.get(group, [])[:2]:
                    ident = name.split(".")[0]
                    if not name.lower().endswith("gif") or not ident.isdecimal():
                        continue
                    data = archive.read(f"{folder}{group}/{char}/{name}")
                    (out / f"{ident}.gif").write_bytes(data)
                    entries.append([char, i, ident])
        (dest / "fallback.json").write_text(
            json.dumps(entries, ensure_ascii=False), encoding="utf-8"
        )


def main():
    import pypdf
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("originals", type=Path)
    parser.add_argument("workdir", type=Path)
    parser.add_argument("--works", action="store_true", help="只取原帖")
    args = parser.parse_args()
    for name, digest, *_ in SOURCES:
        verify(args.originals / name, digest)
    verified = {row[0]: row[1] for row in SOURCES}
    for work in ADDITIONS:
        name, digest = work["filename"], work["sha256"]
        if name not in verified:
            verify(args.originals / name, digest)
            verified[name] = digest
        if verified[name] != digest:
            raise ValueError(f"{name} 同一图版有冲突的版本号")
    if not args.works:
        verify(args.originals / STYLES[0], STYLES[1])
    dest = args.workdir
    dest.mkdir(parents=True, exist_ok=False)
    for name, _, target, first, last in SOURCES:
        path = args.originals / name
        if not target:
            shutil.copyfile(path, dest / name)
            continue
        pdf = pypdf.PdfReader(path)
        (dest / target).mkdir()
        for page in range(first - 1, last):
            if target == "letters" and page + 1 not in (3, 9, 11, 12):
                continue
            data = pdf.pages[page].images[0].data
            (dest / target / f"{page}.jpg").write_bytes(data)
    for work in ADDITIONS:
        folder = dest / work["key"]
        folder.mkdir()
        pdf = pypdf.PdfReader(args.originals / work["filename"])
        for page in work["pages"]:
            i = page["page"] - 1
            (folder / f"{i}.jpg").write_bytes(pdf.pages[i].images[0].data)
    if not args.works:
        styles(args.originals / STYLES[0], dest)


if __name__ == "__main__":
    main()
