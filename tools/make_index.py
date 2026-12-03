"""site/app.html（中身だけのページ）から、単体で開ける site/index.html を作る。"""
from pathlib import Path
site = Path(__file__).resolve().parent.parent / 'site'
body = (site / 'app.html').read_text(encoding='utf-8')
head = ('<!doctype html>\n<html lang="ja">\n<meta charset="utf-8">\n'
        '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n')
(site / 'index.html').write_text(head + body + '\n</html>\n', encoding='utf-8')
print('wrote', site / 'index.html')
