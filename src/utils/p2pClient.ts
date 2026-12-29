import type {ActiveSpin, BattlePhase, CutInEvent, FinishType, MatchFormat, RoundResult} from '../types/game';

export type P2PRole = 'host' | 'guest' | null;

export interface NetFighterState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  vy: number;
  hopY: number;
  hopVy: number;
  angle: number;
  rpm: number;
  maxRpm: number;
  burst: number;
  special: number;
  awakening: number;
  isAwakened: boolean;
  awakened: boolean;
  activeSpin: ActiveSpin;
  mode: 'NORMAL' | 'ATTACK' | 'STAMINA' | 'DEFENSE';
  engineGearReady: boolean;
  engineGearActive: boolean;
  xDashTimer: number;
  avatarTimer: number;
  isBurst: boolean;
  isOut: boolean;
  outReason: FinishType | null;
}

export interface NetBattleSnapshot {
  phase: BattlePhase;
  round: number;
  p1Score: number;
  p2Score: number;
  elapsedSec: number;
  countdownLabel: string;
  arenaTheme: string;
  matchWinner: 0 | 1 | null;
  lastResult: RoundResult | null;
  cutIn: CutInEvent | null;
  p1: NetFighterState;
  p2: NetFighterState;
}

export interface P2PLobbyState {
  connected: boolean;
  role: P2PRole;
  roomCode: string | null;
  peerConnected: boolean;
  peerBeyId: string | null;
  peerLauncherId: string | null;
  error: string | null;
}

type MessageListener = (msg: Record<string, any>) => void;

class P2PClient {
  private ws: WebSocket | null = null;
  private listeners = new Set<MessageListener>();
  private stateListeners = new Set<(state: P2PLobbyState) => void>();
  private reconnectTimer: number | null = null;
  private pendingQueue: unknown[] = [];

  public state: P2PLobbyState = {
    connected: false,
    role: null,
    roomCode: null,
    peerConnected: false,
    peerBeyId: null,
    peerLauncherId: null,
    error: null,
  };

  private emitState() {
    const snap = {...this.state};
    this.stateListeners.forEach((fn) => fn(snap));
  }

  public onStateChange(fn: (state: P2PLobbyState) => void): () => void {
    this.stateListeners.add(fn);
    fn({...this.state});
    return () => {
      this.stateListeners.delete(fn);
    };
  }

  public onMessage(fn: MessageListener): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  public connect() {
    if (
      this.ws &&
      (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws`;
    try {
      const ws = new WebSocket(url);
      this.ws = ws;

      ws.onopen = () => {
        this.state.connected = true;
        this.state.error = null;
        this.emitState();
        while (this.pendingQueue.length > 0) {
          const item = this.pendingQueue.shift();
          ws.send(JSON.stringify(item));
        }
      };

      ws.onmessage = (ev) => {
        let msg: Record<string, any>;
        try {
          msg = JSON.parse(String(ev.data));
        } catch {
          return;
        }
        switch (msg.type) {
          case 'room_created':
            this.state.role = 'host';
            this.state.roomCode = String(msg.code);
            this.state.peerConnected = false;
            this.state.error = null;
            this.emitState();
            break;
          case 'room_joined':
            this.state.role = 'guest';
            this.state.roomCode = String(msg.code);
            this.state.peerConnected = true;
            this.state.peerBeyId = msg.peer?.beyId ?? null;
            this.state.peerLauncherId = msg.peer?.launcherId ?? null;
            this.state.error = null;
            this.emitState();
            break;
          case 'peer_joined':
            this.state.peerConnected = true;
            this.state.peerBeyId = msg.peer?.beyId ?? null;
            this.state.peerLauncherId = msg.peer?.launcherId ?? null;
            this.state.error = null;
            this.emitState();
            break;
          case 'peer_loadout':
            this.state.peerBeyId = msg.beyId ?? this.state.peerBeyId;
            this.state.peerLauncherId = msg.launcherId ?? this.state.peerLauncherId;
            this.emitState();
            break;
          case 'peer_left':
            this.state.peerConnected = false;
            this.state.peerBeyId = null;
            this.state.peerLauncherId = null;
            if (this.state.role === 'guest') {
              this.state.role = null;
              this.state.roomCode = null;
            }
            this.state.error = String(msg.reason ?? '상대 연결이 끊겼습니다.');
            this.emitState();
            break;
          case 'error':
            this.state.error = String(msg.message ?? '연결 오류가 발생했습니다.');
            this.emitState();
            break;
        }
        this.listeners.forEach((fn) => fn(msg));
      };

      ws.onclose = () => {
        this.state.connected = false;
        this.emitState();
        this.ws = null;
        if (this.reconnectTimer) window.clearTimeout(this.reconnectTimer);
        if (this.state.roomCode) {
          this.reconnectTimer = window.setTimeout(() => this.connect(), 2000);
        }
      };

      ws.onerror = () => {
        this.state.error = '서버 연결에 실패했습니다.';
        this.emitState();
      };
    } catch {
      this.state.error = 'WebSocket을 시작할 수 없습니다.';
      this.emitState();
    }
  }

  public send(payload: unknown) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    } else if (this.ws && this.ws.readyState === WebSocket.CONNECTING) {
      this.pendingQueue.push(payload);
    } else {
      this.connect();
      this.pendingQueue.push(payload);
    }
  }

  public createRoom(beyId: string, launcherId: string, matchFormat: MatchFormat) {
    this.state.error = null;
    this.emitState();
    this.send({type: 'create_room', beyId, launcherId, matchFormat});
  }

  public joinRoom(code: string, beyId: string, launcherId: string) {
    this.state.error = null;
    this.emitState();
    this.send({type: 'join_room', code: code.trim().toUpperCase(), beyId, launcherId});
  }

  public updateLoadout(beyId: string, launcherId: string, matchFormat?: MatchFormat) {
    if (!this.state.roomCode) return;
    this.send({type: 'update_loadout', beyId, launcherId, matchFormat});
  }

  public startMatch() {
    this.send({type: 'start_match'});
  }

  public sendLaunch(side: 0 | 1, input: {power: number; angleRad: number; spinChoice: ActiveSpin}) {
    this.send({type: 'peer_launch', side, input});
  }

  public sendInput(keys: {left: boolean; right: boolean; up: boolean; down: boolean}) {
    this.send({type: 'peer_input', keys});
  }

  public sendAction(action: 'special' | 'summon' | 'ultimate' | 'engineGear' | 'mode') {
    this.send({type: 'peer_action', action});
  }

  public sendNetState(snapshot: NetBattleSnapshot) {
    this.send({type: 'net_state', snapshot});
  }

  public sendNextRound() {
    this.send({type: 'next_round'});
  }

  public sendRematch() {
    this.send({type: 'rematch'});
  }

  public leaveRoom() {
    if (this.state.roomCode) {
      this.send({type: 'leave_room'});
    }
    this.state.role = null;
    this.state.roomCode = null;
    this.state.peerConnected = false;
    this.state.peerBeyId = null;
    this.state.peerLauncherId = null;
    this.state.error = null;
    this.emitState();
  }
}

export const p2pClient = new P2PClient();
