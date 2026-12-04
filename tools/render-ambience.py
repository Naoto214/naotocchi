"""Render original stereo sound textures. Requires numpy, scipy and ffmpeg.
Run from the repository root. No sampled recordings are used.
"""
from pathlib import Path
import subprocess
import numpy as np
from scipy.signal import butter, sosfilt

rng = np.random.default_rng(613)
rate = 24000
output = Path("assets/ambience")
output.mkdir(exist_ok=True, parents=True)

def render(name, seconds, voice, loop=False):
    # Fold the tail onto the head so even nonperiodic textures wrap continuously.
    overlap = 2 if loop else 0
    t = np.arange(rate * (seconds + overlap)) / rate
    channels = []
    for side in range(2):
        y = voice(t, side)
        if loop:
            w = np.linspace(0, np.pi / 2, rate * overlap)
            y[:len(w)] = y[:len(w)] * np.sin(w) + y[-len(w):] * np.cos(w)
            y = y[:-len(w)]
        else:
            y *= np.minimum(1, t / .02) * np.minimum(1, (t[-1] - t) / .04)
        channels.append(y)
    pcm = np.stack(channels, axis=1)
    pcm *= min(.45 / max(.001, abs(pcm).max()), .085 / np.sqrt(np.mean(pcm**2)))
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "f32le", "-ar", str(rate),
                    "-ac", "2", "-i", "-", "-codec:a", "libmp3lame", "-b:a", "80k",
                    str(output / (name + ".mp3"))], input=pcm.astype("<f4").tobytes(), check=True)

def band(t, low, high):
    noise = rng.normal(size=t.size)
    return sosfilt(butter(2, [low, high], btype="bandpass", fs=rate, output="sos"), noise)

def droplets(y, count, base):
    for pos in rng.integers(0, len(y)-rate//6, count):
        u = np.arange(rate//6) / rate
        freq = rng.uniform(.6, 1.7) * base
        y[pos:pos+len(u)] += rng.uniform(.03,.16)*np.sin(2*np.pi*freq*(u+2*u*u))*np.exp(-u*rng.uniform(45,130))*np.minimum(1,u*900)
    return y

def bed(name, low, high):
    def channel(t, side):
        swell = (.5+.5*np.sin(t*.81+.9*np.sin(t*.23)+side*.16))**2
        y = band(t,low,high) * (.52+.20*np.sin(t*.47+side*.2)+.14*np.cos(t*.29))
        if name == "surf":
            y *= .2+1.8*swell
            y += band(t,1100,5200)*swell**2*.26
        if name in ("brook","lake","rain","jungle"):
            droplets(y, {"brook":3800,"lake":170,"rain":3000,"jungle":24}[name], 1100 if name=="brook" else 690)
        if name == "traffic":
            y *= .18+swell
        if name == "abyss":
            droplets(y,18,210)
        if name == "stars":
            y += .016*np.sin(t*2*np.pi*183.5+.3*np.sin(t*.2))*(.5+.5*np.cos(t*.26+side*.2))
        return y
    render(name, 19, channel, True)

for name,low,high in [
    ("leaves",220,2350),("meadow",80,1150),("brook",290,2950),("ridge",70,750),
    ("room",55,320),("traffic",60,460),("jungle",170,1950),("snow",85,540),
    ("sand",330,1770),("surf",80,1600),("abyss",42,205),("lake",110,980),
    ("stars",160,390),("rain",540,3900)]:
    bed(name,low,high)

def call(name, variant):
    def channel(t, side):
        y = np.zeros_like(t)
        for k in range(2+variant):
            u = np.maximum(0,t-.14-k*(.27+.045*variant)-side*.003)
            length = {"gull":.48,"frog":.20,"insect":.25}.get(name,.16)
            env = np.sin(np.pi*np.minimum(1,u/length))**2
            f = {"bird":2250,"tropic":1450,"gull":970,"frog":235,"insect":3400}[name]*(1+.09*variant)
            phase = 2*np.pi*f*(u + (.6 if name=="bird" else -.24)*u*u + .0008*np.sin(u*48))
            signal = np.sin(phase)+.21*np.sin(2*phase)
            if name in ("insect","frog"):
                signal *= (.5+.5*np.cos(u*(290 if name=="insect" else 146)))**2
            y += env*signal/(1+k*.18)
        return y
    render(name+str(variant),2,channel)
for species in ("bird","tropic","gull","frog","insect"):
    for variation in range(2):
        call(species,variation)

# A distant summer cicada with an irregular pulse and soft, slow attack.
for variation in range(2):
    def cicada(t, side):
        envelope = np.sin(np.pi * t / (t[-1] + 1/rate))**2
        pulse = (.6+.4*np.sin(2*np.pi*(53*t+.3*np.sin(11*t))))**2
        return envelope*pulse*band(t,2400+variation*300,5200)
    render("cicada"+str(variation), 3, cicada)
