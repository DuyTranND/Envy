import av,numpy as np
def load(path,rate=16000):
    out=[]
    with av.open(path) as c:
        r=av.AudioResampler(format='flt',layout='mono',rate=rate)
        for f in c.decode(audio=0):
            out+=[x.to_ndarray().ravel() for x in r.resample(f)]
        out+=[x.to_ndarray().ravel() for x in r.resample(None)]
    return np.concatenate(out).astype(np.float32)
