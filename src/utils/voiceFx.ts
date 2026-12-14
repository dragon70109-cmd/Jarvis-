import type { VoiceAcousticMode } from "../types/jarvis";

export interface AcousticChain {
  input: AudioNode;
  dispose: () => void;
}

/**
 * Builds a real-time Web Audio DSP chain for the selected voice texture:
 * - "human": gentle warm vocal presence EQ & smooth dynamics (zero robotic artifacts)
 * - "robotic": futuristic JARVIS metallic harmonic ring-modulation + dual-comb resonance
 * - "comms": crisp tactical Iron Man helmet intercom bandpass & subtle saturation
 */
export function createAcousticChain(
  ctx: AudioContext,
  mode: VoiceAcousticMode
): AcousticChain {
  const disposables: Array<AudioNode | OscillatorNode> = [];

  if (mode === "human") {
    // Warm, natural studio human vocal polish (subtle low-mid warmth + crisp clarity)
    const lowShelf = ctx.createBiquadFilter();
    lowShelf.type = "lowshelf";
    lowShelf.frequency.value = 180;
    lowShelf.gain.value = 2.2;

    const presence = ctx.createBiquadFilter();
    presence.type = "peaking";
    presence.frequency.value = 3200;
    presence.Q.value = 1.0;
    presence.gain.value = 1.8;

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -18;
    compressor.knee.value = 16;
    compressor.ratio.value = 3;
    compressor.attack.value = 0.005;
    compressor.release.value = 0.12;

    lowShelf.connect(presence);
    presence.connect(compressor);
    compressor.connect(ctx.destination);
    disposables.push(lowShelf, presence, compressor);

    return {
      input: lowShelf,
      dispose: () => {
        disposables.forEach((n) => {
          try {
            n.disconnect();
          } catch {
            // ignore
          }
        });
      },
    };
  }

  if (mode === "robotic") {
    // Futuristic metallic AI vocoder texture: dry/wet ring-mod + resonant comb delay + crisp sheen
    const input = ctx.createGain();
    const dryGain = ctx.createGain();
    dryGain.gain.value = 0.55;

    // Subtle metallic ring modulation (58 Hz carrier)
    const modGain = ctx.createGain();
    modGain.gain.value = 0.0;
    const carrier = ctx.createOscillator();
    carrier.type = "sine";
    carrier.frequency.value = 58;
    const carrierDepth = ctx.createGain();
    carrierDepth.gain.value = 0.52;
    carrier.connect(carrierDepth);
    carrierDepth.connect(modGain.gain);
    carrier.start();

    // Tight metallic comb resonator (11 ms delay with feedback)
    const delay = ctx.createDelay(0.05);
    delay.delayTime.value = 0.011;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.42;

    const highpass = ctx.createBiquadFilter();
    highpass.type = "highpass";
    highpass.frequency.value = 220;

    const metallicPeak = ctx.createBiquadFilter();
    metallicPeak.type = "peaking";
    metallicPeak.frequency.value = 2200;
    metallicPeak.Q.value = 3.2;
    metallicPeak.gain.value = 5.5;

    const master = ctx.createGain();
    master.gain.value = 1.15;

    // Routing
    input.connect(dryGain);
    dryGain.connect(highpass);

    input.connect(modGain);
    modGain.connect(highpass);

    highpass.connect(metallicPeak);
    metallicPeak.connect(delay);
    delay.connect(feedback);
    feedback.connect(delay);

    metallicPeak.connect(master);
    delay.connect(master);
    master.connect(ctx.destination);

    disposables.push(
      input,
      dryGain,
      modGain,
      carrier,
      carrierDepth,
      delay,
      feedback,
      highpass,
      metallicPeak,
      master
    );

    return {
      input,
      dispose: () => {
        try {
          carrier.stop();
        } catch {
          // ignore
        }
        disposables.forEach((n) => {
          try {
            n.disconnect();
          } catch {
            // ignore
          }
        });
      },
    };
  }

  // "comms": Tactical Suit Helmet Radio Intercom
  const bandpass = ctx.createBiquadFilter();
  bandpass.type = "bandpass";
  bandpass.frequency.value = 1450;
  bandpass.Q.value = 0.9;

  const crispPeak = ctx.createBiquadFilter();
  crispPeak.type = "peaking";
  crispPeak.frequency.value = 2600;
  crispPeak.Q.value = 2.0;
  crispPeak.gain.value = 4.0;

  const shaper = ctx.createWaveShaper();
  const curve = new Float32Array(256);
  for (let i = 0; i < 256; i++) {
    const x = (i * 2) / 256 - 1;
    curve[i] = Math.tanh(x * 2.2);
  }
  shaper.curve = curve;

  const outGain = ctx.createGain();
  outGain.gain.value = 1.25;

  bandpass.connect(crispPeak);
  crispPeak.connect(shaper);
  shaper.connect(outGain);
  outGain.connect(ctx.destination);
  disposables.push(bandpass, crispPeak, shaper, outGain);

  return {
    input: bandpass,
    dispose: () => {
      disposables.forEach((n) => {
        try {
          n.disconnect();
        } catch {
          // ignore
        }
      });
    },
  };
}

/**
 * Plays a base64 WAV payload through the selected Web Audio acoustic chain.
 */
export async function playBase64WavWithFx(
  base64Audio: string,
  mode: VoiceAcousticMode,
  onEnded?: () => void
): Promise<() => void> {
  const binary = atob(base64Audio);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }

  const ctx = new AudioContext();
  await ctx.resume();
  const audioBuffer = await ctx.decodeAudioData(bytes.buffer.slice(0));

  const chain = createAcousticChain(ctx, mode);
  const source = ctx.createBufferSource();
  source.buffer = audioBuffer;
  source.connect(chain.input);

  let stopped = false;
  const stop = () => {
    if (stopped) return;
    stopped = true;
    try {
      source.stop();
    } catch {
      // ignore
    }
    chain.dispose();
    ctx.close().catch(() => {});
  };

  source.onended = () => {
    stop();
    onEnded?.();
  };

  source.start();
  return stop;
}
