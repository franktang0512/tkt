"""下載教師資格考試歷屆試題與參考答案 PDF。

來源：教育部教師資格考試網站「歷屆試題及參考答案」
https://tqa.rcpet.edu.tw/TEA_Exam/TEA03.aspx

用法：
    python scripts/fetch_tqa.py --year 115 --out pdf/115
    python scripts/fetch_tqa.py --year 114 --category 40 --out pdf/114

類科代碼（--category）：
    10 幼兒園  21 特教身心障礙組  22 特教資賦優異組
    30 國民小學  40 中等學校（預設）  99 全部類科
"""
import argparse
import html
import http.cookiejar
import os
import re
import sys
import urllib.parse
import urllib.request

URL = "https://tqa.rcpet.edu.tw/TEA_Exam/TEA03.aspx"
YEAR_FIELD = "ctl00$ContentPlaceHolder1$schyy"
CAT_FIELD = "ctl00$ContentPlaceHolder1$exid"


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser()
    ap.add_argument("--year", required=True, help="民國年度，例如 115")
    ap.add_argument("--category", default="40", help="類科代碼，預設 40 中等學校")
    ap.add_argument("--out", required=True, help="PDF 存放資料夾")
    args = ap.parse_args()

    opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
    opener.addheaders = [("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64)")]

    def hidden_fields(page):
        return {
            m.group(1): html.unescape(m.group(2))
            for m in re.finditer(r'name="(__[A-Z]+)" id="[^"]*" value="([^"]*)"', page)
        }

    def postback(page, target, category):
        data = hidden_fields(page)
        data.update({
            "__EVENTTARGET": target,
            "__EVENTARGUMENT": "",
            YEAR_FIELD: args.year,
            CAT_FIELD: category,
        })
        body = urllib.parse.urlencode(data).encode()
        return opener.open(URL, body).read().decode("utf-8", "replace")

    page = opener.open(URL).read().decode("utf-8")
    page = postback(page, YEAR_FIELD, "")  # 選年度後才會出現類科選單
    page = postback(page, CAT_FIELD, args.category)

    links = re.findall(r"<a href='([^']+ShowPicOut2[^']+)' title='下載PDF檔案-([^']+)'", page)
    links = [(h, t) for h, t in links if t.endswith("考題") or t.endswith("參考答案")]
    if not links:
        raise SystemExit(f"找不到 {args.year} 年類科 {args.category} 的試題，請確認年度與類科代碼。")

    os.makedirs(args.out, exist_ok=True)
    for href, title in links:
        data = opener.open(html.unescape(href)).read()
        if not data.startswith(b"%PDF"):
            print("略過（不是 PDF）：", title)
            continue
        path = os.path.join(args.out, f"{title}.pdf")
        with open(path, "wb") as f:
            f.write(data)
        print("已下載", path)


if __name__ == "__main__":
    main()
