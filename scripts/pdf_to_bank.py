"""把教師資格考試的「考題 PDF」和「參考答案 PDF」轉成題庫 JSON 草稿（只取選擇題）。

產生的 JSON 會有題目、選項、答案，但 domain / topic / explanation 是空的，
需要再自己補上（或請 AI 幫忙補）。格式說明見 docs/題庫格式.md。

需要：pip install pdfplumber

用法：
    python scripts/pdf_to_bank.py \
        --questions "pdf/115/115年度教育理念與實務考題.pdf" \
        --answers   "pdf/115/115年度教育理念與實務參考答案.pdf" \
        --year 115 --subject 教育理念與實務 --id 115-philosophy \
        --out src/banks/115-philosophy.json
"""
import argparse
import json
import re
import sys

import pdfplumber

CJK = r"[⺀-鿿　-〿＀-￯]"
NOISE = re.compile(r"^(\d+|[▽△]|試題至此為止)$")
SUBITEM = re.compile(r"^[甲乙丙丁戊己]、")
# 新制「閱讀下文後，回答 21-23 題」；舊制「27-28 為題組」
PASSAGE_HEAD = re.compile(r"^(?:閱讀下文後，回答\s*)?(\d+)\s*[-－~～]\s*(\d+)\s*(?:題|為題組)")
# 新制「第壹部分、選擇題（占 50 分）」；舊制「一、選擇題每題 2 分……」
SECTION_START = re.compile(r"^(第壹部分、|[一壹]、)?\s*選擇題")
SECTION_END = re.compile(r"^((第[貳參]部分、|[二三貳參]、)\s*(非選擇題|綜合題|寫作|問答題|簡答題|作文)|(非選擇題|綜合題|寫作|問答題)\s*[（(])")
OPTION_MARK = re.compile(r"\(([A-E])([「『“]?)\)")  # PDF 偶爾把引號排進括號裡，如 (C「)


def clean(text):
    text = re.sub(r"[\uE000-\uF8FF]", "", text)  # PDF 私有區字元（多半是裝飾符號）
    text = re.sub(rf"(?<={CJK}) +(?={CJK})", "", text)
    text = re.sub(rf"(?<={CJK}) +(?=[(（])|(?<=[)）]) +(?={CJK})", "", text)
    return text.strip()


def read_lines(path):
    """回傳 [(文字, (頁碼, 行首 x 座標))]，行首位置用來判斷文章段落的縮排。"""
    out = []
    with pdfplumber.open(path) as pdf:
        for pno, page in enumerate(pdf.pages):
            for l in page.extract_text_lines(x_tolerance=1.5) or []:
                t = l["text"].strip()
                if t and not NOISE.match(t):
                    out.append((t, (pno, l["x0"])))
    return out


def join(lines, keep_breaks=False):
    """把 PDF 換行接回去；英文單字之間補空格；甲乙丙丁小項保留換行。"""
    text = ""
    for t in lines:
        if not text:
            text = t
        elif keep_breaks and SUBITEM.match(t):
            text += "\n" + t
        elif re.search(r"[A-Za-z,.]$", text) and re.match(r"[A-Za-z]", t):
            text += " " + t
        else:
            text += t
    return clean(text)


def parse_answers(path):
    with pdfplumber.open(path) as pdf:
        text = "\n".join(p.extract_text() or "" for p in pdf.pages)
    nums, answers = [], {}
    for line in text.splitlines():
        parts = line.split()
        if parts and parts[0] == "題號":
            nums = parts[1:]
        elif parts and parts[0] == "答案" and nums:
            for n, a in zip(nums, parts[1:]):
                answers[int(n)] = a
            nums = []
    return answers


