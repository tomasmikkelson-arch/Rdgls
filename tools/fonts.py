"""Збирає fonts.css із повних шрифтів у fonts/. Потрібно: pip install fonttools brotli"""
import subprocess,base64,os
D=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/'; U='U+0020-007E,U+00A0-017F,U+0300-0301,U+02BC,U+0400-045F,U+0490-0491,U+2010-2027,U+2030,U+2032-2033,U+2039-203A,U+20AC,U+20B4,U+2116,U+2122,U+2190-2193,U+2197,U+2212,U+2248,U+2260,U+2264-2265'
out='/* Шрифти вбудовано просто в цей файл, тому сторінка від першої миті малюється ними й нічого не перестрибує.\n   Повні файли лежать у fonts/, звідти цей файл і зібрано: tools/fonts.py */\n'
for fam,f,w in [('Overpass','Overpass-Regular',400),('Overpass','Overpass-SemiBold',600),('Overpass','Overpass-Bold',700),('KyivType Sans','KyivTypeSans-Bold',700)]:
    subprocess.run(['pyftsubset',f'{D}fonts/{f}.woff2','--unicodes='+U,'--flavor=woff2','--layout-features=*','--output-file=/tmp/_f.woff2'],check=True)
    b=open('/tmp/_f.woff2','rb').read(); print(f,os.path.getsize(f'{D}fonts/{f}.woff2'),len(b))
    out+=f'@font-face{{font-family:"{fam}";font-weight:{w};font-style:normal;font-display:block;src:url(data:font/woff2;base64,{base64.b64encode(b).decode()}) format("woff2"),url("fonts/{f}.woff2") format("woff2")}}\n'
# Overpass 500 узято з @fontsource/overpass (OFL) частинами за алфавітами, кожну вбудовуємо як є
for sub,r in [('latin','U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD'),('latin-ext','U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF'),('cyrillic','U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116')]:
    f=f'Overpass-Medium-{sub}'; b=open(f'{D}fonts/{f}.woff2','rb').read()
    out+=f'@font-face{{font-family:"Overpass";font-weight:500;font-style:normal;font-display:block;src:url(data:font/woff2;base64,{base64.b64encode(b).decode()}) format("woff2"),url("fonts/{f}.woff2") format("woff2");unicode-range:{r}}}\n'
open(D+'fonts.css','w').write(out); print(len(out))
