import numpy as np, subprocess, json, sys
def load(f):
    raw = subprocess.check_output(['ffmpeg','-loglevel','error','-i',f,'-ac','1','-ar','16000','-f','s16le','-'])
    return np.frombuffer(raw, dtype=np.int16).astype(np.float32)/32768
def mel_fb(n_mels=26, n_fft=512, sr=16000):
    f = lambda m: 700*(10**(m/2595)-1); m = lambda h: 2595*np.log10(1+h/700)
    pts = f(np.linspace(m(60), m(7500), n_mels+2)); bins = np.floor((n_fft+1)*pts/sr).astype(int)
    fb = np.zeros((n_mels, n_fft//2+1))
    for i in range(n_mels):
        a,b,c = bins[i],bins[i+1],bins[i+2]
        for k in range(a,b): fb[i,k]=(k-a)/max(1,b-a)
        for k in range(b,c): fb[i,k]=(c-k)/max(1,c-b)
    return fb
FB = mel_fb()
def feats(x, hop=320):  # 20 ms
    n=512; w=np.hanning(n); fr=[]
    for i in range(0, len(x)-n, hop):
        s=np.abs(np.fft.rfft(x[i:i+n]*w))**2; fr.append(np.log(FB@s+1e-8))
    F=np.array(fr); F=F-F.mean(0); return F/ (F.std(0)+1e-6)
def dtw(a,b):
    n,m=len(a),len(b); D=np.sqrt(((a[:,None,:]-b[None,:,:])**2).sum(-1))
    C=np.full((n+1,m+1),np.inf); C[0,0]=0
    for i in range(1,n+1):
        for j in range(1,m+1):
            C[i,j]=D[i-1,j-1]+min(C[i-1,j],C[i,j-1],C[i-1,j-1])
    return C[n,m]/(n+m)
new={k:feats(load(f'corr/{k}.wav')) for k in ('x1','x2')}
old={f'p{i:02d}':feats(load(f'seg/p{i:02d}.wav')) for i in range(1,16)}
for k,a in new.items():
    r=sorted((dtw(a,b),n) for n,b in old.items())
    print(k, 'durée', round(len(a)*0.02,2), '→', [(n, round(d,3)) for d,n in r[:4]])

# alignement « début de phrase » : une phrase entière alignée sur le début de l'autre (extrémité libre)
def dtw_prefix(a, b):  # a entière, b : fin libre
    n,m=len(a),len(b); D=np.sqrt(((a[:,None,:]-b[None,:,:])**2).sum(-1))
    C=np.full((n+1,m+1),np.inf); C[0,0]=0
    for i in range(1,n+1):
        for j in range(1,m+1):
            C[i,j]=D[i-1,j-1]+min(C[i-1,j],C[i,j-1],C[i-1,j-1])
    return min(C[n,j]/(n+j) for j in range(max(1,min(int(n*0.5),m)),m+1))
a=new['x1']
r=sorted((dtw_prefix(o,a),'ancienne '+n+' dans x1') for n,o in old.items())+sorted((dtw_prefix(a,o),'x1 dans ancienne '+n) for n,o in old.items())
r.sort()
print('x1 (début de phrase) :', [(n, round(float(d),3)) for d,n in r[:6]])
