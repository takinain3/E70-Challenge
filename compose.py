"""Original instrumental scores for the E70 garage and competition.
No sound banks. Oscillators, noise percussion, delays and mastering at 44.1 kHz.
"""
import numpy as np, wave,sys,math
from functools import lru_cache
pi=np.pi
SR=44100
def hz(midi):return 440.*2**((midi-69)/12)
def axis(sec):return np.arange(int(sec*SR),dtype='f')/SR
def env(t,a=.003,d=.1,s=.4,r=.04):
 return np.minimum(1,t/a)*(s+(1-s)*np.exp(-np.maximum(0,t-a)/d))*np.minimum(1,(t[-1]-t)/r)
def sine(u):return np.sin(2*pi*u)
def band(n,lo,hi):
 f=np.fft.rfftfreq(n,1/SR)
 sh=(1/(1+(f/hi)**6))*(1-1/(1+(f/max(1,lo))**6))
 return sh
def noise(d,lo=10,hi=19000):
 n=len(axis(d));sig=np.fft.irfft(np.fft.rfft(rng.normal(size=n))*band(n,lo,hi),n=n)
 return (sig/np.std(sig)).astype('f')
def peak(x):return max(.00001,np.max(np.abs(x)))
def pair(mono):return np.column_stack((mono,mono))
def padchord(notes,length):
 t=axis(length)
 y=np.zeros((len(t),2),'f')
 for i,m in enumerate(notes):
  f=hz(m); vibr=.017*sine(.61*t+i*.2)
  for k in range(2):
   for j in range(1,8):
    w=f*(.997+.005*k+.0007*i)
    y[:,k]+=sine((w*t+vibr+.09*i+.1*k)*j)/j**1.43
   y[:,k]+=.32*sine(f*(1.003-.004*k)*t+.4)
 return y*env(t,.172,.44,.72,.338)[:,None]/math.sqrt(len(notes))
@lru_cache(None)
def synth(midi,kind,beats):
 d=beats*beat
 t=axis(d);f=hz(midi);p=f*t
 if kind=='bass':
  # sub plus saturated, slowly closing bass harmonics
  phase=p+.047*(1-np.exp(-95*t))
  mid=.42*sine(phase*2)+.27*sine(phase*3)+.21*sine(phase*4)
  mid+=.25*sine(p*2.013)+.28*sine(p*1.989)
  buzz=sine(phase*2+.27*sine(phase*3))
  y=sine(phase)*.94+mid*(.36+.66*np.exp(-10*t))+.27*buzz
  return pair(np.tanh(1.45*y)*env(t,.002,.091,.82,.027))
 if kind=='pluck':
  phase=p+.039*(1-np.exp(-86*t))
  y=sine(phase)+.55*sine(2*phase+.19*sine(phase))+.19*sine(phase*3.005)+.12*sine(phase*5)
  return pair(y*env(t,.003,.073,.02,.08))
 if kind=='lead':
  v=.029*sine(5.5*t)*np.minimum(1,t*6)
  y=np.zeros((len(t),2),'f')
  for k in range(2):
   q=(p*(1.004-.008*k)+v+.12*(1-np.exp(-34*t)))
   for j in range(1,10):y[:,k]+=sine(q*j)/j**1.18
   y[:,k]=np.tanh(1.31*(y[:,k]+.65*sine(p+.05*k)+.25*sine(2*p-.08)))
  return y*env(t,.012,.15,.62,.058)[:,None]
 if kind=='gtr':
  y=np.zeros((len(t),2),'f')
  for k in range(2):
   q=p*(1.006-.012*k)+.031*(1-np.exp(-60*t))
   y[:,k]=np.tanh(1.77*(sine(q)+.6*sine(q*1.5)+.29*sine(q*2.007)+.25*sine(q*3.01)))
  return y*env(t,.003,.104,.32,.033)[:,None]
def drums():
 t=axis(.65)
 kick=np.tanh(1.44*(sine(48*t+2.15*(1-np.exp(-39*t))+.299*(1-np.exp(-275*t)))*np.exp(-t*8.3)+noise(.65,4100,9600)*.09*np.exp(-t*295)))
 t=axis(.394)
 snare=(.49*sine(182*t+.53*(1-np.exp(-72*t)))+.14*sine(342*t))*np.exp(-t*21)
 snare+=noise(.394,1170,12200)*np.exp(-t*20)*.238
 snare+=noise(.394,620,3000)*np.exp(-t*12)*.13
 clap=noise(.394,860,6800)*(.27*np.exp(-t*11)+.27*(np.exp(-t*78)+np.exp(-abs(t-.015)*124)+np.exp(-abs(t-.029)*133)))
 t=axis(.39)
 base=noise(.39,6400,15400)*.52+sum(sine(t*f) for f in [6671,8207,10743,9464,12402])*.095
 hh=base*np.exp(-t*58);op=base*np.exp(-t*11)
 t=axis(2.8)
 crash=noise(2.8,4410,16560)*(.22*np.exp(-t*1.9)+.12*np.exp(-t*19))
 return map(pair,(kick,snare,clap,hh,op,crash))
