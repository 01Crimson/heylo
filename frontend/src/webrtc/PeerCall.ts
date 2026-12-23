export type CallState = 'connecting' | 'connected' | 'reconnecting' | 'failed';
export type Quality = 'good' | 'fair' | 'poor' | 'unknown';

/** Small messages sent straight between the two browsers. Nothing here is stored. */
export type PeerMessage =
  | { type: 'chat'; id: string; text: string; name?: string }
  | { type: 'heart' }
  | { type: 'viewers'; count: number }
  | { type: 'typing' }
  | { type: 'media'; cam: boolean; mic: boolean };

interface Options {
  iceServers: RTCIceServer[];
  /** Relay only: the two people never learn each other's IP address. */
  relayOnly: boolean;
  /** The caller starts, and gives way when both sides speak at once. */
  caller: boolean;
  maxBitrate: number;
  stream: MediaStream;
  send: (signal: object) => void;
  onStream: (stream: MediaStream) => void;
  onState: (state: CallState) => void;
  onQuality: (quality: Quality) => void;
  onMessage: (message: PeerMessage) => void;
}

const CONNECT_TIMEOUT_MS = 25_000;
const RESTART_AFTER_MS = 3000;
const GIVE_UP_AFTER_MS = 30_000;

function parse(data: unknown): PeerMessage | null {
  try {
    if (typeof data !== 'string' || data.length > 4000) return null;
    const m = JSON.parse(data) as Record<string, unknown>;
    if (m.type === 'typing') return { type: 'typing' };
    if (m.type === 'heart') return { type: 'heart' };
    if (m.type === 'viewers') return { type: 'viewers', count: Number(m.count) || 0 };
    if (m.type === 'media') return { type: 'media', cam: m.cam === true, mic: m.mic === true };
    if (m.type === 'chat' && typeof m.text === 'string' && typeof m.id === 'string') {
      const name = typeof m.name === 'string' ? { name: m.name.slice(0, 40) } : {};
      return { type: 'chat', id: m.id.slice(0, 40), text: m.text.slice(0, 500), ...name };
    }
  } catch {
    /* not ours */
  }
  return null;
}

export class PeerCall {
  private readonly pc: RTCPeerConnection;
  private readonly channel: RTCDataChannel;
  private readonly remote = new MediaStream();
  private readonly pendingCandidates: RTCIceCandidateInit[] = [];
  private makingOffer = false;
  private ignoreOffer = false;
  private closed = false;
  private wasConnected = false;
  private lost: { packets: number; received: number } = { packets: 0, received: 0 };
  private giveUp: ReturnType<typeof setTimeout>;
  private restart: ReturnType<typeof setTimeout> | undefined;
  private readonly stats: ReturnType<typeof setInterval>;
  private queue: Promise<void> = Promise.resolve();
  private bitrate: number;

  constructor(private readonly options: Options) {
    const { iceServers, relayOnly, stream, caller } = options;
    this.bitrate = options.maxBitrate;
    this.pc = new RTCPeerConnection({
      iceServers,
      iceTransportPolicy: relayOnly ? 'relay' : 'all',
      bundlePolicy: 'max-bundle',
    });
    // A fixed ID, so neither side has to wait for the other to open the channel.
    this.channel = this.pc.createDataChannel('heylo', { negotiated: true, id: 0 });
    this.channel.onmessage = (event) => {
      const message = parse(event.data);
      if (message) options.onMessage(message);
    };

    // Both directions exist from the start, so a camera can be turned on later.
    for (const kind of ['audio', 'video'] as const) {
      const track = stream.getTracks().find((t) => t.kind === kind);
      if (caller) this.pc.addTransceiver(track ?? kind, { direction: 'sendrecv', streams: [stream] });
      else if (track) this.pc.addTrack(track, stream);
    }

    this.pc.ontrack = ({ track }) => {
      this.remote.addTrack(track);
      options.onStream(this.remote);
    };
    this.pc.onicecandidate = ({ candidate }) => {
      if (candidate) options.send({ candidate: candidate.toJSON() });
    };
    this.pc.onnegotiationneeded = () => void this.offer();
    this.pc.onconnectionstatechange = () => this.follow();
    this.giveUp = setTimeout(() => this.fail(), CONNECT_TIMEOUT_MS);
    this.stats = setInterval(() => void this.measure(), 3000);
  }

  private async offer() {
    // Only the caller opens the conversation; later either side may renegotiate.
    if (!this.options.caller && !this.pc.remoteDescription) return;
    try {
      this.makingOffer = true;
      await this.pc.setLocalDescription();
      this.options.send({ description: this.pc.localDescription });
    } catch {
      /* the connection closed meanwhile */
    } finally {
      this.makingOffer = false;
    }
  }

  /** Signals are handled strictly one after another, in the order they arrive. */
  receive(signal: unknown) {
    this.queue = this.queue.then(() => this.handle(signal)).catch(() => {});
  }

