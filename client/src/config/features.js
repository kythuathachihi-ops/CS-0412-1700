// Feature flags cho lộ trình nâng cấp có kiểm soát (không phá vỡ các module đang chạy).
export const FEATURES = Object.freeze({
  newNavigation: true,
  newRenderer: false,
  newCharacterSystem: true,
  newBombMode: false,
  newAudioSystem: true,
  useModularBootstrap: true,
  AI_V2: true,
  GAME_MODES: true,
  MULTIPLAYER_V2: true,
  SECURITY_AUDIT: true,
  SPECTATOR_3RD: true,
  REPLAY: true,
  PROFILE_SYNC: true,
  ONBOARDING: true,
});

export function isFeatureEnabled(name) {
  return !!FEATURES[name];
}
