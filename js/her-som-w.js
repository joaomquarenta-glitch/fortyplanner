// Tira o som de um vídeo e guarda-o pequeno (Opus, mono), à parte para a página não encravar. Lê o ficheiro aos bocados: serve para vídeos de vários GB.
import { Input, Output, Conversion, BlobSource, BufferTarget, WebMOutputFormat, MP4, QTFF, MATROSKA, WEBM, MP3, WAVE, OGG, ADTS } from './midia.js';
const MAX = 45e6; // a conta aceita ficheiros até 50 MB
self.onmessage = async ({ data: { f } }) => {
  try {
    const input = new Input({ source: new BlobSource(f), formats: [MP4, QTFF, MATROSKA, WEBM, MP3, WAVE, OGG, ADTS] });
    if (!await input.getPrimaryAudioTrack()) { postMessage({ mal: 'sem-som' }); return; }
    const dur = await input.computeDuration(), target = new BufferTarget(), output = new Output({ format: new WebMOutputFormat(), target });
    const c = await Conversion.init({ input, output, showWarnings: false, tags: {}, video: { discard: true }, audio: { codec: 'opus', bitrate: Math.round(Math.min(40000, MAX * 8 / Math.max(1, dur))), numberOfChannels: 1, sampleRate: 48000, forceTranscode: true } });
    if (!c.isValid) { postMessage({ mal: 'formato' }); return; }
    let ult = 0; c.onProgress = (p) => { if (p - ult > .02) { ult = p; postMessage({ p }); } };
    await c.execute();
    postMessage({ b: new Blob([target.buffer], { type: 'audio/webm' }), dur });
  } catch (e) { postMessage({ mal: 'erro', nota: String(e && e.message) }); }
};
