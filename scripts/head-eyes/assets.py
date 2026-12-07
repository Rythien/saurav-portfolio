import cv2, numpy as np, json
from PIL import Image
SRC='/workspace/jack-3d-creator-portfolio/src/assets/hero/motionsites-jack-portrait.png'
OUT='/workspace/jack-3d-creator-portfolio/src/assets/hero'
im=cv2.imread(SRC, cv2.IMREAD_UNCHANGED); H,W=im.shape[:2]
bgr=im[:,:,:3].copy(); alpha=im[:,:,3]
eyes=json.load(open('eyes.json'))
origins={'L':(460,900),'R':(840,900)}
base=bgr.copy()
meta={}
for k,e in eyes.items():
    x0,y0=origins[k]
    op=np.load(f'open_{k}.npy').astype(np.uint8)
    full=np.zeros((H,W),np.uint8); full[y0:y0+op.shape[0],x0:x0+op.shape[1]]=op*255
    full=cv2.erode(full,np.ones((3,3),np.uint8))  # stay inside lid line
    cx,cy,r=e['cx'],e['cy'],e['r']
    disk=np.zeros((H,W),np.uint8); cv2.circle(disk,(int(round(cx)),int(round(cy))),int(r+4),255,-1)
    region=cv2.bitwise_and(disk,cv2.dilate(full,np.ones((7,7),np.uint8)))
    # row-wise sclera colour model (sclera shading is mostly vertical), no lid smear
    scl=np.zeros((H,W),bool); sm=np.load(f'mask_{k}.npy')>0; scl[y0:y0+sm.shape[0],x0:x0+sm.shape[1]]=sm
    scl&=~(cv2.dilate(region,np.ones((9,9),np.uint8))>0)
    scl&=cv2.erode(full,np.ones((9,9),np.uint8))>0   # avoid lid-edge dark pixels
    ys=np.where(region.any(1))[0]
    rowcol={}
    for y in range(ys.min()-20,ys.max()+21):
        px=bgr[y][scl[y]]
        if len(px)>=6: rowcol[y]=np.median(px,0)
    keys=np.array(sorted(rowcol))
    fill=base.copy().astype(np.float32)
    def side(y,x_from,x_to):
        lo,hi=min(x_from,x_to),max(x_from,x_to)
        lo=max(lo,0); seg=bgr[y,lo:hi]; ok=scl[y,lo:hi]
        return np.median(seg[ok],0) if ok.sum()>=3 else None
    rows={}
    for y in ys:
        xs_=np.where(region[y]>0)[0]; a_,b_=xs_.min(),xs_.max()
        L_=None; R_=None
        for w in (12,24,40):
            L_=L_ if L_ is not None else side(y,a_-w,a_-2)
            R_=R_ if R_ is not None else side(y,b_+2,b_+w)
        rows[y]=(a_,b_,L_,R_,xs_)
    for y,(a_,b_,L_,R_,xs_) in rows.items():
        if L_ is None and R_ is None:
            ky=keys[np.argmin(np.abs(keys-y))]; L_=R_=rowcol[ky]
        L_=R_ if L_ is None else L_; R_=L_ if R_ is None else R_
        t=((xs_-a_)/max(b_-a_,1))[:,None]
        fill[y,xs_]=L_*(1-t)+R_*t
    fill=cv2.GaussianBlur(fill,(0,0),4)

    # top shadow under the upper lid, like the original sclera
    top=np.zeros((H,W),np.float32)
    for x in range(W):
        col=np.where(full[:,x]>0)[0]
        if len(col): top[col.min():col.max()+1,x]=np.exp(-(np.arange(col.max()-col.min()+1))/14.0)
    fill*= (1-0.0*top)[...,None]
    m=(cv2.GaussianBlur(region,(0,0),2.5)/255.0)[...,None]
    base=(base*(1-m)+fill*m).clip(0,255).astype(np.uint8)
    # iris cutout
    R=int(np.ceil(r))+3; ix0,iy0=int(round(cx))-R,int(round(cy))-R
    crop=bgr[iy0:iy0+2*R,ix0:ix0+2*R]
    yy,xx=np.mgrid[0:2*R,0:2*R]; d=np.sqrt((xx+0.5-(cx-ix0))**2+(yy+0.5-(cy-iy0))**2)
    a=np.clip((r+0.5-d)/1.5,0,1)*255
    rgba=cv2.cvtColor(crop,cv2.COLOR_BGR2RGBA); rgba[...,3]=a.astype(np.uint8)
    Image.fromarray(rgba).save(f'{OUT}/iris-{k}.png',optimize=True)
    # eyelid skin colour: sample band just above the lid crease line
    cnt,_=cv2.findContours(full,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE); bx,by,bw,bh=cv2.boundingRect(max(cnt,key=cv2.contourArea))
    band=bgr[by-34:by-14, bx+bw//5:bx+4*bw//5].reshape(-1,3); lumb=band.sum(1); band=band[lumb>=np.percentile(lumb,70)]; lid=np.median(band,0)[::-1]
    lower=bgr[by+bh+12:by+bh+22, bx+bw//4:bx+3*bw//4].reshape(-1,3); low=np.median(lower,0)[::-1]
    poly=cv2.approxPolyDP(max(cnt,key=cv2.contourArea),0.8,True)[:,0,:].tolist()
    meta[k]={'cx':round(cx,1),'cy':round(cy,1),'r':round(r,1),'irisX':ix0,'irisY':iy0,'irisSize':2*R,
             'bbox':[bx,by,bw,bh],'poly':' '.join(f'{x},{y}' for x,y in poly),
             'lidColor':'#%02x%02x%02x'%tuple(int(v) for v in lid),'lowerColor':'#%02x%02x%02x'%tuple(int(v) for v in low)}
rgba=cv2.cvtColor(base,cv2.COLOR_BGR2RGBA); rgba[...,3]=alpha
img=Image.fromarray(rgba)
img.save(f'{OUT}/jack-head-base.webp',quality=92,method=6)  # full 1450×1570 — matches HEAD_W/H
# preview of base at rest (eyes re-composited) for QA
prev=img.copy()
for k,m in meta.items():
    ir=Image.open(f'{OUT}/iris-{k}.png'); prev.alpha_composite(ir,(m['irisX'],m['irisY']))
bg=Image.new('RGBA',prev.size,(12,12,12,255)); bg.alpha_composite(prev); bg.convert('RGB').crop((440,860,1160,1180)).save('/tmp/eyework/rest_check.png')
bg2=Image.new('RGBA',img.size,(12,12,12,255)); bg2.alpha_composite(img); bg2.convert('RGB').crop((440,860,1160,1180)).save('/tmp/eyework/base_check.png')
ts='/** Generated from motionsites-jack-portrait.png (1450x1570 image space). */\nexport const HEAD_W = 1450\nexport const HEAD_H = 1570\nexport const EYES = '+json.dumps(meta,indent=2)+' as const\n'
open('/workspace/jack-3d-creator-portfolio/src/components/headEyes.ts','w').write(ts)
print(json.dumps({k:{kk:v for kk,v in m.items() if kk!='poly'} for k,m in meta.items()}))