def parse_questions(path):
    lines = read_lines(path)
    start = next(i for i, (t, _) in enumerate(lines) if SECTION_START.match(t))
    body = []
    for t, ind in lines[start + 1:]:
        if SECTION_END.match(t):
            break
        body.append((t, ind))

    passages, questions = {}, []
    expect = 1
    cur, cur_passage, collecting, passage_end = None, None, None, 0
    for t, ind in body:
        if t.startswith("說明："):
            continue
        m = PASSAGE_HEAD.match(t)
        if m:
            cur_passage = f"p{len(passages) + 1}"
            passage_end = int(m.group(2))
            passages[cur_passage] = []
            collecting = cur_passage
            cur = None
            continue
        m = re.match(rf"^{expect}([「『]?)\.(.*)", t)  # PDF 偶爾把引號排在句點前，如「13「. 選擇複句」
        if m:
            if expect > passage_end:
                cur_passage = None
            cur = {"no": expect, "passage": cur_passage, "lines": [m.group(1) + m.group(2)]}
            questions.append(cur)
            collecting = None
            expect += 1
            continue
        if collecting:
            passages[collecting].append((t, ind))
        elif cur:
            cur["lines"].append(t)

    # 文章：依縮排切段落
    passage_text = {}
    for key, plines in passages.items():
        # 每頁文章行的最左位置 = 左邊界；比它右縮的行 = 新段落開頭
        left = {}
        for _, (pno, x0) in plines:
            left[pno] = min(x0, left.get(pno, x0))
        paras, buf = [], []
        for t, (pno, x0) in plines:
            if x0 - left[pno] > 12 and buf:
                paras.append(join(buf))
                buf = []
            buf.append(t)
        if buf:
            paras.append(join(buf))
        passage_text[key] = "\n".join(paras)

    result = []
    for q in questions:
        full = join(q["lines"], keep_breaks=True)
        marks = list(OPTION_MARK.finditer(full))
        letters = [m.group(1) for m in marks]
        # 只取從 (A) 開始依序出現的選項標記
        seq, want = [], "A"
        for m in marks:
            if m.group(1) == want:
                seq.append(m)
                want = chr(ord(want) + 1)
        if len(seq) < 2:
            print(f"警告：第 {q['no']} 題找不到選項（{letters}），請手動檢查")
            stem, options = full, []
        else:
            stem = full[: seq[0].start()].strip()
            options = [
                m.group(2) + full[m.end(): seq[i + 1].start() if i + 1 < len(seq) else len(full)].strip()
                for i, m in enumerate(seq)
            ]
        result.append({"no": q["no"], "passage": q["passage"], "stem": stem, "options": options})
    used = {q["passage"] for q in result if q["passage"]}
    passage_text = {k: v for k, v in passage_text.items() if k in used}
    return passage_text, result


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser()
    ap.add_argument("--questions", required=True)
    ap.add_argument("--answers", required=True)
    ap.add_argument("--year", required=True, type=int)
    ap.add_argument("--subject", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--id", help="題庫代號（建議英文，例如 115-philosophy），預設為「年度-科目」")
    args = ap.parse_args()

    passages, questions = parse_questions(args.questions)
    answers = parse_answers(args.answers)
    prefix = args.id or f"{args.year}-{args.subject}"
    bank = {
        "id": prefix,
        "title": f"{args.year}年度 {args.subject}",
        "subject": args.subject,
        "year": args.year,
        "source": f"教育部教師資格考試 {args.year} 年度歷屆試題（選擇題）",
        "passages": {f"{prefix}-{k}": v for k, v in passages.items()},
        "questions": [],
    }
    for q in questions:
        ans = answers.get(q["no"], "")
        if not ans:
            print(f"警告：第 {q['no']} 題沒有對應答案")
        bank["questions"].append({
            "id": f"{prefix}-{q['no']:02d}",
            "no": q["no"],
            "domain": "",
            "topic": "",
            **({"passage": f"{prefix}-{q['passage']}"} if q["passage"] else {}),
            "stem": q["stem"],
            "options": q["options"],
            "answer": ans,
            "explanation": "",
        })
    with open(args.out, "w", encoding="utf-8") as f:
        json.dump(bank, f, ensure_ascii=False, indent=2)
    print(f"完成：{len(bank['questions'])} 題、{len(passages)} 篇文章 → {args.out}")


if __name__ == "__main__":
    main()
