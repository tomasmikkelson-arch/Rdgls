"""Вирівнює вертикальні метрики шрифтів у fonts/: середина великої літери стає серединою рядка.
   Тоді будь-який текст поруч з іконкою чи в кнопці стоїть по центру сам, без відступів навздогад.
   Висота рядка не змінюється. Запускати після додавання нового шрифту, потім tools/fonts.py"""
import glob,os
from fontTools.ttLib import TTFont
D=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/fonts/'
for f in sorted(glob.glob(D+'*.woff2')):
    t=TTFont(f); h=t['hhea']; o=t['OS/2']; full=h.ascent-h.descent; cap=o.sCapHeight
    a=(full+cap)//2; d=a-full
    h.ascent=a; h.descent=d; h.lineGap=0; o.sTypoAscender=a; o.sTypoDescender=d; o.sTypoLineGap=0
    # Windows бере win-метрики, якщо не ввімкнено USE_TYPO_METRICS
    o.fsSelection|=128; o.version=max(o.version,4)
    t.flavor='woff2'; t.save(f); print(os.path.basename(f),a,d)
