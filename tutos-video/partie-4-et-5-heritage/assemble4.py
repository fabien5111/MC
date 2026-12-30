import subprocess, json, sys
old=json.load(open('seg/durations.json')); oldn=json.load(open('seg/ndurations.json')); nw=json.load(open('seg2/durations.json'))
def dur(n):
    if n in nw: return nw[n]
    return old[int(n[1:])-1] if n[0]=='s' else oldn[int(n[1:])-1]
def wav(n): return f'seg2/{n}.wav' if n in nw else f'seg/{n}.wav'
G=0.5; L=0.3
def pdur(f): return float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f]).decode())
def starts(lst):
    s={};c=0
    for k in lst: s[k]=c; c+=dur(k)+G
    return s
c1=starts(['s03','s04']); c2a=starts(['s06','s07']); c3=starts(['s11','s12','s13','s14']); c4b=starts(['s17','n05'])
CARD=lambda n: L+dur(n)+0.6
def build(tag, pieces, outfile):
    t=0; audio=[]; files=[]
    for name,src,segs,cd in pieces:
        out=f'pieces/{tag}_{name}.mp4'
        if src.endswith('.png'):
            n=cd
            subprocess.check_call(['ffmpeg','-y','-loglevel','error','-loop','1','-framerate','25','-t',f'{n:.3f}','-i',src,'-vf',f'scale=1920:1080,format=yuv420p,fade=t=in:st=0:d=0.3:color=0xfff8f7,fade=t=out:st={n-0.3:.3f}:d=0.3:color=0xfff8f7','-r','25','-c:v','libx264','-crf','20','-an',out])
        else:
            n=pdur(src)
            subprocess.check_call(['ffmpeg','-y','-loglevel','error','-i',src,'-vf',f'scale=1920:1080,format=yuv420p,fade=t=in:st=0:d=0.25:color=0xfff8f7,fade=t=out:st={n-0.25:.3f}:d=0.25:color=0xfff8f7','-r','25','-c:v','libx264','-crf','20','-an',out])
        n=pdur(out)
        for nm,off in segs: audio.append((nm,t+off))
        files.append(out); print(f'{tag} {name:6s} début {t:6.2f} durée {n:5.2f}'); t+=n
    END=t
    inp=[]
    for f in files: inp+=['-i',f]
    for nm,p in audio: inp+=['-i',wav(nm)]
    n=len(files)
    fc=''.join(f'[{i}:v]' for i in range(n))+f'concat=n={n}:v=1:a=0[v];'
    fc+=''.join(f'[{n+i}:a]adelay={int(p*1000)}|{int(p*1000)},apad[a{i}];' for i,(nm,p) in enumerate(audio))
    fc+=''.join(f'[a{i}]' for i in range(len(audio)))+f'amix=inputs={len(audio)}:normalize=0:duration=first,atrim=0:{END:.2f},afade=t=out:st={END-0.5:.2f}:d=0.5[a]'
    main='main_'+outfile
    subprocess.check_call(['ffmpeg','-y','-loglevel','error']+inp+['-filter_complex',fc,'-map','[v]','-map','[a]','-c:v','libx264','-crf','23','-preset','medium','-pix_fmt','yuv420p','-c:a','aac','-b:a','160k','-t',f'{END:.2f}',main])
    J='/root/.claude/uploads/c9a5c111-062b-5cbc-a912-4f201b3c44e0/fce9c7b5-Jingle.mp4'
    fj='[0:v]fps=25,scale=1920:1080,format=yuv420p,setsar=1[v0];[1:v]fps=25,scale=1920:1080,format=yuv420p,setsar=1[v1];[0:a]aformat=sample_rates=48000:channel_layouts=stereo[a0];[1:a]aformat=sample_rates=48000:channel_layouts=stereo[a1];[v0][a0][v1][a1]concat=n=2:v=1:a=1[v][a]'
    subprocess.check_call(['ffmpeg','-y','-loglevel','error','-i',main,'-i',J,'-filter_complex',fj,'-map','[v]','-map','[a]','-c:v','libx264','-crf','23','-preset','medium','-pix_fmt','yuv420p','-c:a','aac','-b:a','160k',outfile])
    print(tag,'durée totale',round(pdur(outfile),2),'(dont jingle',round(pdur(J),2),')')
    for nm,p in audio: print(f'   {nm} @ {p:6.2f} -> {p+dur(nm):6.2f}')
P4=[
 ('cover','cards/cover4.png',[('n01',L)],L+dur('n01')+0.9),
 ('card1','cards/card1.png',[('s02',L)],CARD('s02')),
 ('C1','clips/C1.mp4',[('s03',L),('s04',L+c1['s04'])],None),
 ('card2','cards/card2.png',[('s05',L)],CARD('s05')),
 ('C2a','clips/C2a.mp4',[('s06',L),('s07',L+c2a['s07'])],None),
 ('C2d','clips/C2d.mp4',[('s08',L)],None),
 ('C2b1','clips/C2b1.mp4',[('s09',L)],None),
 ('C2b2','clips/C2b2.mp4',[],None),
 ('C2c','clips/C2c.mp4',[('n02',L)],None),
]
P5=[
 ('cover','cards/cover5.png',[('n03',L)],L+dur('n03')+0.9),
 ('card3','cards/card3.png',[('n04',L)],CARD('n04')),
 ('C3','clips/C3.mp4',[('s11',L),('s12',L+c3['s12']),('s13',L+c3['s13']),('s14',L+c3['s14'])],None),
 ('card4','cards/card4.png',[('s15',L)],CARD('s15')),
 ('C4a','clips/C4a.mp4',[('s16',L)],None),
 ('C4b','clips/C4b.mp4',[('s17',L),('n05',L+c4b['n05'])],None),
]
w=sys.argv[1] if len(sys.argv)>1 else 'all'
if w in ('all','4'): build('q4',P4,'partie4-calendrier-v4.mp4')
if w in ('all','5'): build('q5',P5,'partie5-ajustement-v4.mp4')
