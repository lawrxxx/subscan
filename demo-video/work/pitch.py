import subprocess, sys, numpy as np
for f in sys.argv[1:]:
    raw = subprocess.run(["ffmpeg","-v","error","-i",f,"-ac","1","-ar","16000","-f","s16le","-"],capture_output=True).stdout
    x = np.frombuffer(raw, np.int16).astype(float)/32768
    fr, hop = 640, 160; f0=[]
    for i in range(0, len(x)-fr, hop):
        w = x[i:i+fr]*np.hanning(fr)
        if np.sqrt((w**2).mean()) < 0.02: continue
        ac = np.correlate(w, w, 'full')[fr-1:]
        lo, hi = 16000//400, 16000//70
        lag = lo + np.argmax(ac[lo:hi])
        if ac[lag] > 0.35*ac[0]: f0.append(16000/lag)
    f0 = np.array(f0); semis = 12*np.log2(f0/np.median(f0))
    print(f"{f}: median F0 {np.median(f0):.0f} Hz, pitch range (5-95%) {np.percentile(semis,95)-np.percentile(semis,5):.1f} semitones, voiced frames {len(f0)}")