def compose(fast):
 global beat,rng
 synth.cache_clear()
 rng=np.random.default_rng(7070+fast)
 bpm=144 if fast else 124
 beat=60/bpm;bars=48 if fast else 40
 n=round(4*bars*beat*SR)
 kit=np.zeros((n,2),'f');music=kit.copy();echo=kit.copy();duck=np.ones(n,'f')
 kick,sn,clap,hh,op,crash=drums()
 def put(bus,pos,x,gain,pan=0):
  start=round((pos%(bars*4))*beat*SR)%n
  end=min(n,start+len(x));left=end-start
  scale=np.array([gain*(1-pan),gain*(1+pan)],dtype='f')
  bus[start:end]+=x[:left]*scale
  if left<len(x):bus[:len(x)-left]+=x[left:]*scale
 def hit(pos,gain=1):
  put(kit,pos,kick,gain*.96)
  t=axis(.41);a=round(pos*beat*SR);b=min(n,a+len(t))
  duck[a:b]=np.minimum(duck[a:b],1-.76*np.exp(-np.maximum(0,t[:b-a]-.014)*10))
 # F# minor, Dmaj9, A add9, E sus2. A second progression in the pit break.
 seq=[(30,[54,57,61,68]),(26,[50,57,61,66]),(33,[52,57,61,71]),(28,[52,56,59,66])]
 if fast:seq=[(30,[54,61,66,69]),(30,[52,57,61,68]),(26,[54,57,62,69]),(28,[52,59,64,68])]
 tunes=[[73,76,78,81,80,76],[73,74,78,81,78,73],[69,73,76,81,85,83],[80,76,71,68,71,73]]
 if fast:tunes=[[78,73,76,78,85,83],[81,80,76,73,69,73],[74,78,81,85,81,78],[80,76,80,83,80,76]]
 for bar in range(bars):
  pos=bar*4;phrase=bar%8;block=bar//8;ch=bar%4
  root,notes=seq[ch]
  drop=(block in ([1,2,4,5] if fast else [1,3]))
  bridge=block==(3 if fast else 2)
  if phrase==0:put(kit,pos,crash,.51 if drop else .34)
  if phrase in (3,7):
   t=axis(beat*4);ramp=(t/t[-1])**3
   rise=noise(beat*4,500,11000)*ramp*.055+sine((200+80*t)*t)*ramp*.022
   put(kit,pos,pair(rise),.72 if phrase==3 else 1)
  put(music,pos,padchord(tuple(notes),beat*4+.28),.129 if not drop else .093)
  # Programmed groove with swung hats and off-beat cymbals.
  for k in range(16):
   q=pos+k/4
   if phrase==7 and k>=14:continue
   if not bridge or phrase>=4:
    if k%4==0:
     if (fast and block in (0,2,5) and k==8):hit(q+.5,.96)
     else:hit(q,1)
    if fast and drop and phrase in (2,6) and k==11:hit(q,.68)
    if k in [4,12]:
     put(kit,q,sn,.72);put(kit,q+.014,clap,.34,-.12)
    if k in [2,6,10,14]:put(kit,q,op,.197 if drop else .131,.16)
    if k%2==0 or drop:put(kit,q+(k%2)*.023,hh,.084+rng.random()*.094,-.28 if k%2 else .19)
    if phrase%4==3 and k in (9,11,13,15):put(kit,q,sn,.22+k*.015,-.14)
   elif k%8==4:put(kit,q,sn,.35)
   if k%2==0 or drop:
    scale=[0,2,3,1,2,1,0,3,2,1,3,2,0,2,1,3]
    m=notes[scale[(k+2*(phrase//4))%16]]+(12 if k%4 else 0)
    if fast and drop and k%2:m+=12
    put(echo,q,synth(m,'pluck',.49),(.106 if k%2==0 else .059)*(.66 if bridge else 1),.36*(-1)**(k//2))
  if bridge and phrase<4:
   put(music,pos,synth(root,'bass',3.73),.25)
  else:
   pattern=[(0,.682,0),(1,.44,0),(1.5,.41,12),(2,.67,0),(2.75,.46,0),(3.5,.37,7)]
   if fast:pattern=[(0,.41,0),(.75,.41,0),(1.5,.45,12),(2,.46,0),(2.5,.31,7),(3,.37,0),(3.5,.41,12)]
   for j,(start,duration,interval) in enumerate(pattern):
    if phrase==7 and start>3:continue
    put(music,pos+start,synth(root+interval,'bass',duration),.504 if drop else .453)
    if fast and drop:put(music,pos+start,synth(root+12+interval,'gtr',duration),.155,-.125)
  if drop or bridge:
   for j,(start,duration) in enumerate([(0,.64),(.75,.36),(1.25,.57),(2,.91),(3,.47),(3.5,.45)]):
    if (phrase%2==0 and j in (1,4)) or (phrase==7 and j>=4):continue
    note=tunes[ch][j]
    if bridge:note-=12
    if phrase>=4 and j==3:note+=7
    put(echo,pos+start,synth(note,'lead',duration),.156 if drop else .117)
    if fast and block==5:put(music,pos+start,synth(note-12,'lead',duration),.106)
  if phrase==7:
   for k in range(7):put(kit,pos+2.0+k*.25,sn,.21+.051*k,.1)
 for shift,scale in [(.75,.265),(1.5,.132),(2.25,.078)]:
  music+=np.roll(echo[:,::-1],round(shift*beat*SR),axis=0)*scale
 for j in range(8):
  music+=np.roll(echo[::-1,::-1][::-1],int((.039+j*.0137)*SR),axis=0)*(.036-.003*j)
 music+=echo
 mix=kit+music*duck[:,None]
 mix=np.tanh(mix*1.51)*.923
 mix-=mix.mean(0)
 mix[:200]*=np.linspace(0,1,200)[:,None];mix[-300:]*=np.linspace(1,0,300)[:,None]
 with wave.open('checks/'+('apex' if fast else 'grid')+'.wav','wb') as f:
  f.setnchannels(2);f.setsampwidth(2);f.setframerate(SR)
  f.writeframes((mix*31250).astype('<i2').tobytes())
 print(bpm,n/SR,peak(mix),np.mean(mix**2)**.5,flush=True)
for f in [0,1]:compose(f)

