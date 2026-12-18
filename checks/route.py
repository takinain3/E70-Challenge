import math,json,struct,collections
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import numpy as np
# Survey grid for the team's 2014 course. Sparse, hand-traced driving line and widths.
sections=[
('Start',[(508,894),(571,898),(616,906),(653,919),(692,921),(730,929),(750,923),(776,906),(798,913),(818,926),(844,918),(868,911),(890,913),(923,928),(956,941),(980,937),(1005,912)]),
('South',[(1016,880),(1014,833),(1000,799),(976,769),(948,749),(915,741),(881,747),(841,765),(805,788),(776,794),(749,784),(728,758),(722,723),(740,686),(732,643),(740,608),(762,595),(821,586),(952,605),(1033,611)]),
('East',[(1061,593),(1073,563),(1068,523),(1048,480),(1000,440),(962,426),(915,427),(878,411),(852,377),(837,335),(841,296),(846,245),(846,188),(829,143),(792,106),(751,82),(708,77),(681,91),(665,118),(679,155),(677,202)]),
('Slalom',[(658,244),(652,292),(653,336),(648,417),(641,454),(636,479),(639,501),(646,524),(633,547),(629,608),(625,648),(632,688),(620,735),(613,768),(587,792),(554,801),(497,798),(468,787),(448,764),(450,707),(455,674),(466,650),(450,617),(461,585),(452,554),(480,520),(454,483),(477,444),(460,403)]),
('North',[(463,352),(490,313),(485,265),(479,215),(475,171),(489,139),(503,113),(500,81),(477,59),(441,52),(410,56),(375,84),(356,122),(341,169),(337,213),(349,249),(368,273),(353,320),(363,357),(368,389),(361,416),(343,437),(313,447),(274,438),(233,416),(204,392),(186,357),(181,315),(165,298),(139,295),(116,304)]),
('West',[(105,324),(95,354),(56,390),(53,419),(64,450),(99,472),(146,488),(193,507),(244,540),(302,573),(340,604),(356,639),(343,676),(319,700),(285,702),(239,687),(192,685),(155,701),(135,740),(138,786),(158,824),(200,857),(249,870),(270,871),(298,891),(323,872),(354,889),(390,875),(427,895),(466,882)])
]
def build():
 pts=np.array([p for _,s in sections for p in s],dtype=float)
 def interp(p):
  steps=[0,.25,.5,.75]
  a,b,c,d=[np.roll(p,j,axis=0) for j in (1,0,-1,-2)]
  r=np.stack([b+.5*u*(c-a+u*(2*a-5*b+4*c-d+u*(3*b-3*c+d-a))) for u in steps],axis=1)
  return r.reshape(-1,2)
 arr=interp(interp(pts))
 def resample(arr,N=None):
  ar=np.concatenate([arr,arr[:1]])
  ds=np.r_[0,np.cumsum(np.linalg.norm(np.diff(ar,axis=0),axis=1))]
  if N is None:N=round(ds[-1]/4.15*4)
  sam=np.linspace(0,ds[-1],N,endpoint=False)
  return np.stack([np.interp(sam,ds,c) for c in ar.T],axis=1)
 arr=resample(arr)
 def kernel(arr,sd):
  u=np.arange(-round(sd*3),round(sd*3)+1);weights=np.exp(-.5*(u/sd)**2)
  return sum(np.roll(arr,int(i),axis=0)*w for i,w in zip(u,weights))/weights.sum()
 arr=kernel(arr,16.9)
 arr=resample(arr)
 # Nominal scale from the custom layout. The first reference beam is the origin.
 length=np.linalg.norm(arr-np.roll(arr,-1,axis=0),axis=1).sum()/4.15
 dr=np.roll(arr,-1,axis=0)-np.roll(arr,1,axis=0)
 a=np.arctan2(dr[:,0],-dr[:,1])
 k=np.angle(np.exp(1j*(np.roll(a,-1)-np.roll(a,1))))/(length*2/len(arr))
 print('length',length,'N',len(arr),'curvature min/max',min(k),max(k),'radius',1/max(abs(k)))
 print('tight turns',[(list(map(int,arr[j])),round(1/k[j],1)) for j in range(len(arr)) if abs(k[j])>.128 and abs(k[j])==max(abs(k[j-6:j+7]))])
 return arr,length,a,k
if __name__=='__main__':
 arr,length,a,k=build()
 im=Image.open('checks/plot.png') if Path('checks/plot.png').exists() else Image.new('RGB',(1130,996),'#101921')
 g=ImageDraw.Draw(im)
 for j in range(len(arr)):
  g.line([tuple(arr[j-1]),tuple(arr[j])],'#f50380' if abs(k[j])>.135 else '#8fd489',3)
 for j in range(0,len(arr),40):
  x,y=arr[j]
  if j%200==0:g.text((x,y),str(j//4),fill='white')
 im.save('checks/trace.png')

 # Output a fitted curve, not the source object's list or any track mesh.
 gates=[[1003,439],[470,431],[107,326]]
 keyPoints=[[526,888],[732,929],[776,905],[818,927],[740,687],[821,586],[679,155],[460,388],[475,171],[503,113],[146,488],[297,891]]
 def snap(gate):
  ds=np.linalg.norm(arr-gate,axis=1);i=int(ds.argmin());return (i/len(arr),float(ds[i]/4.15))
 print('Check distances', [tuple(round(v,3) for v in snap(k)) for k in (gates+keyPoints)])
 count=704
 inds=np.arange(count)*len(arr)//count
 arr2=(arr[inds]-arr[0])/4.15
 data={'sourceLength':round(length,2),'bearing':round(float(a[0]),5),'stations':[round(snap(o)[0],7) for o in gates],
  'apex':[round(snap(o)[0],7) for o in keyPoints],
  'line':[[round(float(x),4),round(float(z),4)] for x,z in arr2]}
 Path('src/course2014.json').write_text(json.dumps(data,separators=(',',':')),encoding='utf8')

