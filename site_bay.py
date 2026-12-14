"""Draw a schematic Tampa Bay planning view. City nodes are relative to the sample warehouse."""
from random import Random
from math import sin,cos,pi
r=Random(448)
coast="""M215 -10L207 7 216 18 211 25 216 31 204 41 207 52 197 66 203 76 195 86 197 95 190 107 191 122 186 128 187 138 196 154 195 161 203 178 216 192 217 200 235 221 244 226 254 244 265 243 262 231 273 238 278 224 271 217 279 208 277 202 285 195 288 200 293 193 290 184 281 177 280 166 271 163 267 156 252 157 240 150 230 136 235 128 239 115 229 111 225 90 230 98 239 95 247 107 256 104 259 97 270 100 277 111 297 114 301 125 309 130 309 147 304 155 307 163 321 168 328 160 327 151 334 146 338 135 342 144 350 148 356 145 360 154 361 169 353 180 358 186 352 191 357 201 349 209 345 220 327 233 321 241 312 245 300 264 285 267 282 272 258 271 253 277 235 275 226 282 219 281 214 297 229 301 236 318 251 340H746V-12Z"""
def make():
 out=['''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 690 300" preserveAspectRatio="xMidYMid slice"><defs>
 <radialGradient id="terrain" cx="57%" cy="50%" r="62%"><stop stop-color="#286550"/><stop offset="1" stop-color="#1a473b"/></radialGradient>
 <radialGradient id="glow"><stop stop-color="#cbfb85" stop-opacity=".5"/><stop offset="1" stop-color="#c9f89e" stop-opacity="0"/></radialGradient>
 <pattern id="water" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".57" fill="#86bfac" opacity=".25"/></pattern>
 <path id="shore" d="'''+coast+'''"/><clipPath id="land"><use href="#shore"/></clipPath></defs>
 <path fill="#0d342f" d="M0 0H690V300H0Z"/><rect width="690" height="300" fill="url(#water)"/>''']
 for w in [48,30,15,6]:
  out.append(f'<use href="#shore" fill="none" stroke="#5d9a81" opacity=".20" stroke-width="{w}"/>')
 out+=['<use href="#shore" fill="url(#terrain)" stroke="#8abe94" stroke-width="1"/><g clip-path="url(#land)">']
 for i in range(390):
  x,y=r.randrange(175,715),r.randrange(-20,310)
  out.append(f'<path fill="#0d382d" opacity=".{r.randrange(1,4)}" d="M{x} {y}l{r.randrange(4,25)} -3 6 8 -8 4 -1 7 -9 2Z"/>')
 for i in range(240):
  x,y=r.randrange(180,700),r.randrange(-10,310)
  k=r.randint(3,8);m=r.randint(3,10)
  ds=''.join(f'M{j*k} 0v{m*k}M0 {j*k}h{m*k}' for j in range(m+1))
  out.append(f'<path d="{ds}" transform="translate({x} {y}) rotate({r.choice([0,0,4,0,14,-18,-40])})" stroke="#99c9a1" fill="none" stroke-width=".52" opacity=".{r.randrange(12,30)}"/>')
 for i in range(130):
  x=r.randrange(195,715);y=r.randrange(0,300)
  ds=''.join(f'l{r.choice([0,5,10,-5,15])} {r.choice([-8,0,8,-15,5])}' for _ in range(14))
  out.append(f'<path d="M{x} {y}{ds}" fill="none" stroke="#9bc6a4" opacity=".28" stroke-width=".7"/>')
 for i in range(104):
  x=r.randrange(420,735);y=r.randrange(-15,320)
  points=[]
  for n in range(11):
   a=n*pi/5.5;length=r.randint(2,11)
   points.append('%d,%d'%(x+cos(a)*length,y+sin(a)*length))
  out.append('<polygon points="'+' '.join(points)+'" fill="#103e34" stroke="#65997f" stroke-width=".5"/>')
 out+=['''<path d="M354 137q0-25 9-36t-4-27q2-8 9-9t8-10l23-5 4-20 43-4 10-32M364 175l25-12 14 5 30-10 17 16 29 2 27-2 22 10 69-13" stroke="#133f34" stroke-width="3" fill="none"/></g>''']
 for road in ['M236 296Q296 234 267 209L254 197V179L329 116Q340 103 365 103L382 103 418 89 466 86 502 67 531 70 552 63Q616 53 699 -36','M352 114L352 65 370 22 373 -20M408 -20L399 31 403 64 392 105 398 156 388 185 378 211 358 238 325 291 319 330','M207 -10L202 89 209 142 213 172 232 191 235 214M196 117L241 116 266 130 349 108M192 153H234L256 165 301 158 323 151M272 201L273 170 230 159 249 134M350 124L401 123 422 114 466 113 484 100H520L563 83 600 86 632 95H700','M290 0L282 89 319 97 330 119 354 116 388 132 446 132 466 153V236L481 277V310M538 0V28L560 58 554 95 581 135 597 162 598 215 650 290M653 -10L633 29 633 70 645 88 651 140 635 225 653 313']:
  out.append(f'<path fill="none" d="{road}" stroke="#153f32" stroke-width="3.4" opacity=".6"/><path fill="none" d="{road}" stroke="#96c59a" stroke-width="1.3" opacity=".66"/>')
 out+=['''<g fill="none" stroke="#ccf68e"><circle cx="351" cy="124" r="121" opacity=".25" stroke-dasharray="3 6"/><circle cx="351" cy="124" r="195" opacity=".22"/><circle cx="351" cy="124" r="262" opacity=".19"/>
 <path d="M198 116Q250 43 351 124Q381 192 273 212M351 124Q446 6 564 83" stroke-width="1.9" stroke-dasharray="5 5"/></g>
 <circle cx="351" cy="124" r="60" fill="url(#glow)"/>
 <g fill="#f6fcef" font-family="Arial,sans-serif" font-weight="500" font-size="14" style="paint-order:stroke;stroke:#143d30;stroke-width:3;stroke-linejoin:round">''']
 for x,y,t,lx,ly in [(198,116,'Clearwater',115,100),(273,212,'St. Petersburg',216,244),(564,83,'Lakeland',540,61)]:
  out.append(f'<circle cx="{x}" cy="{y}" r="13" fill="#cbf884" opacity=".23" stroke="none"/><circle cx="{x}" cy="{y}" r="6.5" fill="#d4fc90" stroke="#234c35" stroke-width="2"/><text x="{lx}" y="{ly}">{t}</text>')
 out+=['''<circle cx="351" cy="124" r="32" fill="#c4ed84" fill-opacity=".16" stroke="#c8ef98" stroke-width=".8"/><circle cx="351" cy="124" r="22" fill="#d1f68a" stroke="#c9f786" stroke-width="2"/><path d="M340 133V119L351 113 362 119V133H340ZM344 133V122H358V133M344 126H358M344 129.5H358" stroke="#153c2c" stroke-width="2" fill="none" stroke-linejoin="round"/><text x="384" y="130" font-weight="bold" font-size="18">Tampa</text></g></svg>''']
 return ''.join(out)
if __name__=='__main__':print(make())
