import struct,math,collections,json
from PIL import Image,ImageDraw
from pathlib import Path
import sys
if len(sys.argv)!=2: raise SystemExit('Usage: python checks/plot.py path/to/WE3X_2014_naijiu.lyt')
f=Path(sys.argv[1]).read_bytes()
assert f[:6]==b'LFSLYT'
a=list(struct.iter_unpack('<hhBBBB',f[12:]))
d=collections.Counter()
p=Image.new('RGB',(1130,996),'#101921')
g=ImageDraw.Draw(p)
def xy(x,y):return ((x+235)*4.15,(y-1080)*4.15)
for i in range(-230,35,10):
 for j in range(1090,1312,10):
  x,y=xy(i,j)
  g.line((x,0,x,994),'#203041')
  g.line((0,y,1130,y),'#203041')
  if i%20==0:g.text((x,4),str(i))
  if j%20==0:g.text((2,y),str(j))
for X,Y,Z,b,k,h in sorted(a,key=lambda q:{0:3,255:4,254:1}.get(q[4],2)):
 x,y=xy(X/16,-Y/16);r=1.8
 c={22:'#ff7c47',24:'#5aabff',25:'#72f4af',50:'#8f9ba2',104:'#566481',254:'#804c49',40:'#fffc6b'}.get(k,'#ffffff')
 d[(k,b)]+=1
 if k in (0,255,254):
  c={0:'#7afd43',255:'#00e9ff',254:'#683233'}[k]
  r=max(3,(b>>2)*4.15)
  if k:
   g.ellipse((x-r,y-r,x+r,y+r),outline=c,width=1)
   if k==255:g.text((x-4,y-4),str(h),c)
  else:
   t=(128-h)/128*math.pi;u,v=math.cos(t),math.sin(t)
   g.line((x-r*u,y-r*v,x+r*u,y+r*v),c,2)
   g.line((x,y,x+16*v,y-16*u),c,3)
   g.text((x+5,y-10),('C'+str(b%4) if b%4 else 'F' if b else 'S'),c)
   print('gate',b%4,X/16,-Y/16,round(t,3))
 else:g.ellipse((x-r,y-r,x+r,y+r),c)
p.save('checks/plot.png')
print(d)
