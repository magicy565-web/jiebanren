"""Draw a schematic Tampa Bay planning view. City nodes are relative to the sample warehouse."""
from random import Random
from math import sin,cos,pi
r=Random(448)
coast="""M221 -60L230 -31 227 -22 216 -14 215 -10 207 7 216 18 211 25 216 31 204 41 207 52 197 66 203 76 195 86 197 95 190 107 191 122 186 128 187 138 196 154 195 161 203 178 216 192 217 200 235 221 244 226 254 244 265 243 262 231 273 238 278 224 271 217 279 208 277 202 285 195 288 200 293 193 290 184 281 177 280 166 271 163 267 156 252 157 240 150 230 136 235 128 239 115 229 111 225 90 230 98 239 95 247 107 256 104 259 97 270 100 277 111 297 114 301 125 309 130 309 147 304 155 307 163 321 168 328 160 327 151 334 146 338 135 342 144 350 148 356 145 360 154 361 169 353 180 358 186 352 191 357 201 349 209 345 220 327 233 321 241 312 245 300 264 285 267 282 272 258 271 253 277 235 275 226 282 219 281 214 297 229 301 236 318 251 340H746V-60Z"""
def make():
 out=['''<svg xmlns="http://www.w3.org/2000/svg" viewBox="102 -51 536 383" preserveAspectRatio="none"><defs>
 <radialGradient id="terrain" cx="57%" cy="50%" r="62%"><stop stop-color="#f1f2e9"/><stop offset="1" stop-color="#e2ecde"/></radialGradient>
 <radialGradient id="glow"><stop stop-color="#cbfb85" stop-opacity=".5"/><stop offset="1" stop-color="#c9f89e" stop-opacity="0"/></radialGradient>
 <pattern id="water" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".57" fill="#86bfac" opacity=".25"/></pattern>
 <path id="shore" d="'''+coast+'''"/><clipPath id="land"><use href="#shore"/></clipPath></defs>
 <path fill="#afd6e3" d="M0 -60H755V360H0Z"/>''']
 for w in [48,30,15,6]:
  out.append(f'<use href="#shore" fill="none" stroke="#d1e6eb" opacity=".20" stroke-width="{w}"/>')
 out+=['<use href="#shore" fill="url(#terrain)" stroke="#a0cbd9" stroke-width="1"/><g clip-path="url(#land)">']
 for i in range(530):
  x,y=r.randrange(175,715),r.randrange(-55,357)
  out.append(f'<path fill="#a8cd9e" opacity=".{r.randrange(1,4)}" d="M{x} {y}l{r.randrange(4,25)} -3 6 8 -8 4 -1 7 -9 2Z"/>')
 for i in range(295):
  x,y=r.randrange(180,700),r.randrange(-60,345)
  k=r.randint(3,8);m=r.randint(3,10)
  ds=''.join(f'M{j*k} 0v{m*k}M0 {j*k}h{m*k}' for j in range(m+1))
  out.append(f'<path d="{ds}" transform="translate({x} {y}) rotate({r.choice([0,0,4,0,14,-18,-40])})" stroke="#ffffff" fill="none" stroke-width=".94" opacity=".{r.randrange(40,88)}"/>')
 for i in range(130):
  x=r.randrange(195,715);y=r.randrange(-60,360)
  ds=''.join(f'l{r.choice([0,5,10,-5,15])} {r.choice([-8,0,8,-15,5])}' for _ in range(14))
  out.append(f'<path d="M{x} {y}{ds}" fill="none" stroke="#ffffff" opacity=".84" stroke-width="1.2"/>')
 for i in range(104):
  x=r.randrange(420,735);y=r.randrange(-60,345)
  points=[]
  for n in range(11):
   a=n*pi/5.5;length=r.randint(2,11)
   points.append('%d,%d'%(x+cos(a)*length,y+sin(a)*length))
  out.append('<polygon points="'+' '.join(points)+'" fill="#b1d9e4" stroke="#a1c9da" stroke-width=".5"/>')
 out+=['''<path d="M354 137q0-25 9-36t-4-27q2-8 9-9t8-10l23-5 4-20 43-4 10-32M364 175l25-12 14 5 30-10 17 16 29 2 27-2 22 10 69-13" stroke="#b0d6e1" stroke-width="3" fill="none"/></g>''']
 for road in ['M236 349Q296 234 267 209L254 197V179L329 116Q340 103 365 103L382 103 418 89 466 86 502 67 531 70 552 63Q616 53 699 -36','M352 114L352 65 370 22 373 -60M408 -60L399 31 403 64 392 105 398 156 388 185 378 211 358 238 325 291 319 330','M207 -60L202 89 209 142 213 172 232 191 235 214M196 117L241 116 266 130 349 108M192 153H234L256 165 301 158 323 151M272 201L273 170 230 159 249 134M350 124L401 123 422 114 466 113 484 100H520L563 83 600 86 632 95H700','M290 -60L282 89 319 97 330 119 354 116 388 132 446 132 466 153V236L481 277V310M538 -60V28L560 58 554 95 581 135 597 162 598 215 650 290M653 -10L633 29 633 70 645 88 651 140 635 225 653 313']:
  out.append(f'<path fill="none" d="{road}" stroke="#cad2c3" stroke-width="4.7" opacity=".85"/><path fill="none" d="{road}" stroke="#ffffff" stroke-width="3" opacity="1"/>')
 out.append('</svg>')
 return ''.join(out)
if __name__=='__main__':print(make())
