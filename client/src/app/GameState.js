// Trạng thái phiên chơi tập trung cho client, tách khỏi logic khởi tạo ở main.js.
export const blankSelf = () => ({
  hp: 100,
  alive: false,
  weapon: 'rifle',
  reloading: false,
  ammo: { rifle: [30, 90], pistol: [12, 48], shotgun: [6, 24], knife: [0, 0] },
  money: 0,
  armor: 0,
  owned: ['pistol', 'knife'],
  nades: [0, 0],
});

export const blankRound = () => ({
  phase: 'lobby',
  round: 0,
  scoreA: 0,
  scoreB: 0,
  endAt: 0,
  winner: null,
  matchWinner: null,
  toWin: 8,
  bombPlanted: false,
  bombSite: '',
});

export function createGameState({ display = {}, mode = 'render', sens = 1 } = {}) {
  return {
    screen: 'menu', // menu | lobby | game
    mode,
    me: { id: 0, team: null, token: '', pin: '', host: false },
    serverUrl: '',
    room: null,
    roster: new Map(),
    round: blankRound(),
    self: blankSelf(),
    locked: false,
    mouseDown: false,
    fireLatched: false,
    emptyClicked: false,
    nextFireAt: 0,
    lastSend: 0,
    reconnecting: false,
    specIdx: 0,
    camSet: false,
    menuT: 0,
    stepT: 0,
    sens,
    scoped: false, // đang nhìn qua ống ngắm
    zoomT: 0, // mức thu phóng hiện tại 0..1
    zoomFov: 22, // góc nhìn dọc đích khi nhắm (22 = ống ngắm bắn tỉa, lớn hơn = nhắm qua thước ngắm)
    zoomScope: true, // true: nhìn qua ống ngắm bắn tỉa (hiện thước chia); false: nhắm thường
    nadeAim: null, // 'frag' | 'smoke' khi đang giữ phím canh ném
    spray: 0, // ước lượng số phát liên tiếp để vẽ tâm ngắm nở ra (server mới là bên quyết định tản đạn thật)
    lastShotMs: 0,
    quality: 'auto',
    alpha: 0, // hệ số nội suy hình ảnh giữa 2 bước vật lý
    display: { width: 1280, height: 720, scaleFactor: 1, refreshRate: 0, hasHost: false, ...display },
    refreshHz: 0,
    capMs: 0,
    benchText: '',
    enterAt: 0,
    loadMs: 0,
    shake: 0,
    wxKey: '',
    mapId: '',
    settings: null,
  };
}

export function resetMatchState(S) {
  S.self = blankSelf();
  S.round = blankRound();
  S.scoped = false;
  S.zoomT = 0;
  S.nadeAim = null;
  S.mouseDown = false;
  S.fireLatched = false;
  S.emptyClicked = false;
  S.shake = 0;
}