  private async handle(signal: unknown) {
    if (this.closed || typeof signal !== 'object' || signal === null) return;
    const { description, candidate } = signal as {
      description?: RTCSessionDescriptionInit;
      candidate?: RTCIceCandidateInit;
    };
    if (description) {
      const collision =
        description.type === 'offer' && (this.makingOffer || this.pc.signalingState !== 'stable');
      this.ignoreOffer = collision && !this.options.caller;
      if (this.ignoreOffer) return;
      await this.pc.setRemoteDescription(description);
      if (description.type === 'offer') {
        for (const transceiver of this.pc.getTransceivers()) {
          if (transceiver.direction === 'recvonly') transceiver.direction = 'sendrecv';
        }
        await this.pc.setLocalDescription();
        this.options.send({ description: this.pc.localDescription });
      }
      for (const waiting of this.pendingCandidates.splice(0)) await this.pc.addIceCandidate(waiting);
    } else if (candidate) {
      if (!this.pc.remoteDescription) this.pendingCandidates.push(candidate);
      else if (!this.ignoreOffer) await this.pc.addIceCandidate(candidate);
    }
  }

  private follow() {
    if (this.closed) return;
    const state = this.pc.connectionState;
    if (state === 'connected') {
      clearTimeout(this.giveUp);
      clearTimeout(this.restart);
      this.wasConnected = true;
      this.options.onState('connected');
      void this.limitBitrate(this.bitrate);
    } else if ((state === 'disconnected' || state === 'failed') && this.wasConnected) {
      this.options.onState('reconnecting');
      clearTimeout(this.giveUp);
      clearTimeout(this.restart);
      this.giveUp = setTimeout(() => this.fail(), GIVE_UP_AFTER_MS);
      const again = () => {
        if (this.closed || this.pc.connectionState === 'connected') return;
        if (this.options.caller) this.pc.restartIce();
        this.restart = setTimeout(again, 8000);
      };
      this.restart = setTimeout(again, state === 'failed' ? 0 : RESTART_AFTER_MS);
    } else if (state === 'failed') {
      this.fail();
    }
  }

  private fail() {
    if (!this.closed) this.options.onState('failed');
  }

  private async measure() {
    if (this.closed || this.pc.connectionState !== 'connected') return;
    let roundTrip = 0;
    let packets = 0;
    let received = 0;
    (await this.pc.getStats()).forEach((report) => {
      if (report.type === 'candidate-pair' && report.nominated && report.currentRoundTripTime) {
        roundTrip = report.currentRoundTripTime;
      }
      if (report.type === 'inbound-rtp') {
        packets += report.packetsLost ?? 0;
        received += report.packetsReceived ?? 0;
      }
    });
    const lost = Math.max(0, packets - this.lost.packets);
    const total = lost + Math.max(0, received - this.lost.received);
    this.lost = { packets, received };
    const loss = total > 0 ? lost / total : 0;
    const quality: Quality =
      loss > 0.08 || roundTrip > 0.6 ? 'poor' : loss > 0.03 || roundTrip > 0.3 ? 'fair' : 'good';
    this.options.onQuality(quality);
    // Step down quickly, and climb back slowly.
    const { maxBitrate } = this.options;
    const next =
      quality === 'poor'
        ? Math.max(150_000, this.bitrate * 0.6)
        : quality === 'good'
          ? Math.min(maxBitrate, this.bitrate * 1.15)
          : this.bitrate;
    if (Math.abs(next - this.bitrate) > 10_000) await this.limitBitrate(next);
  }

  private async limitBitrate(bitrate: number) {
    this.bitrate = bitrate;
    const sender = this.sender('video');
    if (!sender) return;
    const parameters = sender.getParameters();
    const [encoding] = parameters.encodings;
    if (!encoding) return;
    encoding.maxBitrate = Math.round(bitrate);
    encoding.scaleResolutionDownBy = bitrate < 350_000 ? 2 : 1;
    await sender.setParameters(parameters).catch(() => {});
  }

  private sender(kind: string) {
    return this.pc.getTransceivers().find((t) => t.receiver.track.kind === kind)?.sender;
  }

  /** Swaps the camera or microphone without interrupting the call. */
  async replaceTrack(kind: 'audio' | 'video', track: MediaStreamTrack | null) {
    await this.sender(kind)?.replaceTrack(track).catch(() => {});
  }

  sendMessage(message: PeerMessage): boolean {
    if (this.channel.readyState !== 'open') return false;
    this.channel.send(JSON.stringify(message));
    return true;
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    clearTimeout(this.giveUp);
    clearTimeout(this.restart);
    clearInterval(this.stats);
    this.channel.onmessage = null;
    this.pc.ontrack = null;
    this.pc.onicecandidate = null;
    this.pc.onnegotiationneeded = null;
    this.pc.onconnectionstatechange = null;
    this.remote.getTracks().forEach((track) => track.stop());
    this.pc.close();
  }
}
