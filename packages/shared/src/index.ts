export type PetAction = 'idle' | 'walk' | 'groom' | 'sleep' | 'happy';

export interface AnimationMeta {
  fps: number;
  loop: boolean;
  framesDir: string;
  flipX?: boolean;
  frameCount?: number;
}

export interface PetBehavior {
  walkSpeed: number;
  idleWeight: number;
  walkWeight: number;
  groomWeight: number;
  sleepWeight: number;
}

export interface PetProfile {
  id: string;
  name: string;
  createdAt: string;
  scale: number;
  animations: Partial<Record<PetAction, AnimationMeta>>;
  behavior: PetBehavior;
}

export const DEFAULT_BEHAVIOR: PetBehavior = {
  walkSpeed: 80,
  idleWeight: 40,
  walkWeight: 30,
  groomWeight: 15,
  sleepWeight: 15
};

export const ACTION_LABELS: Record<PetAction, string> = {
  idle: '待机',
  walk: '走路',
  groom: '舔毛',
  sleep: '睡觉',
  happy: '开心'
};

export const ACTION_HINTS: Record<PetAction, string> = {
  idle: '拍摄宠物安静待机的短视频，约 3-5 秒',
  walk: '拍摄宠物侧面走路的短视频，约 5 秒',
  groom: '拍摄宠物舔毛/理毛的短视频，约 5 秒',
  sleep: '拍摄宠物睡觉的短视频，约 5 秒',
  happy: '拍摄宠物被抚摸时开心的短视频，约 3 秒（可选）'
};

export const REQUIRED_ACTIONS: PetAction[] = ['idle', 'walk'];
export const OPTIONAL_ACTIONS: PetAction[] = ['groom', 'sleep', 'happy'];

export interface ProcessVideoOptions {
  input: string;
  action: PetAction;
  output: string;
  fps?: number;
  maxFrames?: number;
  targetHeight?: number;
}

export interface ProcessProgress {
  stage: 'extract' | 'remove_bg' | 'normalize' | 'pack' | 'done' | 'error';
  current: number;
  total: number;
  message: string;
}
