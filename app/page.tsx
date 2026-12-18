"use client";

import React, { useEffect, useRef, useState, useCallback, useMemo } from "react";
import { io, Socket } from "socket.io-client";

/* ----------------------------------------------------------------------- *
 * Types & Interfaces
 * ----------------------------------------------------------------------- */

type Stage = "setup" | "waiting" | "joining" | "booth" | "review";

export interface VirtualBg {
  id: string;
  name: string;
  imageUrl: string;
  thumbnail: string;
  category: "rooftop" | "cozy" | "night" | "beach" | "sakura" | "cafe" | "retro" | "galaxy" | "studio" | "noir";
}

export interface ArFilter {
  id: string;
  name: string;
  icon: string;
  type:
    | "none"
    | "bunny"
    | "cat"
    | "halo"
    | "devil"
    | "heart_glasses"
    | "shades"
    | "blush"
    | "star_eyes"
    | "flower_crown"
    | "puppy"
    | "party_hat"
    | "tiara"
    | "kiss_marks"
    | "coquette_bow"
    | "bear";
}

export interface BoothTheme {
  id: string;
  name: string;
  paperColor: string;
  textColor: string;
  accentColor: string;
  borderColor: string;
  stripStyle: "photoism-white" | "midnight-black" | "kodak-film" | "pastel-pink" | "lavender" | "retro-90s" | "luxury-gold";
  caption: string;
}

export type StripLayout = "4-cut" | "3-cut" | "2x2-grid" | "polaroid-single";

export interface Sticker {
  id: string;
  content: string;
  type: "emoji" | "phrase";
  x: number;
  y: number;
  size: number;
  rotation: number;
}

export interface ShotItem {
  id: string;
  dataUrl: string;
  timestamp: number;
}

export interface TrackedFace {
  detected: boolean;
  forehead: { x: number; y: number };
  center: { x: number; y: number };
  leftEye: { x: number; y: number };
  rightEye: { x: number; y: number };
  leftCheek: { x: number; y: number };
  rightCheek: { x: number; y: number };
  nose: { x: number; y: number };
  scale: number;
  rotationDeg: number;
}

type FaceTrackingUpdate = Pick<TrackedFace, "detected" | "forehead" | "scale" | "rotationDeg">;

function isFaceTrackingUpdate(value: unknown): value is FaceTrackingUpdate {
  if (!value || typeof value !== "object") return false;
  const update = value as Partial<FaceTrackingUpdate>;
  const foreheadX = update.forehead?.x;
  const foreheadY = update.forehead?.y;
  const scale = update.scale;
  const rotationDeg = update.rotationDeg;
  return (
    typeof update.detected === "boolean" &&
    typeof foreheadX === "number" &&
    Number.isFinite(foreheadX) &&
    foreheadX >= 0 &&
    foreheadX <= 100 &&
    typeof foreheadY === "number" &&
    Number.isFinite(foreheadY) &&
    foreheadY >= 0 &&
    foreheadY <= 100 &&
    typeof scale === "number" &&
    Number.isFinite(scale) &&
    scale > 0 &&
    scale <= 3 &&
    typeof rotationDeg === "number" &&
    Number.isFinite(rotationDeg) &&
    Math.abs(rotationDeg) <= 180
  );
}

interface PosePoint {
  x: number;
  y: number;
  visibility: number;
}

interface TrackedPose {
  detected: boolean;
  leftShoulder: PosePoint;
  rightShoulder: PosePoint;
  leftElbow: PosePoint;
  rightElbow: PosePoint;
  leftWrist: PosePoint;
  rightWrist: PosePoint;
}

interface BodyEffect {
  id: string;
  name: string;
  icon: string;
  type: "none" | "angel_wings" | "flower_sleeves" | "heart_trail" | "wrist_sparkles" | "glow_bracelets" | "bow_tie";
}

/* ----------------------------------------------------------------------- *
 * Real Pinterest Aesthetic Photographic Backgrounds
 * ----------------------------------------------------------------------- */

const PINTEREST_BACKGROUNDS: VirtualBg[] = [
  {
    id: "rooftop",
    name: "Rooftop Clouds",
    imageUrl: "https://images.unsplash.com/photo-1534447677768-be436bb09401?w=1400&q=85&auto=format&fit=crop",
    thumbnail: "https://images.unsplash.com/photo-1534447677768-be436bb09401?w=120&q=70&auto=format&fit=crop",
    category: "rooftop",
  },
  {
    id: "bedroom",
    name: "Cozy Fairy Room",
    imageUrl: "https://images.unsplash.com/photo-1513694203232-719a280e022f?w=1400&q=85&auto=format&fit=crop",
    thumbnail: "https://images.unsplash.com/photo-1513694203232-719a280e022f?w=120&q=70&auto=format&fit=crop",
    category: "cozy",
  },
  {
    id: "tokyo",
    name: "Tokyo Neon Dusk",
    imageUrl: "https://images.unsplash.com/photo-1503899036084-c55cdd92da26?w=1400&q=85&auto=format&fit=crop",
    thumbnail: "https://images.unsplash.com/photo-1503899036084-c55cdd92da26?w=120&q=70&auto=format&fit=crop",
    category: "night",
  },
  {
    id: "beach",
    name: "Sunset Beach",
    imageUrl: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1400&q=85&auto=format&fit=crop",
    thumbnail: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=120&q=70&auto=format&fit=crop",
    category: "beach",
  },
  {
    id: "sakura",
    name: "Cherry Blossoms",
    imageUrl: "https://images.unsplash.com/photo-1522383225653-ed111181a951?w=1400&q=85&auto=format&fit=crop",
    thumbnail: "https://images.unsplash.com/photo-1522383225653-ed111181a951?w=120&q=70&auto=format&fit=crop",
    category: "sakura",
  },
  {
    id: "cafe",
    name: "Korean Cafe",
    imageUrl: "https://images.unsplash.com/photo-1554118811-1e0d58224f24?w=1400&q=85&auto=format&fit=crop",
    thumbnail: "https://images.unsplash.com/photo-1554118811-1e0d58224f24?w=120&q=70&auto=format&fit=crop",
    category: "cafe",
  },
  {
    id: "retro",
    name: "Retro 90s Room",
    imageUrl: "https://images.unsplash.com/photo-1518895949257-7621c3c786d7?w=1400&q=85&auto=format&fit=crop",
    thumbnail: "https://images.unsplash.com/photo-1518895949257-7621c3c786d7?w=120&q=70&auto=format&fit=crop",
    category: "retro",
  },
  {
    id: "galaxy",
    name: "Starry Galaxy",
    imageUrl: "https://images.unsplash.com/photo-1506703719100-a0f3a48c0f86?w=1400&q=85&auto=format&fit=crop",
    thumbnail: "https://images.unsplash.com/photo-1506703719100-a0f3a48c0f86?w=120&q=70&auto=format&fit=crop",
    category: "galaxy",
  },
  {
    id: "studio-white",
    name: "Studio White",
    imageUrl: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=1400&q=85&auto=format&fit=crop",
    thumbnail: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=120&q=70&auto=format&fit=crop",
    category: "studio",
  },
  {
    id: "noir",
    name: "Velvet Noir",
    imageUrl: "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=1400&q=85&auto=format&fit=crop",
    thumbnail: "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=120&q=70&auto=format&fit=crop",
    category: "noir",
  },
];

const AR_FILTERS: ArFilter[] = [
  { id: "none", name: "None", icon: "✕", type: "none" },
  { id: "bunny", name: "Bunny", icon: "🐰", type: "bunny" },
  { id: "cat", name: "Kitty", icon: "🐱", type: "cat" },
  { id: "halo", name: "Angel", icon: "😇", type: "halo" },
  { id: "devil", name: "Devil", icon: "😈", type: "devil" },
  { id: "heart_glasses", name: "Heart Shades", icon: "💕", type: "heart_glasses" },
  { id: "shades", name: "Cool Shades", icon: "🕶️", type: "shades" },
  { id: "blush", name: "Blush", icon: "🌸", type: "blush" },
  { id: "star_eyes", name: "Star Eyes", icon: "✨", type: "star_eyes" },
  { id: "flower_crown", name: "Crown", icon: "💐", type: "flower_crown" },
  { id: "puppy", name: "Puppy", icon: "🐶", type: "puppy" },
  { id: "party_hat", name: "Party Hat", icon: "🥳", type: "party_hat" },
  { id: "tiara", name: "Tiara", icon: "👑", type: "tiara" },
  { id: "kiss_marks", name: "Kisses", icon: "💋", type: "kiss_marks" },
  { id: "coquette_bow", name: "Bow", icon: "🎀", type: "coquette_bow" },
  { id: "bear", name: "Bear", icon: "🐻", type: "bear" },
];

const BODY_EFFECTS: BodyEffect[] = [
  { id: "none", name: "None", icon: "✕", type: "none" },
  { id: "angel-wings", name: "Angel Wings", icon: "🪽", type: "angel_wings" },
  { id: "flower-sleeves", name: "Flower Sleeves", icon: "🌸", type: "flower_sleeves" },
  { id: "heart-trail", name: "Heart Trail", icon: "💖", type: "heart_trail" },
  { id: "wrist-sparkles", name: "Wrist Sparkles", icon: "✨", type: "wrist_sparkles" },
  { id: "glow-bracelets", name: "Glow Bracelets", icon: "💫", type: "glow_bracelets" },
  { id: "bow-tie", name: "Bow Tie", icon: "🎀", type: "bow_tie" },
];

const BOOTH_THEMES: BoothTheme[] = [
  {
    id: "photoism",
    name: "Photoism Clean",
    paperColor: "#ffffff",
    textColor: "#18181b",
    accentColor: "#ec4899",
    borderColor: "#e4e4e7",
    stripStyle: "photoism-white",
    caption: "ONLINE PHOTOBOOTH · SEOUL EDITION",
  },
  {
    id: "midnight",
    name: "Midnight Noir",
    paperColor: "#09090b",
    textColor: "#f4f4f5",
    accentColor: "#38bdf8",
    borderColor: "#27272a",
    stripStyle: "midnight-black",
    caption: "MILES APART, CLOSE AT HEART",
  },
  {
    id: "kodak",
    name: "Vintage Film 35mm",
    paperColor: "#18181b",
    textColor: "#fbbf24",
    accentColor: "#f59e0b",
    borderColor: "#f59e0b",
    stripStyle: "kodak-film",
    caption: "KODAK GOLD 200 · 35MM CUT",
  },
  {
    id: "coquette",
    name: "Coquette Pink",
    paperColor: "#fff1f2",
    textColor: "#881337",
    accentColor: "#fb7185",
    borderColor: "#fecdd3",
    stripStyle: "pastel-pink",
    caption: "TOGETHER WITH YOU ♡",
  },
  {
    id: "lavender",
    name: "Lavender Cloud",
    paperColor: "#f5f3ff",
    textColor: "#4c1d95",
    accentColor: "#a855f7",
    borderColor: "#ddd6fe",
    stripStyle: "lavender",
    caption: "SAME SKY, TWO WINDOWS",
  },
  {
    id: "retro",
    name: "Retro 90s Pop",
    paperColor: "#fef08a",
    textColor: "#172554",
    accentColor: "#ec4899",
    borderColor: "#06b6d4",
    stripStyle: "retro-90s",
    caption: "PHOTOBOOTH DATE · 90S EDITION",
  },
  {
    id: "gold",
    name: "Luxury Gold",
    paperColor: "#171717",
    textColor: "#fef08a",
    accentColor: "#d97706",
    borderColor: "#ca8a04",
    stripStyle: "luxury-gold",
    caption: "OUR TIMELESS MOMENT",
  },
];

const CUTE_STICKERS = [
  "💖", "✨", "🎀", "🧸", "🌸", "💌", "🍓", "💍", "🍒", "🪩", "🦋", "🎂", "💋", "🐱", "🐰", "⭐"
];

const STICKER_PHRASES = [
  "together forever ♡",
  "my favorite person",
  "long distance date",
  "xoxo",
  "cuties 📸",
  "same sky ♡",
  "you & me",
];

const POSE_PROMPTS = [
  "Make a heart together!",
  "Point at your person!",
  "Give each other a look!",
  "Your silliest faces!",
];

const ICE_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
    { urls: "stun:stun.relay.metered.ca:80" },
    {
      urls: "turn:global.relay.metered.ca:80",
      username: "8b3d6a843587e3675883640d",
      credential: "6BdZIExJu1RAizoq",
    },
  ],
};

const SIGNALING_URL = process.env.NEXT_PUBLIC_SIGNALING_URL || "http://localhost:4000";

function randomCode() {
  const chars = "abcdefghjkmnpqrstuvwxyz23456789";
  let out = "";
  for (let i = 0; i < 5; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

/* ----------------------------------------------------------------------- *
 * Audio Synth (Web Audio API)
 * ----------------------------------------------------------------------- */

function playSound(type: "shutter" | "beep" | "cancel") {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();

    if (type === "beep") {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = "sine";
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      gain.gain.setValueAtTime(0.35, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.15);
      osc.start();
      osc.stop(ctx.currentTime + 0.15);
    } else if (type === "shutter") {
      const bufferSize = ctx.sampleRate * 0.08;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(1400, ctx.currentTime);
      const gain = ctx.createGain();
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      gain.gain.setValueAtTime(0.7, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.08);
      noise.start();

      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(360, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(70, ctx.currentTime + 0.12);
      oscGain.gain.setValueAtTime(0.6, ctx.currentTime);
      oscGain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.12);
      osc.connect(oscGain);
      oscGain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.12);
    } else if (type === "cancel") {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(300, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(150, ctx.currentTime + 0.2);
      gain.gain.setValueAtTime(0.3, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.2);
      osc.start();
      osc.stop(ctx.currentTime + 0.2);
    }
  } catch (e) {}
}

/* ----------------------------------------------------------------------- *
 * Universal MediaPipe Asset Locator (Fixes CDN Cross-Resolution Bug)
 * ----------------------------------------------------------------------- */

function locateMediaPipeAsset(file: string): string {
  if (file.includes("pose")) {
    return `https://cdn.jsdelivr.net/npm/@mediapipe/pose/${file}`;
  }
  if (file.includes("face_mesh") || file.includes("face")) {
    return `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${file}`;
  }
  if (file.includes("selfie_segmentation") || file.includes("selfie")) {
    return `https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation/${file}`;
  }
  return `https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation/${file}`;
}

/* ----------------------------------------------------------------------- *
 * Main Photobooth Component
 * ----------------------------------------------------------------------- */

export default function OnlinePhotobooth() {
  // Session State
  const [stage, setStage] = useState<Stage>("setup");
  const [roomCode, setRoomCode] = useState("");
  const [joinInput, setJoinInput] = useState("");
  const [showJoin, setShowJoin] = useState(false);
  const [connected, setConnected] = useState(false);
  const [partnerLeft, setPartnerLeft] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Customization Options
  const [activeBg, setActiveBg] = useState<VirtualBg>(PINTEREST_BACKGROUNDS[0]);
  const [activeFilter, setActiveFilter] = useState<ArFilter>(AR_FILTERS[0]);
  const [partnerFilter, setPartnerFilter] = useState<ArFilter>(AR_FILTERS[0]);
  const [theme, setTheme] = useState<BoothTheme>(BOOTH_THEMES[0]);
  const [layout, setLayout] = useState<StripLayout>("4-cut");
  const [customCaption, setCustomCaption] = useState(BOOTH_THEMES[0].caption);
  const [dateStamp, setDateStamp] = useState(
    new Date().toLocaleDateString("en-US", { year: "numeric", month: "2-digit", day: "2-digit" }).replace(/\//g, ".")
  );

  // Camera Framing & Toggles
  const [localMirror, setLocalMirror] = useState(true);
  const [remoteMirror, setRemoteMirror] = useState(false);
  const [showGrid, setShowGrid] = useState(false);
  const [coupleProximity, setCoupleProximity] = useState(16);

  // Multi-Shot Capturing Pipeline with Cancellation
  const [capturedShots, setCapturedShots] = useState<ShotItem[]>([]);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [currentShotIndex, setCurrentShotIndex] = useState<number>(-1);
  const [flashActive, setFlashActive] = useState(false);
  const [isCapturingSequence, setIsCapturingSequence] = useState(false);
  const cancelShootRef = useRef(false);

  // Stickers on Final Strip
  const [stickers, setStickers] = useState<Sticker[]>([]);

  // Face Tracking Data (Real-time MediaPipe FaceMesh)
  const [trackedFace, setTrackedFace] = useState<TrackedFace>({
    detected: false,
    forehead: { x: 50, y: 22 },
    center: { x: 50, y: 40 },
    leftEye: { x: 42, y: 36 },
    rightEye: { x: 58, y: 36 },
    leftCheek: { x: 35, y: 46 },
    rightCheek: { x: 65, y: 46 },
    nose: { x: 50, y: 42 },
    scale: 1.0,
    rotationDeg: 0,
  });
  const [poseDetected, setPoseDetected] = useState(false);
  const [activeBodyEffect, setActiveBodyEffect] = useState<BodyEffect>(BODY_EFFECTS[0]);

  // DOM & WebRTC Refs
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const iceConfigRef = useRef<RTCConfiguration>(ICE_CONFIG);
  const candidateQueueRef = useRef<RTCIceCandidateInit[]>([]);
  const socketRef = useRef<Socket | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const dataChannelRef = useRef<RTCDataChannel | null>(null);
  const remoteTrackedFaceRef = useRef<FaceTrackingUpdate>({
    detected: false,
    forehead: { x: 50, y: 22 },
    scale: 1,
    rotationDeg: 0,
  });
  const lastFaceSyncAtRef = useRef(0);
  const finalCanvasRef = useRef<HTMLCanvasElement>(null);
  const liveCanvasRef = useRef<HTMLCanvasElement>(null);
  const [finalExportUrl, setFinalExportUrl] = useState<string | null>(null);

  // MediaPipe Selfie Segmentation (Background Removal)
  const segMaskRef = useRef<HTMLCanvasElement | null>(null);
  const remoteSegMaskRef = useRef<HTMLCanvasElement | null>(null);
  const tmpSegCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const tmpRemoteSegCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const segmentationTargetRef = useRef<"local" | "remote">("local");
  const bgImageRef = useRef<HTMLImageElement | null>(null);
  const bgImageLoadedRef = useRef(false);

  // Couple Compositing Controls
  const [localScale, setLocalScale] = useState(1.0);
  const [localOffsetX, setLocalOffsetX] = useState(-15);
  const [localOffsetY, setLocalOffsetY] = useState(5);
  const [remoteScale, setRemoteScale] = useState(1.0);
  const [remoteOffsetX, setRemoteOffsetX] = useState(15);
  const [remoteOffsetY, setRemoteOffsetY] = useState(5);
  const [coupleGap, setCoupleGap] = useState(0);
  const [segReady, setSegReady] = useState(false);

  // Sync refs
  const activeBgRef = useRef(activeBg);
  activeBgRef.current = activeBg;
  const activeFilterRef = useRef(activeFilter);
  activeFilterRef.current = activeFilter;
  const themeRef = useRef(theme);
  themeRef.current = theme;
  const layoutRef = useRef(layout);
  layoutRef.current = layout;
  const localMirrorRef = useRef(localMirror);
  localMirrorRef.current = localMirror;
  const trackedFaceRef = useRef(trackedFace);
  const activeBodyEffectRef = useRef(activeBodyEffect);
  activeBodyEffectRef.current = activeBodyEffect;
  const trackedPoseRef = useRef<TrackedPose>({
    detected: false,
    leftShoulder: { x: 0.4, y: 0.35, visibility: 0 },
    rightShoulder: { x: 0.6, y: 0.35, visibility: 0 },
    leftElbow: { x: 0.35, y: 0.5, visibility: 0 },
    rightElbow: { x: 0.65, y: 0.5, visibility: 0 },
    leftWrist: { x: 0.3, y: 0.65, visibility: 0 },
    rightWrist: { x: 0.7, y: 0.65, visibility: 0 },
  });
  const localScaleRef = useRef(localScale);
  localScaleRef.current = localScale;
  const localOffsetXRef = useRef(localOffsetX);
  localOffsetXRef.current = localOffsetX;
  const localOffsetYRef = useRef(localOffsetY);
  localOffsetYRef.current = localOffsetY;
  const remoteScaleRef = useRef(remoteScale);
  remoteScaleRef.current = remoteScale;
  const remoteOffsetXRef = useRef(remoteOffsetX);
  remoteOffsetXRef.current = remoteOffsetX;
  const remoteOffsetYRef = useRef(remoteOffsetY);
  remoteOffsetYRef.current = remoteOffsetY;
  const coupleGapRef = useRef(coupleGap);
  coupleGapRef.current = coupleGap;

  const resetPeerConnection = useCallback(() => {
    const connection = pcRef.current;
    pcRef.current = null;
    dataChannelRef.current = null;
    remoteStreamRef.current = null;
    candidateQueueRef.current = [];
    remoteTrackedFaceRef.current = {
      detected: false,
      forehead: { x: 50, y: 22 },
      scale: 1,
      rotationDeg: 0,
    };
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
    connection?.close();
    setConnected(false);
  }, []);

  const sendPeerMessage = useCallback((data: unknown) => {
    const channel = dataChannelRef.current;
    if (!channel || channel.readyState !== "open" || channel.bufferedAmount > 16_384) return;
    try {
      channel.send(JSON.stringify(data));
    } catch (error) {
      console.warn("Could not sync booth state with partner:", error);
    }
  }, []);

  /* ----------------------------------------------------------------------- *
   * Preload Background Image for Canvas Rendering
   * ----------------------------------------------------------------------- */

  useEffect(() => {
    bgImageLoadedRef.current = false;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = activeBg.imageUrl;
    img.onload = () => {
      bgImageRef.current = img;
      bgImageLoadedRef.current = true;
    };
    img.onerror = () => {
      bgImageRef.current = null;
      bgImageLoadedRef.current = false;
    };
  }, [activeBg]);

  /* ----------------------------------------------------------------------- *
   * Robust Camera Activation & Mounting Fix
   * ----------------------------------------------------------------------- */

  const startCamera = useCallback(async () => {
    setErrorMsg(null);
    try {
      // If we already have a live track, reuse it
      if (localStreamRef.current && localStreamRef.current.active) {
        setCameraActive(true);
        if (localVideoRef.current && localVideoRef.current.srcObject !== localStreamRef.current) {
          localVideoRef.current.srcObject = localStreamRef.current;
          await localVideoRef.current.play().catch(() => {});
        }
        return localStreamRef.current;
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" },
        audio: false,
      });

      localStreamRef.current = stream;
      setCameraActive(true);

      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
        await localVideoRef.current.play().catch(() => {});
      }
      return stream;
    } catch (err: any) {
      console.error("Camera access error:", err);
      setErrorMsg("Camera access denied or unavailable. Please enable webcam permissions.");
      setCameraActive(false);
      throw err;
    }
  }, []);

  // Persistent camera attachment whenever video element mounts or stage changes
  useEffect(() => {
    let checkInterval: any;
    if (stage === "booth") {
      const attachVideo = async () => {
        if (!localStreamRef.current || !localStreamRef.current.active) {
          try {
            await startCamera();
          } catch (e) {}
        }
        if (localVideoRef.current && localStreamRef.current) {
          if (localVideoRef.current.srcObject !== localStreamRef.current) {
            localVideoRef.current.srcObject = localStreamRef.current;
            await localVideoRef.current.play().catch(() => {});
          }
          setCameraActive(true);
        }
      };
      attachVideo();
      checkInterval = setInterval(attachVideo, 800);
    }
    return () => {
      if (checkInterval) clearInterval(checkInterval);
    };
  }, [stage, startCamera]);

  /* ----------------------------------------------------------------------- *
   * Real-time MediaPipe FaceMesh Face Tracking Engine
   * ----------------------------------------------------------------------- */

  useEffect(() => {
    let faceMeshInstance: any = null;
    let animId: number;
    let isCancelled = false;
    let hasSmoothedFace = false;
    let isUiFaceDetected = false;
    let lastSeenAt = 0;
    let lastResultAt = 0;
    let lastVideoTime = -1;

    const publishFaceUpdate = (face: FaceTrackingUpdate) => {
      const now = performance.now();
      if (now - lastFaceSyncAtRef.current < 66) return;
      lastFaceSyncAtRef.current = now;
      sendPeerMessage({ type: "face_update", face });
    };

    // Load MediaPipe FaceMesh from high-speed CDN
    const loadFaceMeshScript = async () => {
      if (!(window as any).FaceMesh) {
        const script = document.createElement("script");
        script.src = "https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/face_mesh.js";
        script.async = true;
        document.head.appendChild(script);
        await new Promise<void>((resolve, reject) => {
          script.onload = () => resolve();
          script.onerror = () => reject(new Error("Could not load the MediaPipe FaceMesh script."));
        });
      }

      if (isCancelled || !(window as any).FaceMesh) return;

      try {
        const FaceMeshClass = (window as any).FaceMesh;
        faceMeshInstance = new FaceMeshClass({
          locateFile: locateMediaPipeAsset,
        });

        faceMeshInstance.setOptions({
          maxNumFaces: 1,
          refineLandmarks: true,
          minDetectionConfidence: 0.6,
          minTrackingConfidence: 0.6,
        });

        // Smoothing buffer variables
        let smoothForehead = { x: 50, y: 22 };
        let smoothCenter = { x: 50, y: 40 };
        let smoothLeftEye = { x: 42, y: 36 };
        let smoothRightEye = { x: 58, y: 36 };
        let smoothLeftCheek = { x: 35, y: 46 };
        let smoothRightCheek = { x: 65, y: 46 };
        let smoothNose = { x: 50, y: 42 };
        let smoothScale = 1.0;
        let smoothRotation = 0;

        const clearStaleFace = (now: number) => {
          if (hasSmoothedFace && now - lastSeenAt > 250) {
            hasSmoothedFace = false;
            lastResultAt = 0;
            const staleFace = { ...trackedFaceRef.current, detected: false };
            trackedFaceRef.current = staleFace;
            publishFaceUpdate(staleFace);
            if (isUiFaceDetected) {
              isUiFaceDetected = false;
              setTrackedFace((current) => ({ ...current, detected: false }));
            }
          }
        };

        faceMeshInstance.onResults((results: any) => {
          if (isCancelled) return;
          const landmarks = results.multiFaceLandmarks?.[0];
          const now = performance.now();
          const requiredLandmarks = landmarks && landmarks.length > 454
            ? [landmarks[10], landmarks[1], landmarks[33], landmarks[263], landmarks[234], landmarks[454], landmarks[152]]
            : [];
          const hasValidFace = requiredLandmarks.length === 7 &&
            requiredLandmarks.every((point: any) => Number.isFinite(point?.x) && Number.isFinite(point?.y));
          if (hasValidFace) {
            const lm = landmarks;

            // Extract key 3D landmarks
            const rawForehead = lm[10]; // top of forehead
            const rawNose = lm[1]; // tip of nose
            const rawLeftEye = lm[33]; // outer left eye
            const rawRightEye = lm[263]; // outer right eye
            const rawLeftCheek = lm[234]; // left cheek
            const rawRightCheek = lm[454]; // right cheek
            const rawChin = lm[152]; // chin

            // Head tilt rotation (roll angle)
            const dx = (rawRightEye.x - rawLeftEye.x);
            const dy = (rawRightEye.y - rawLeftEye.y);
            const targetRot = Math.atan2(dy, dx) * (180 / Math.PI);

            // Head scale from temple-to-temple distance
            const cheekDist = Math.hypot(rawRightCheek.x - rawLeftCheek.x, rawRightCheek.y - rawLeftCheek.y);
            const targetScale = Math.max(0.65, Math.min(1.8, cheekDist / 0.35));

            // Percentage coordinates (0..100)
            const curForehead = { x: rawForehead.x * 100, y: rawForehead.y * 100 };
            const curCenter = { x: rawNose.x * 100, y: ((rawForehead.y + rawChin.y) / 2) * 100 };
            const curLeftEye = { x: rawLeftEye.x * 100, y: rawLeftEye.y * 100 };
            const curRightEye = { x: rawRightEye.x * 100, y: rawRightEye.y * 100 };
            const curLeftCheek = { x: rawLeftCheek.x * 100, y: rawLeftCheek.y * 100 };
            const curRightCheek = { x: rawRightCheek.x * 100, y: rawRightCheek.y * 100 };
            const curNose = { x: rawNose.x * 100, y: rawNose.y * 100 };

            if (!hasSmoothedFace) {
              smoothForehead = curForehead;
              smoothCenter = curCenter;
              smoothLeftEye = curLeftEye;
              smoothRightEye = curRightEye;
              smoothLeftCheek = curLeftCheek;
              smoothRightCheek = curRightCheek;
              smoothNose = curNose;
              smoothScale = targetScale;
              smoothRotation = targetRot;
              hasSmoothedFace = true;
            } else {
              // Keep smoothing consistent across frame rates while staying responsive to movement.
              const elapsed = Math.min(now - lastResultAt, 100);
              const alpha = 1 - Math.exp(-elapsed / 75);
              const smoothPoint = (previous: { x: number; y: number }, current: { x: number; y: number }) => ({
                x: previous.x * (1 - alpha) + current.x * alpha,
                y: previous.y * (1 - alpha) + current.y * alpha,
              });
              smoothForehead = smoothPoint(smoothForehead, curForehead);
              smoothCenter = smoothPoint(smoothCenter, curCenter);
              smoothLeftEye = smoothPoint(smoothLeftEye, curLeftEye);
              smoothRightEye = smoothPoint(smoothRightEye, curRightEye);
              smoothLeftCheek = smoothPoint(smoothLeftCheek, curLeftCheek);
              smoothRightCheek = smoothPoint(smoothRightCheek, curRightCheek);
              smoothNose = smoothPoint(smoothNose, curNose);
              smoothScale = smoothScale * (1 - alpha) + targetScale * alpha;
              const rotationDelta = ((targetRot - smoothRotation + 540) % 360) - 180;
              smoothRotation += rotationDelta * alpha;
            }
            lastResultAt = now;
            lastSeenAt = now;

            const nextFace: TrackedFace = {
              detected: true,
              forehead: smoothForehead,
              center: smoothCenter,
              leftEye: smoothLeftEye,
              rightEye: smoothRightEye,
              leftCheek: smoothLeftCheek,
              rightCheek: smoothRightCheek,
              nose: smoothNose,
              scale: smoothScale,
              rotationDeg: smoothRotation,
            };
            trackedFaceRef.current = nextFace;
            publishFaceUpdate(nextFace);
            if (!isUiFaceDetected) {
              isUiFaceDetected = true;
              setTrackedFace(nextFace);
            }
          } else {
            clearStaleFace(now);
          }
        });

        // Frame tracking loop
        const processFrame = async () => {
          if (!isCancelled) {
            clearStaleFace(performance.now());
            const vid = localVideoRef.current;
            if (vid && vid.readyState >= 2 && !vid.paused && vid.currentTime !== lastVideoTime) {
              lastVideoTime = vid.currentTime;
              try {
                await faceMeshInstance.send({ image: vid });
              } catch (err) {
                console.warn("FaceMesh frame processing notice:", err);
              }
            }
            animId = requestAnimationFrame(processFrame);
          }
        };
        processFrame();
      } catch (err) {
        console.warn("FaceMesh init notice:", err);
      }
    };

    if (stage === "booth") {
      loadFaceMeshScript().catch((err) => {
        if (!isCancelled) console.warn("FaceMesh script notice:", err);
      });
    }

    return () => {
      isCancelled = true;
      if (animId) cancelAnimationFrame(animId);
      trackedFaceRef.current = { ...trackedFaceRef.current, detected: false };
      setTrackedFace((current) => current.detected ? { ...current, detected: false } : current);
      if (faceMeshInstance) {
        try {
          faceMeshInstance.close();
        } catch (e) {}
      }
    };
  }, [stage, sendPeerMessage]);

  /* ----------------------------------------------------------------------- *
   * MediaPipe Pose — Local Shoulder, Arm, and Wrist Tracking
   * ----------------------------------------------------------------------- */

  useEffect(() => {
    let poseInstance: any = null;
    let animId: number;
    let isCancelled = false;
    let lastVideoTime = -1;
    let lastInferenceAt = 0;
    let lastSeenAt = 0;
    let smoothedPose: Omit<TrackedPose, "detected"> | null = null;
    let isUiPoseDetected = false;
    let hasLoggedFrameError = false;

    const clearStalePose = (now: number) => {
      if (smoothedPose && now - lastSeenAt > 350) {
        smoothedPose = null;
        trackedPoseRef.current = { ...trackedPoseRef.current, detected: false };
        if (isUiPoseDetected) {
          isUiPoseDetected = false;
          setPoseDetected(false);
        }
      }
    };

    const loadPoseScript = async () => {
      if (!(window as any).Pose) {
        const script = document.createElement("script");
        script.src = "https://cdn.jsdelivr.net/npm/@mediapipe/pose/pose.js";
        script.async = true;
        document.head.appendChild(script);
        await new Promise<void>((resolve, reject) => {
          script.onload = () => resolve();
          script.onerror = () => reject(new Error("Could not load the MediaPipe Pose script."));
        });
      }

      if (isCancelled || !(window as any).Pose) return;

      const PoseClass = (window as any).Pose;
      poseInstance = new PoseClass({ locateFile: locateMediaPipeAsset });
      poseInstance.setOptions({
        modelComplexity: 0,
        smoothLandmarks: true,
        enableSegmentation: false,
        minDetectionConfidence: 0.55,
        minTrackingConfidence: 0.55,
      });

      poseInstance.onResults((results: any) => {
        if (isCancelled) return;
        const landmarks = results.poseLandmarks;
        const now = performance.now();
        if (!landmarks || landmarks.length < 17) {
          clearStalePose(now);
          return;
        }

        const readPoint = (index: number, fallback: PosePoint): PosePoint => {
          const point = landmarks[index];
          if (!Number.isFinite(point?.x) || !Number.isFinite(point?.y)) return { ...fallback, visibility: 0 };
          return {
            x: point.x,
            y: point.y,
            visibility: typeof point.visibility === "number" ? point.visibility : 1,
          };
        };
        const leftShoulder = readPoint(11, { x: 0.4, y: 0.35, visibility: 0 });
        const rightShoulder = readPoint(12, { x: 0.6, y: 0.35, visibility: 0 });
        if (leftShoulder.visibility < 0.3 || rightShoulder.visibility < 0.3) {
          clearStalePose(now);
          return;
        }

        const current = {
          leftShoulder,
          rightShoulder,
          leftElbow: readPoint(13, leftShoulder),
          rightElbow: readPoint(14, rightShoulder),
          leftWrist: readPoint(15, leftShoulder),
          rightWrist: readPoint(16, rightShoulder),
        };

        if (!smoothedPose) {
          smoothedPose = current;
        } else {
          const alpha = 0.5;
          const smoothPoint = (previous: PosePoint, next: PosePoint): PosePoint => ({
            x: previous.x * (1 - alpha) + next.x * alpha,
            y: previous.y * (1 - alpha) + next.y * alpha,
            visibility: previous.visibility * (1 - alpha) + next.visibility * alpha,
          });
          smoothedPose = {
            leftShoulder: smoothPoint(smoothedPose.leftShoulder, current.leftShoulder),
            rightShoulder: smoothPoint(smoothedPose.rightShoulder, current.rightShoulder),
            leftElbow: smoothPoint(smoothedPose.leftElbow, current.leftElbow),
            rightElbow: smoothPoint(smoothedPose.rightElbow, current.rightElbow),
            leftWrist: smoothPoint(smoothedPose.leftWrist, current.leftWrist),
            rightWrist: smoothPoint(smoothedPose.rightWrist, current.rightWrist),
          };
        }
        lastSeenAt = now;
        trackedPoseRef.current = { detected: true, ...smoothedPose };
        if (!isUiPoseDetected) {
          isUiPoseDetected = true;
          setPoseDetected(true);
        }
      });

      const processFrame = async () => {
        if (isCancelled) return;
        const now = performance.now();
        clearStalePose(now);
        const video = localVideoRef.current;
        if (
          video &&
          video.readyState >= 2 &&
          !video.paused &&
          video.currentTime !== lastVideoTime &&
          now - lastInferenceAt >= 90
        ) {
          lastVideoTime = video.currentTime;
          lastInferenceAt = now;
          try {
            await poseInstance.send({ image: video });
          } catch (err) {
            if (!hasLoggedFrameError) {
              hasLoggedFrameError = true;
              console.warn("Pose frame processing notice:", err);
            }
          }
        }
        animId = requestAnimationFrame(processFrame);
      };
      processFrame();
    };

    if (stage === "booth") {
      loadPoseScript().catch((err) => {
        if (!isCancelled) console.warn("Pose script notice:", err);
      });
    }

    return () => {
      isCancelled = true;
      if (animId) cancelAnimationFrame(animId);
      trackedPoseRef.current = { ...trackedPoseRef.current, detected: false };
      setPoseDetected(false);
      if (poseInstance) {
        try {
          poseInstance.close();
        } catch (e) {}
      }
    };
  }, [stage]);

  /* ----------------------------------------------------------------------- *
   * MediaPipe Selfie Segmentation — Real-Time Background Removal (Free API)
   * Uses @mediapipe/selfie_segmentation via CDN to cut out your real
   * background so you appear composited onto the Pinterest virtual bg.
   * ----------------------------------------------------------------------- */

  useEffect(() => {
    let segInstance: any = null;
    let isCancelled = false;
    let frameCount = 0;
    let segAnimId: number;

    const loadSelfieSegmentation = async () => {
      // Load the script from CDN
      if (!(window as any).SelfieSegmentation) {
        const script = document.createElement("script");
        script.src = "https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation/selfie_segmentation.js";
        script.async = true;
        document.head.appendChild(script);
        await new Promise((resolve) => {
          script.onload = resolve;
          script.onerror = resolve;
        });
      }

      if (isCancelled || !(window as any).SelfieSegmentation) return;

      try {
        const SegClass = (window as any).SelfieSegmentation;
        segInstance = new SegClass({
          locateFile: locateMediaPipeAsset,
        });

        segInstance.setOptions({
          modelSelection: 1, // landscape model — faster for real-time
          selfieMode: false,
        });

        segInstance.onResults((results: any) => {
          if (isCancelled) return;
          // Store the segmentation mask to an offscreen canvas
          const maskRef = segmentationTargetRef.current === "remote" ? remoteSegMaskRef : segMaskRef;
          if (!maskRef.current) {
            maskRef.current = document.createElement("canvas");
          }
          const maskCanvas = maskRef.current;
          const maskW = results.segmentationMask.width || results.image.width;
          const maskH = results.segmentationMask.height || results.image.height;
          if (maskCanvas.width !== maskW) maskCanvas.width = maskW;
          if (maskCanvas.height !== maskH) maskCanvas.height = maskH;
          const maskCtx = maskCanvas.getContext("2d");
          if (maskCtx) {
            maskCtx.clearRect(0, 0, maskW, maskH);
            maskCtx.drawImage(results.segmentationMask, 0, 0, maskW, maskH);
          }
          if (segmentationTargetRef.current === "local" && !segReady) setSegReady(true);
        });

        // Process every 2nd frame to save performance
        const processSegFrame = async () => {
          if (isCancelled) return;
          frameCount++;
          if (frameCount % 2 === 0) {
            const vid = localVideoRef.current;
            if (vid && vid.readyState >= 2 && !vid.paused) {
              try {
                segmentationTargetRef.current = "local";
                await segInstance.send({ image: vid });
                const remoteVid = remoteVideoRef.current;
                if (remoteVid && remoteVid.readyState >= 2 && !remoteVid.paused) {
                  segmentationTargetRef.current = "remote";
                  await segInstance.send({ image: remoteVid });
                }
              } catch (e) {}
            }
          }
          segAnimId = requestAnimationFrame(processSegFrame);
        };
        processSegFrame();
      } catch (err) {
        console.warn("SelfieSegmentation init notice:", err);
      }
    };

    if (stage === "booth") {
      loadSelfieSegmentation();
    }

    return () => {
      isCancelled = true;
      if (segAnimId) cancelAnimationFrame(segAnimId);
      if (segInstance) {
        try { segInstance.close(); } catch (e) {}
      }
    };
  }, [stage]);

  /* ----------------------------------------------------------------------- *
   * Canvas-Based Live Preview Render Loop
   * Composites: Background → Segmented Person(s) → AR Filters
   * This makes people appear "inside" the virtual background.
   * ----------------------------------------------------------------------- */

  useEffect(() => {
    let renderAnimId: number;
    let isRunning = true;

    // Create reusable temp canvas for masking (avoid GC pressure)
    if (!tmpSegCanvasRef.current) {
      tmpSegCanvasRef.current = document.createElement("canvas");
    }

    const renderLoop = () => {
      if (!isRunning) return;
      const canvas = liveCanvasRef.current;
      if (!canvas) {
        renderAnimId = requestAnimationFrame(renderLoop);
        return;
      }
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        renderAnimId = requestAnimationFrame(renderLoop);
        return;
      }

      const W = canvas.width;
      const H = canvas.height;

      // 1. Draw Pinterest background
      ctx.clearRect(0, 0, W, H);
      if (bgImageRef.current && bgImageLoadedRef.current) {
        ctx.drawImage(bgImageRef.current, 0, 0, W, H);
      } else {
        // Fallback gradient
        const grad = ctx.createLinearGradient(0, 0, W, H);
        grad.addColorStop(0, "#1e1b4b");
        grad.addColorStop(1, "#312e81");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);
      }

      // Subtle vignette
      const vigGrad = ctx.createRadialGradient(W / 2, H / 2, W * 0.25, W / 2, H / 2, W * 0.75);
      vigGrad.addColorStop(0, "rgba(0,0,0,0)");
      vigGrad.addColorStop(1, "rgba(0,0,0,0.35)");
      ctx.fillStyle = vigGrad;
      ctx.fillRect(0, 0, W, H);

      const localVideo = localVideoRef.current;
      const remoteVideo = remoteVideoRef.current;
      const mask = segMaskRef.current;
      const remoteMask = remoteSegMaskRef.current;
      const face = trackedFaceRef.current;

      // 2. Draw segmented local person
      if (localVideo && localVideo.readyState >= 2) {
        const tmpCanvas = tmpSegCanvasRef.current!;
        const vw = localVideo.videoWidth || 640;
        const vh = localVideo.videoHeight || 480;
        if (tmpCanvas.width !== vw) tmpCanvas.width = vw;
        if (tmpCanvas.height !== vh) tmpCanvas.height = vh;
        const tmpCtx = tmpCanvas.getContext("2d")!;
        tmpCtx.clearRect(0, 0, vw, vh);

        if (mask && mask.width > 0) {
          // Use segmentation mask to cut out person
          tmpCtx.drawImage(mask, 0, 0, vw, vh);
          tmpCtx.globalCompositeOperation = "source-in";
          tmpCtx.drawImage(localVideo, 0, 0, vw, vh);
          tmpCtx.globalCompositeOperation = "source-over";
        } else {
          // No mask yet — draw full video
          tmpCtx.drawImage(localVideo, 0, 0, vw, vh);
        }

        // Calculate positioning
        const scale = localScaleRef.current;
        const ox = localOffsetXRef.current;
        const oy = localOffsetYRef.current;
        const personW = W * 0.45 * scale;
        const personH = H * 0.95 * scale;
        const centerX = W / 2 + (ox / 100) * W - coupleGapRef.current;
        const px = centerX - personW / 2;
        const py = (oy / 100) * H;

        ctx.save();
        if (localMirrorRef.current) {
          ctx.translate(px + personW, py);
          ctx.scale(-1, 1);
          ctx.drawImage(tmpCanvas, 0, 0, personW, personH);
        } else {
          ctx.drawImage(tmpCanvas, px, py, personW, personH);
        }
        ctx.restore();

        // Draw AR filter at tracked face position
        const filter = activeFilterRef.current;
        if (filter && filter.type !== "none") {
          const faceXPercent = face.detected ? face.forehead.x / 100 : 0.5;
          const faceX = px + (localMirrorRef.current ? 1 - faceXPercent : faceXPercent) * personW;
          const faceY = py + (face.detected ? face.forehead.y / 100 : 0.22) * personH;
          const fRot = face.detected ? face.rotationDeg * (localMirrorRef.current ? -1 : 1) : 0;
          drawTrackedArFilterToCanvas(ctx, filter, faceX, faceY, 100 * (face.detected ? face.scale : 1) * scale, fRot);
        }
        drawBodyEffectToCanvas(ctx, activeBodyEffectRef.current, trackedPoseRef.current, px, py, personW, personH, localMirrorRef.current);
      }

      // 3. Draw remote partner
      // NOTE: We can't run segmentation on the WebRTC stream from the remote peer,
      // so we draw them with a soft feathered oval mask to blend into the background.
      const rScale = remoteScaleRef.current;
      const rox = remoteOffsetXRef.current;
      const roy = remoteOffsetYRef.current;
      const rPersonW = W * 0.45 * rScale;
      const rPersonH = H * 0.95 * rScale;
      const rCenterX = W / 2 + (rox / 100) * W + coupleGapRef.current;
      const rpx = rCenterX - rPersonW / 2;
      const rpy = (roy / 100) * H;

      if (remoteVideo && remoteStreamRef.current && remoteVideo.srcObject !== remoteStreamRef.current) {
        remoteVideo.srcObject = remoteStreamRef.current;
        remoteVideo.play().catch(() => {});
      }

      if (remoteVideo && remoteVideo.readyState >= 2) {
        const remoteCanvas = tmpRemoteSegCanvasRef.current || document.createElement("canvas");
        tmpRemoteSegCanvasRef.current = remoteCanvas;
        const remoteW = remoteVideo.videoWidth || 640;
        const remoteH = remoteVideo.videoHeight || 480;
        if (remoteCanvas.width !== remoteW) remoteCanvas.width = remoteW;
        if (remoteCanvas.height !== remoteH) remoteCanvas.height = remoteH;
        const remoteCtx = remoteCanvas.getContext("2d");
        if (remoteCtx) {
          remoteCtx.clearRect(0, 0, remoteW, remoteH);
          if (remoteMask && remoteMask.width > 0) {
            remoteCtx.drawImage(remoteMask, 0, 0, remoteW, remoteH);
            remoteCtx.globalCompositeOperation = "source-in";
            remoteCtx.drawImage(remoteVideo, 0, 0, remoteW, remoteH);
            remoteCtx.globalCompositeOperation = "source-over";
          } else {
            remoteCtx.drawImage(remoteVideo, 0, 0, remoteW, remoteH);
          }
        }

        // Draw the remote person with the same cutout treatment as the local person.
        ctx.save();
        if (remoteMirror) {
          ctx.translate(rpx + rPersonW, rpy);
          ctx.scale(-1, 1);
          ctx.drawImage(remoteCanvas, 0, 0, rPersonW, rPersonH);
        } else {
          ctx.drawImage(remoteCanvas, rpx, rpy, rPersonW, rPersonH);
        }
        ctx.restore();

        // AR filter for partner
        const pFilter = partnerFilter;
        if (pFilter && pFilter.type !== "none") {
          drawRemoteTrackedArFilterToCanvas(
            ctx,
            pFilter,
            remoteTrackedFaceRef.current,
            rpx,
            rpy,
            rPersonW,
            rPersonH,
            rScale,
            remoteMirror
          );
        }
      }

      renderAnimId = requestAnimationFrame(renderLoop);
    };

    if (stage === "booth") {
      renderLoop();
    }

    return () => {
      isRunning = false;
      if (renderAnimId) cancelAnimationFrame(renderAnimId);
    };
  }, [stage, partnerFilter, remoteMirror]);

  /* ----------------------------------------------------------------------- *
   * WebRTC Data Channel Sync
   * ----------------------------------------------------------------------- */

  const syncCustomizations = useCallback((overrides: {
    bgId?: string;
    filterId?: string;
    themeId?: string;
    layout?: StripLayout;
    coupleGap?: number;
    localScale?: number;
    remoteScale?: number;
    localOffsetX?: number;
    remoteOffsetX?: number;
    localOffsetY?: number;
    remoteOffsetY?: number;
  } = {}) => {
    sendPeerMessage({
      type: "sync_style",
      bgId: overrides.bgId ?? activeBgRef.current.id,
      filterId: overrides.filterId ?? activeFilterRef.current.id,
      themeId: overrides.themeId ?? themeRef.current.id,
      layout: overrides.layout ?? layoutRef.current,
      coupleGap: overrides.coupleGap ?? coupleGapRef.current,
      localScale: overrides.localScale ?? localScaleRef.current,
      remoteScale: overrides.remoteScale ?? remoteScaleRef.current,
      localOffsetX: overrides.localOffsetX ?? localOffsetXRef.current,
      remoteOffsetX: overrides.remoteOffsetX ?? remoteOffsetXRef.current,
      localOffsetY: overrides.localOffsetY ?? localOffsetYRef.current,
      remoteOffsetY: overrides.remoteOffsetY ?? remoteOffsetYRef.current,
    });
  }, [sendPeerMessage]);

  const handlePeerData = useCallback((data: any) => {
    if (!data) return;
    if (data.type === "sync_style") {
      const bg = PINTEREST_BACKGROUNDS.find((b) => b.id === data.bgId);
      if (bg) setActiveBg(bg);
      const f = AR_FILTERS.find((x) => x.id === data.filterId);
      if (f) setPartnerFilter(f);
      const th = BOOTH_THEMES.find((t) => t.id === data.themeId);
      if (th) {
        setTheme(th);
        setCustomCaption(th.caption);
      }
      if (data.layout) setLayout(data.layout);
      if (typeof data.coupleGap === "number") setCoupleGap(data.coupleGap);
      if (typeof data.remoteScale === "number") setLocalScale(data.remoteScale);
      if (typeof data.localScale === "number") setRemoteScale(data.localScale);
      if (typeof data.remoteOffsetX === "number") setLocalOffsetX(data.remoteOffsetX);
      if (typeof data.localOffsetX === "number") setRemoteOffsetX(data.localOffsetX);
      if (typeof data.remoteOffsetY === "number") setLocalOffsetY(data.remoteOffsetY);
      if (typeof data.localOffsetY === "number") setRemoteOffsetY(data.localOffsetY);
    } else if (data.type === "face_update" && isFaceTrackingUpdate(data.face)) {
      remoteTrackedFaceRef.current = data.face;
    } else if (data.type === "start_countdown") {
      startCountdownSequence(data.shotCount);
    } else if (data.type === "cancel_shoot") {
      cancelShootRef.current = true;
      setIsCapturingSequence(false);
      setCountdown(null);
      setCurrentShotIndex(-1);
    } else if (data.type === "retake") {
      setCapturedShots([]);
      setStage("booth");
    }
  }, []);

  const setupDataChannel = useCallback((channel: RTCDataChannel) => {
    dataChannelRef.current = channel;
    channel.onopen = () => {
      setConnected(true);
      syncCustomizations();
    };
    channel.onclose = () => setConnected(false);
    channel.onmessage = (e) => {
      try {
        const parsed = JSON.parse(e.data);
        handlePeerData(parsed);
      } catch (err) {}
    };
  }, [handlePeerData, syncCustomizations]);

  /* ----------------------------------------------------------------------- *
   * WebRTC Peer Connection & Bidirectional Stream Synchronization
   * ----------------------------------------------------------------------- */

  const loadIceConfig = useCallback(async () => {
    try {
      const response = await fetch("/api/turn", { cache: "no-store" });
      if (!response.ok) return;
      const data = await response.json();
      if (Array.isArray(data.iceServers) && data.iceServers.length > 0) {
        iceConfigRef.current = { iceServers: data.iceServers };
      }
    } catch (error) {
      console.warn("Using fallback ICE servers:", error);
    }
  }, []);

  const createPeerConnection = useCallback((isInitiator: boolean) => {
    if (pcRef.current) resetPeerConnection();

    const pc = new RTCPeerConnection(iceConfigRef.current);
    pcRef.current = pc;

    // Attach local camera tracks
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        pc.addTrack(track, localStreamRef.current!);
      });
    }

    pc.onicecandidate = (e) => {
      if (e.candidate && socketRef.current) {
        socketRef.current.emit("signal", { type: "candidate", candidate: e.candidate.toJSON() });
      }
    };

    pc.ontrack = (e) => {
      console.log("WebRTC ontrack received remote media stream:", e.streams[0]);
      if (e.streams && e.streams[0]) {
        remoteStreamRef.current = e.streams[0];
        if (remoteVideoRef.current) {
          remoteVideoRef.current.srcObject = e.streams[0];
          remoteVideoRef.current.play().catch(() => {});
        }
      }
      setPartnerLeft(false);
      setErrorMsg(null);
      setConnected(true);
      setStage("booth");
    };

    pc.onconnectionstatechange = () => {
      console.log("WebRTC connection state:", pc.connectionState);
      if (pc.connectionState === "connected") {
        setPartnerLeft(false);
        setErrorMsg(null);
        setConnected(true);
        setStage("booth");
      } else if (pc.connectionState === "failed" || pc.connectionState === "disconnected") {
        setConnected(false);
      }
    };

    if (isInitiator) {
      const channel = pc.createDataChannel("photobooth_sync");
      setupDataChannel(channel);
    } else {
      pc.ondatachannel = (e) => setupDataChannel(e.channel);
    }

    return pc;
  }, [resetPeerConnection, setupDataChannel]);

  const leaveSession = useCallback(() => {
    cancelShootRef.current = true;
    setIsCapturingSequence(false);
    setCountdown(null);
    setCurrentShotIndex(-1);
    setCapturedShots([]);
    setConnected(false);
    setPartnerLeft(false);
    setShowGrid(false);
    setErrorMsg(null);
    setShowJoin(false);

    const socket = socketRef.current;
    socketRef.current = null;
    socket?.disconnect();
    resetPeerConnection();

    localStreamRef.current?.getTracks().forEach((track) => track.stop());
    localStreamRef.current = null;
    if (localVideoRef.current) localVideoRef.current.srcObject = null;
    setCameraActive(false);
    setStage("setup");
  }, [resetPeerConnection]);

  const connectToSocket = useCallback((room: string) => {
    try {
      if (socketRef.current) {
        socketRef.current.disconnect();
      }

      const socket = io(SIGNALING_URL, {
        transports: ["websocket", "polling"],
        timeout: 20000,
      });
      socketRef.current = socket;
      const iceConfigReady = loadIceConfig();

      socket.on("connect", () => {
        socket.emit("join", room);
      });

      socket.on("role", async (assignedRole: "host" | "guest") => {
        if (socketRef.current !== socket) return;
        console.log("Assigned role:", assignedRole);
        await iceConfigReady;
        if (socketRef.current !== socket) return;
        if (assignedRole === "guest") {
          // Guest initiates the WebRTC offer
          const pc = createPeerConnection(true);
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          socket.emit("signal", { type: "offer", sdp: offer });
        } else {
          resetPeerConnection();
          setStage((current) => current === "joining" ? "waiting" : current);
        }
      });

      socket.on("peer-joined", async () => {
        console.log("Host notified: Peer joined room");
      });

      socket.on("peer-left", () => {
        setPartnerLeft(true);
        resetPeerConnection();
      });

      socket.on("room-full", () => {
        setErrorMsg("That booth is full. Check the code with your partner and try again.");
      });

      socket.on("connect_error", () => {
        setErrorMsg("Could not connect to the booth. Check your connection and try again.");
      });

      socket.on("signal", async (data: any) => {
        if (!data) return;

        if (data.type === "offer") {
          // Host receives offer from guest
          await iceConfigReady;
          if (!pcRef.current) createPeerConnection(false);
          const pc = pcRef.current!;
          await pc.setRemoteDescription(new RTCSessionDescription(data.sdp));

          // Drain queued ICE candidates
          while (candidateQueueRef.current.length > 0) {
            const cand = candidateQueueRef.current.shift();
            if (cand) {
              try {
                await pc.addIceCandidate(new RTCIceCandidate(cand));
              } catch (e) {}
            }
          }

          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          socket.emit("signal", { type: "answer", sdp: answer });
        } else if (data.type === "answer") {
          // Guest receives answer from host
          const pc = pcRef.current;
          if (pc) {
            await pc.setRemoteDescription(new RTCSessionDescription(data.sdp));

            // Drain queued ICE candidates
            while (candidateQueueRef.current.length > 0) {
              const cand = candidateQueueRef.current.shift();
              if (cand) {
                try {
                  await pc.addIceCandidate(new RTCIceCandidate(cand));
                } catch (e) {}
              }
            }
          }
        } else if (data.type === "candidate") {
          const pc = pcRef.current;
          if (pc && pc.remoteDescription && pc.remoteDescription.type) {
            try {
              await pc.addIceCandidate(new RTCIceCandidate(data.candidate));
            } catch (e) {}
          } else {
            candidateQueueRef.current.push(data.candidate);
          }
        }
      });
    } catch (err: any) {
      console.error("Signaling error:", err);
      setErrorMsg("Could not connect to the booth. Please check your connection and try again.");
    }
  }, [createPeerConnection, loadIceConfig, resetPeerConnection]);

  const rejoinRoom = async () => {
    if (!roomCode) return;
    setErrorMsg(null);
    setPartnerLeft(false);
    setStage("joining");
    resetPeerConnection();

    try {
      await startCamera();
      const socket = socketRef.current;
      if (socket?.connected) {
        socket.emit("leave-room", () => {
          if (socketRef.current === socket) socket.emit("join", roomCode);
        });
      } else {
        if (socket) {
          socketRef.current = null;
          socket.disconnect();
        }
        connectToSocket(roomCode);
      }
    } catch {
      setStage("setup");
    }
  };

  const launchHost = async () => {
    try {
      await startCamera();
      const code = randomCode();
      setRoomCode(code);
      setPartnerLeft(false);
      setErrorMsg(null);
      setStage("waiting");
      connectToSocket(code);
    } catch (e) {}
  };

  const launchJoin = async () => {
    const cleanCode = joinInput.trim().toLowerCase();
    if (cleanCode.length !== 5) {
      setErrorMsg("Room codes have 5 characters.");
      return;
    }
    try {
      await startCamera();
      setRoomCode(cleanCode);
      setPartnerLeft(false);
      setErrorMsg(null);
      setStage("joining");
      connectToSocket(cleanCode);
    } catch (e) {}
  };

  /* ----------------------------------------------------------------------- *
   * Frame Capture with Real Pinterest Background & Face-Tracked Filters
   * ----------------------------------------------------------------------- */

  const captureUnifiedFrame = useCallback((): string => {
    // High-res capture uses the same compositing pipeline as the live preview
    const W = 1280;
    const H = 800;
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    if (!ctx) return "";

    // 1. Draw Background Image (preloaded)
    if (bgImageRef.current && bgImageLoadedRef.current) {
      ctx.drawImage(bgImageRef.current, 0, 0, W, H);
    } else {
      ctx.fillStyle = "#1e1b4b";
      ctx.fillRect(0, 0, W, H);
    }

    // Vignette
    const vigGrad = ctx.createRadialGradient(W / 2, H / 2, W * 0.25, W / 2, H / 2, W * 0.75);
    vigGrad.addColorStop(0, "rgba(0,0,0,0)");
    vigGrad.addColorStop(1, "rgba(0,0,0,0.3)");
    ctx.fillStyle = vigGrad;
    ctx.fillRect(0, 0, W, H);

    const localVideo = localVideoRef.current;
    const remoteVideo = remoteVideoRef.current;
    const mask = segMaskRef.current;
    const face = trackedFaceRef.current;

    // 2. Draw segmented local person
    if (localVideo && localVideo.readyState >= 2) {
      const tmpCanvas = document.createElement("canvas");
      const vw = localVideo.videoWidth || 640;
      const vh = localVideo.videoHeight || 480;
      tmpCanvas.width = vw;
      tmpCanvas.height = vh;
      const tmpCtx = tmpCanvas.getContext("2d")!;

      if (mask && mask.width > 0) {
        tmpCtx.drawImage(mask, 0, 0, vw, vh);
        tmpCtx.globalCompositeOperation = "source-in";
        tmpCtx.drawImage(localVideo, 0, 0, vw, vh);
        tmpCtx.globalCompositeOperation = "source-over";
      } else {
        tmpCtx.drawImage(localVideo, 0, 0, vw, vh);
      }

      const scale = localScaleRef.current;
      const ox = localOffsetXRef.current;
      const oy = localOffsetYRef.current;
      const personW = W * 0.45 * scale;
      const personH = H * 0.95 * scale;
      const centerX = W / 2 + (ox / 100) * W - coupleGapRef.current;
      const px = centerX - personW / 2;
      const py = (oy / 100) * H;

      ctx.save();
      if (localMirrorRef.current) {
        ctx.translate(px + personW, py);
        ctx.scale(-1, 1);
        ctx.drawImage(tmpCanvas, 0, 0, personW, personH);
      } else {
        ctx.drawImage(tmpCanvas, px, py, personW, personH);
      }
      ctx.restore();

      // AR filter at face position
      const filter = activeFilterRef.current;
      if (filter && filter.type !== "none") {
        const faceXPercent = face.detected ? face.forehead.x / 100 : 0.5;
        const faceX = px + (localMirrorRef.current ? 1 - faceXPercent : faceXPercent) * personW;
        const faceY = py + (face.detected ? face.forehead.y / 100 : 0.22) * personH;
        const fRot = face.detected ? face.rotationDeg * (localMirrorRef.current ? -1 : 1) : 0;
        drawTrackedArFilterToCanvas(ctx, filter, faceX, faceY, 140 * (face.detected ? face.scale : 1) * scale, fRot);
      }
      drawBodyEffectToCanvas(ctx, activeBodyEffectRef.current, trackedPoseRef.current, px, py, personW, personH, localMirrorRef.current);
    }

    // 3. Draw remote partner (feathered oval mask since no segmentation)
    const rScale = remoteScaleRef.current;
    const rox = remoteOffsetXRef.current;
    const roy = remoteOffsetYRef.current;
    const rPersonW = W * 0.45 * rScale;
    const rPersonH = H * 0.95 * rScale;
    const rCenterX = W / 2 + (rox / 100) * W + coupleGapRef.current;
    const rpx = rCenterX - rPersonW / 2;
    const rpy = (roy / 100) * H;

    if (remoteVideo && remoteVideo.readyState >= 2) {
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(rpx + rPersonW / 2, rpy + rPersonH / 2, rPersonW / 2, rPersonH / 2, 0, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(remoteVideo, rpx, rpy, rPersonW, rPersonH);
      ctx.restore();
      drawRemoteTrackedArFilterToCanvas(
        ctx,
        partnerFilter,
        remoteTrackedFaceRef.current,
        rpx,
        rpy,
        rPersonW,
        rPersonH,
        rScale,
        remoteMirror
      );
    }

    return canvas.toDataURL("image/jpeg", 0.94);
  }, [partnerFilter, remoteMirror]);

  /* ----------------------------------------------------------------------- *
   * Multi-Shot Sequence Engine with Cancel Button
   * ----------------------------------------------------------------------- */

  const cancelCurrentShoot = () => {
    cancelShootRef.current = true;
    setIsCapturingSequence(false);
    setCountdown(null);
    setCurrentShotIndex(-1);
    playSound("cancel");
    sendPeerMessage({ type: "cancel_shoot" });
  };

  const startCountdownSequence = useCallback(
    async (totalShots = 4) => {
      if (isCapturingSequence) return;
      cancelShootRef.current = false;
      setIsCapturingSequence(true);
      setCapturedShots([]);

      sendPeerMessage({ type: "start_countdown", shotCount: totalShots });

      const accumulated: ShotItem[] = [];

      for (let shotIdx = 0; shotIdx < totalShots; shotIdx++) {
        if (cancelShootRef.current) break;
        setCurrentShotIndex(shotIdx);

        // 3-2-1 Audio Countdown with cancellation check
        for (let c = 3; c >= 1; c--) {
          if (cancelShootRef.current) break;
          setCountdown(c);
          playSound("beep");
          await new Promise((r) => setTimeout(r, 900));
        }

        if (cancelShootRef.current) break;

        // Shutter Flash & Audio
        setCountdown(0);
        playSound("shutter");
        setFlashActive(true);
        setTimeout(() => setFlashActive(false), 260);

        // Capture Frame
        const frameData = captureUnifiedFrame();
        accumulated.push({
          id: `shot-${shotIdx}-${Date.now()}`,
          dataUrl: frameData,
          timestamp: Date.now(),
        });
        setCapturedShots([...accumulated]);

        // Pose prep pause before next shot
        if (shotIdx < totalShots - 1 && !cancelShootRef.current) {
          setCountdown(null);
          await new Promise((r) => setTimeout(r, 1200));
        }
      }

      if (!cancelShootRef.current) {
        setCountdown(null);
        setCurrentShotIndex(-1);
        setIsCapturingSequence(false);
        setStage("review");
      }
    },
    [isCapturingSequence, captureUnifiedFrame]
  );

  /* ----------------------------------------------------------------------- *
   * Assembling Final Photobooth Print Strip Canvas
   * ----------------------------------------------------------------------- */

  const renderFinalPhotoboothStrip = useCallback(() => {
    const canvas = finalCanvasRef.current;
    if (!canvas || capturedShots.length === 0) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const currentTheme = themeRef.current;
    const currentLayout = layoutRef.current;

    let W = 600;
    let H = 1750;

    if (currentLayout === "4-cut") {
      W = 600;
      H = 1750;
    } else if (currentLayout === "3-cut") {
      W = 600;
      H = 1400;
    } else if (currentLayout === "2x2-grid") {
      W = 1000;
      H = 1100;
    } else if (currentLayout === "polaroid-single") {
      W = 800;
      H = 950;
    }

    canvas.width = W;
    canvas.height = H;

    // Paper Backing
    ctx.fillStyle = currentTheme.paperColor;
    ctx.fillRect(0, 0, W, H);

    if (currentTheme.stripStyle === "kodak-film") {
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#ffffff";
      for (let y = 30; y < H - 50; y += 45) {
        ctx.fillRect(10, y, 14, 22);
        ctx.fillRect(W - 24, y, 14, 22);
      }
      ctx.fillStyle = "#fbbf24";
      ctx.font = "700 12px monospace";
      ctx.fillText("KODAK 400", 35, 30);
      ctx.fillText("SAFETY FILM", W - 120, 30);
    }

    const photoCount = currentLayout === "3-cut" ? 3 : currentLayout === "polaroid-single" ? 1 : 4;
    const shotsToUse = capturedShots.slice(0, photoCount);

    const loadImages = Promise.all(
      shotsToUse.map(
        (shot) =>
          new Promise<HTMLImageElement>((resolve) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = () => resolve(img);
            img.src = shot.dataUrl;
          })
      )
    );

    loadImages.then((loadedImgs) => {
      if (currentLayout === "4-cut" || currentLayout === "3-cut") {
        const marginX = currentTheme.stripStyle === "kodak-film" ? 38 : 28;
        const photoW = W - marginX * 2;
        const photoH = currentLayout === "4-cut" ? 330 : 360;
        const startY = 40;
        const gapY = 22;

        loadedImgs.forEach((img, i) => {
          const y = startY + i * (photoH + gapY);
          ctx.save();
          roundedClip(ctx, marginX, y, photoW, photoH, 6);
          ctx.drawImage(img, marginX, y, photoW, photoH);
          ctx.restore();
          ctx.strokeStyle = currentTheme.borderColor;
          ctx.lineWidth = 1;
          ctx.strokeRect(marginX, y, photoW, photoH);
        });

        const brandY = startY + photoCount * (photoH + gapY) + 20;
        ctx.fillStyle = currentTheme.textColor;
        ctx.textAlign = "center";
        ctx.font = "700 18px var(--font-display), sans-serif";
        ctx.fillText(customCaption, W / 2, brandY + 25);

        ctx.font = "500 13px var(--font-mono), monospace";
        ctx.globalAlpha = 0.7;
        ctx.fillText(`DATE: ${dateStamp} · ONLINE PHOTOBOOTH`, W / 2, brandY + 52);
        ctx.globalAlpha = 1;

        drawPhotoboothBarcode(ctx, W / 2 - 80, brandY + 70, 160, 24, currentTheme.textColor);
      } else if (currentLayout === "2x2-grid") {
        const margin = 36;
        const photoW = (W - margin * 3) / 2;
        const photoH = 340;
        const startY = 40;

        const positions = [
          { x: margin, y: startY },
          { x: margin * 2 + photoW, y: startY },
          { x: margin, y: startY + photoH + 20 },
          { x: margin * 2 + photoW, y: startY + photoH + 20 },
        ];

        loadedImgs.forEach((img, i) => {
          const pos = positions[i];
          if (!pos) return;
          ctx.save();
          roundedClip(ctx, pos.x, pos.y, photoW, photoH, 8);
          ctx.drawImage(img, pos.x, pos.y, photoW, photoH);
          ctx.restore();
        });

        const brandY = startY + photoH * 2 + 50;
        ctx.fillStyle = currentTheme.textColor;
        ctx.textAlign = "center";
        ctx.font = "700 22px var(--font-display), sans-serif";
        ctx.fillText(customCaption, W / 2, brandY + 30);
        ctx.font = "500 14px var(--font-mono), monospace";
        ctx.globalAlpha = 0.7;
        ctx.fillText(`ONLINE PHOTOBOOTH · ${dateStamp}`, W / 2, brandY + 60);
        ctx.globalAlpha = 1;
      } else if (currentLayout === "polaroid-single") {
        const margin = 40;
        const photoW = W - margin * 2;
        const photoH = 640;
        if (loadedImgs[0]) {
          ctx.save();
          roundedClip(ctx, margin, margin, photoW, photoH, 4);
          ctx.drawImage(loadedImgs[0], margin, margin, photoW, photoH);
          ctx.restore();
        }

        ctx.fillStyle = currentTheme.textColor;
        ctx.textAlign = "center";
        ctx.font = "700 24px 'Gaegu', cursive, sans-serif";
        ctx.fillText(customCaption, W / 2, H - 90);
        ctx.font = "400 15px var(--font-mono), monospace";
        ctx.globalAlpha = 0.6;
        ctx.fillText(dateStamp, W / 2, H - 55);
        ctx.globalAlpha = 1;
      }

      // Render Stickers
      stickers.forEach((st) => {
        ctx.save();
        const px = (st.x / 100) * W;
        const py = (st.y / 100) * H;
        ctx.translate(px, py);
        ctx.rotate((st.rotation * Math.PI) / 180);
        if (st.type === "emoji") {
          ctx.font = `${st.size}px sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(st.content, 0, 0);
        } else {
          ctx.font = "bold 18px 'Gaegu', cursive, sans-serif";
          ctx.fillStyle = "rgba(255, 255, 255, 0.95)";
          ctx.strokeStyle = "#18181b";
          ctx.lineWidth = 3;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.strokeText(st.content, 0, 0);
          ctx.fillText(st.content, 0, 0);
        }
        ctx.restore();
      });

      setFinalExportUrl(canvas.toDataURL("image/png"));
    });
  }, [capturedShots, theme, layout, customCaption, dateStamp, stickers]);

  useEffect(() => {
    if (stage === "review") {
      const timer = setTimeout(() => {
        renderFinalPhotoboothStrip();
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [stage, renderFinalPhotoboothStrip]);

  /* ----------------------------------------------------------------------- *
   * Sticker Actions
   * ----------------------------------------------------------------------- */

  const addSticker = (content: string, type: "emoji" | "phrase" = "emoji") => {
    const newSticker: Sticker = {
      id: `st-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      content,
      type,
      x: 35 + Math.random() * 30,
      y: 20 + Math.random() * 50,
      size: type === "emoji" ? 42 : 20,
      rotation: (Math.random() - 0.5) * 20,
    };
    setStickers((prev) => [...prev, newSticker]);
  };

  const removeSticker = (id: string) => {
    setStickers((prev) => prev.filter((s) => s.id !== id));
  };

  /* ----------------------------------------------------------------------- *
   * Cleanup
   * ----------------------------------------------------------------------- */

  useEffect(() => {
    return () => {
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      pcRef.current?.close();
      socketRef.current?.disconnect();
    };
  }, []);

  /* ----------------------------------------------------------------------- *
   * Render Viewports
   * ----------------------------------------------------------------------- */

  return (
    <main
      className="booth-app"
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        padding: "20px 16px 80px",
        background: "var(--bg-booth)",
      }}
    >
      {/* Shutter Screen Flash */}
      <div className={`booth-flash-overlay ${flashActive ? "active" : ""}`} />

      {/* Top Header Navigation */}
      <header
        className="booth-glass booth-header"
        style={{
          width: "100%",
          maxWidth: 1080,
          padding: "12px 24px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: 20,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span className="brand-mark" aria-hidden="true">📸</span>
          <div>
            <h1 style={{ fontSize: 18, fontWeight: 800, margin: 0, letterSpacing: "-0.01em" }}>
              little booth
            </h1>
            <p style={{ fontSize: 11, color: "var(--accent-pink)", fontWeight: 600 }}>
              made for your favorite people
            </p>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          {connected ? (
            <span className="btn-outline" style={{ borderColor: "var(--success)", color: "var(--success)", fontSize: 12, padding: "6px 14px" }}>
              <span style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--success)", display: "inline-block", marginRight: 6 }} />
              COUPLE SYNCED
            </span>
          ) : null}

          {stage === "booth" && (
            <button
              className="btn-outline"
              onClick={() => setShowGrid(!showGrid)}
              style={{ padding: "6px 12px", fontSize: 12 }}
            >
              {showGrid ? "Hide Grid" : "Show Grid"}
            </button>
          )}

          {partnerLeft && stage === "review" && (
            <button className="btn-outline" onClick={rejoinRoom} style={{ padding: "6px 12px", fontSize: 12 }}>
              Partner left · Rejoin
            </button>
          )}

          {stage !== "setup" && (
            <button
              className="btn-outline"
              onClick={leaveSession}
              style={{ padding: "6px 12px", fontSize: 12 }}
            >
              Exit Booth
            </button>
          )}
        </div>
      </header>

      {/* ------------------------------------------------------------------- *
       * Stage 1: Setup & Room Linking
       * ------------------------------------------------------------------- */}
      {stage === "setup" && (
        <section className="setup-hero" aria-labelledby="setup-title">
          <div className="setup-copy">
            <p className="setup-kicker"><span aria-hidden="true">✦</span> YOUR LITTLE PHOTO BOOTH</p>
            <h2 id="setup-title">Make a little <em>magic.</em></h2>
            <p className="setup-intro">Silly poses, sweet photo strips, and a memory to keep.</p>
            <div className="setup-actions">
              <button className="btn-pink setup-start" onClick={launchHost}>
                Start a booth <span aria-hidden="true">→</span>
              </button>
              <button
                className="setup-join-toggle"
                type="button"
                aria-expanded={showJoin}
                onClick={() => {
                  setShowJoin((open) => !open);
                  setErrorMsg(null);
                }}
              >
                {showJoin ? "Never mind" : "I have a room code"}
              </button>
            </div>
            {showJoin && (
              <form
                className="setup-join-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  launchJoin();
                }}
              >
                <label className="sr-only" htmlFor="room-code">Your room code</label>
                <input
                  id="room-code"
                  className="booth-code-input"
                  placeholder="ABCDE"
                  maxLength={5}
                  autoComplete="off"
                  autoCapitalize="characters"
                  inputMode="text"
                  required
                  value={joinInput}
                  onChange={(e) => {
                    setJoinInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""));
                    setErrorMsg(null);
                  }}
                />
                <button className="btn-outline setup-join-submit" type="submit">
                  Join booth
                </button>
              </form>
            )}
            {errorMsg && <p className="setup-error" role="alert">{errorMsg}</p>}
            <p className="setup-note">Start a booth, then send your person the code.</p>
            {roomCode && (
              <button className="setup-join-toggle" type="button" onClick={rejoinRoom}>
                Rejoin your last booth ({roomCode.toUpperCase()})
              </button>
            )}
          </div>

          <div className="setup-art" aria-label="A playful preview of a photo strip">
            <span className="setup-sparkle setup-sparkle-one" aria-hidden="true">✦</span>
            <span className="setup-sparkle setup-sparkle-two" aria-hidden="true">✿</span>
            <div className="hero-strip">
              <span className="hero-strip-label">A LITTLE KEEPSAKE</span>
              <div className="hero-strip-photo hero-strip-photo-one"><span aria-hidden="true">☺</span><i aria-hidden="true">♡</i></div>
              <div className="hero-strip-photo hero-strip-photo-two"><span aria-hidden="true">✿</span><i aria-hidden="true">✦</i></div>
              <div className="hero-strip-photo hero-strip-photo-three"><span aria-hidden="true">☻</span><i aria-hidden="true">♡</i></div>
              <span className="hero-strip-caption">you + me</span>
            </div>
            <p className="setup-art-caption">made of little moments <span aria-hidden="true">♡</span></p>
          </div>
        </section>
      )}

      {/* ------------------------------------------------------------------- *
       * Stage 2: Waiting for Partner
       * ------------------------------------------------------------------- */}
      {(stage === "waiting" || stage === "joining") && (
        <div className="booth-glass" style={{ maxWidth: 460, width: "100%", padding: 40, textAlign: "center", marginTop: 30 }}>
          <p style={{ fontSize: 12, textTransform: "uppercase", letterSpacing: "0.15em", color: "var(--accent-pink)", fontWeight: 700, marginBottom: 12 }}>
            {stage === "waiting" ? "Waiting for Partner" : "Connecting Booth Link…"}
          </p>

          {stage === "waiting" && (
            <>
              <p style={{ color: "var(--text-muted)", fontSize: 14, marginBottom: 24 }}>
                {partnerLeft
                  ? "Your partner left. Keep this code and send it again when they are ready to rejoin:"
                  : "Send this code to your partner so they can join your photobooth:"}
              </p>
              <div
                style={{
                  fontFamily: "var(--font-mono)",
                  fontSize: 52,
                  fontWeight: 800,
                  letterSpacing: "0.15em",
                  color: "var(--text-main)",
                  background: "rgba(234, 191, 71, 0.14)",
                  padding: "16px 24px",
                  borderRadius: 20,
                  marginBottom: 24,
                  border: "1.5px solid var(--primary)",
                }}
              >
                {roomCode.toUpperCase()}
              </div>
            </>
          )}

          {errorMsg && <p className="setup-error" role="alert">{errorMsg}</p>}

          <div style={{ display: "flex", justifyContent: "center", gap: 8, margin: "20px 0" }}>
            <span style={{ width: 10, height: 10, borderRadius: "50%", background: "var(--primary)", animation: "countdownPulse 1s infinite alternate" }} />
            <span style={{ width: 10, height: 10, borderRadius: "50%", background: "var(--accent-pink)", animation: "countdownPulse 1s 0.2s infinite alternate" }} />
            <span style={{ width: 10, height: 10, borderRadius: "50%", background: "var(--secondary)", animation: "countdownPulse 1s 0.4s infinite alternate" }} />
          </div>

          {partnerLeft && (
            <button className="btn-outline" type="button" onClick={rejoinRoom}>
              Reconnect to this booth
            </button>
          )}

        </div>
      )}

      {/* ------------------------------------------------------------------- *
       * Stage 3: Live Photobooth with Real Pinterest Background & Face Tracking
       * ------------------------------------------------------------------- */}
      {stage === "booth" && (
        <div className="booth-workspace">
          {/* Main Photobooth Screen / Canvas Live Composited Stage */}
          <div className="couple-stage">
            {/* Live Composited Canvas (Background + Segmented Cutouts + Filters) */}
            <canvas
              ref={liveCanvasRef}
              width={960}
              height={600}
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
                display: "block",
              }}
            />

            {partnerLeft && (
              <div className="partner-left-banner" role="status">
                <div>
                  <strong>Your partner left</strong>
                  <span>They can rejoin with code {roomCode.toUpperCase()}.</span>
                </div>
                <button className="btn-outline" type="button" onClick={rejoinRoom}>
                  Reconnect
                </button>
              </div>
            )}

            {/* Grid Overlay */}
            {showGrid && (
              <div className="camera-grid">
                <div /><div /><div />
                <div /><div /><div />
                <div /><div /><div />
              </div>
            )}

            {/* Fallback Camera Activation Overlay */}
            {!cameraActive && (
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  background: "rgba(0,0,0,0.85)",
                  gap: 12,
                  zIndex: 30,
                  backdropFilter: "blur(4px)",
                }}
              >
                <span style={{ fontSize: 40 }}>📷</span>
                <p style={{ fontSize: 14, color: "#fff" }}>Camera is off</p>
                <button className="btn-pink" style={{ padding: "10px 24px", fontSize: 13 }} onClick={startCamera}>
                  Turn On Camera
                </button>
              </div>
            )}

            {/* Countdown Overlay with Prominent Cancel Button */}
            {countdown !== null && (
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  background: "rgba(0,0,0,0.6)",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  zIndex: 100,
                  backdropFilter: "blur(4px)",
                }}
              >
                <div className="countdown-huge">
                  {countdown > 0 ? countdown : "SMILE! 📸"}
                </div>
                {currentShotIndex >= 0 && (
                  <>
                    <p style={{ color: "var(--accent-pink)", fontWeight: 700, fontSize: 18, marginTop: 12 }}>
                      Photo {currentShotIndex + 1} of 4
                    </p>
                    <p className="pose-prompt">
                      {POSE_PROMPTS[currentShotIndex] ?? "Strike a pose!"}
                    </p>
                  </>
                )}

                {/* Cancel Shoot Button */}
                <button
                  onClick={cancelCurrentShoot}
                  style={{
                    marginTop: 28,
                    background: "rgba(239, 68, 68, 0.95)",
                    color: "#fff",
                    border: "2px solid #fff",
                    borderRadius: 9999,
                    padding: "10px 24px",
                    fontWeight: 700,
                    fontSize: 14,
                    cursor: "pointer",
                    boxShadow: "0 4px 15px rgba(239, 68, 68, 0.4)",
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    transition: "transform 0.15s ease",
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.transform = "scale(1.05)")}
                  onMouseLeave={(e) => (e.currentTarget.style.transform = "scale(1)")}
                >
                  ✕ Stop & Cancel Shoot
                </button>
              </div>
            )}
          </div>

          {/* ----------------------------------------------------------------- *
           * Floating Controls Dock (Matching the Reference Photo Exactly!)
           * ----------------------------------------------------------------- */}
          <div className="booth-glass studio-controls" style={{ padding: "18px 20px" }}>
            {/* Backdrop selection */}
            <div style={{ marginBottom: 12 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                <span style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.1em", color: "var(--text-muted)" }}>
                  Pick a backdrop
                </span>
                <div className="carousel-meta">
                  <span>{activeBg.name}</span>
                  <span className="carousel-hint">Scroll to explore →</span>
                </div>
              </div>
              <div className="dock-carousel" tabIndex={0} aria-label="Scroll through backdrops">
                {PINTEREST_BACKGROUNDS.map((bg) => (
                  <button
                    key={bg.id}
                    className={`bg-thumbnail-item ${activeBg.id === bg.id ? "active" : ""}`}
                    type="button"
                    aria-label={`Use ${bg.name} backdrop`}
                    aria-pressed={activeBg.id === bg.id}
                    onClick={() => {
                      setActiveBg(bg);
                      syncCustomizations({ bgId: bg.id });
                    }}
                  >
                    <div
                      className="bg-thumbnail-circle"
                      style={{
                        backgroundImage: `url('${bg.thumbnail}')`,
                        backgroundSize: "cover",
                        backgroundPosition: "center",
                      }}
                    />
                    <span className="bg-thumbnail-label">{bg.name}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Face effects */}
            <div style={{ marginBottom: 16 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                <span style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.1em", color: "var(--text-muted)" }}>
                  Face stickers
                </span>
                <div style={{ display: "flex", gap: 6 }}>
                  <span className="carousel-hint">Swipe or scroll →</span>
                  <button
                    className="btn-outline"
                    style={{ padding: "3px 8px", fontSize: 10 }}
                    onClick={() => {
                      setPartnerFilter(activeFilter);
                      syncCustomizations();
                    }}
                  >
                    Match Partner
                  </button>
                  <button
                    className="btn-outline"
                    style={{ padding: "3px 8px", fontSize: 10 }}
                    onClick={() => setLocalMirror(!localMirror)}
                  >
                    {localMirror ? "Mirrored" : "Normal"}
                  </button>
                </div>
              </div>
              <div className="dock-carousel" tabIndex={0} aria-label="Scroll through face filters">
                {AR_FILTERS.map((f) => (
                  <button
                    key={f.id}
                    className={`ar-filter-item ${activeFilter.id === f.id ? "active" : ""}`}
                    type="button"
                    aria-label={`Apply ${f.name} face filter`}
                    aria-pressed={activeFilter.id === f.id}
                    onClick={() => {
                      setActiveFilter(f);
                      if (!connected) setPartnerFilter(f);
                      syncCustomizations({ filterId: f.id });
                    }}
                  >
                    <div className="ar-filter-circle">
                      <span>{f.icon}</span>
                    </div>
                    <span className="ar-filter-label">{f.name}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* 3. Pose-Tracked Body Effects */}
            <div className="body-effects-panel">
              <div className="body-effects-heading">
                <div>
                  <span className="studio-section-title">Body effects</span>
                  <p className="studio-section-help">Move around to bring them to life.</p>
                </div>
                <span className={`tracking-pill ${poseDetected ? "is-active" : ""}`} role="status">
                  <span className="tracking-dot" />
                  {poseDetected ? "Body found" : "Looking for body"}
                </span>
              </div>
              <div className="dock-carousel body-effects-carousel" tabIndex={0} aria-label="Scroll through body effects">
                {BODY_EFFECTS.map((effect) => (
                  <button
                    key={effect.id}
                    className={`ar-filter-item ${activeBodyEffect.id === effect.id ? "active" : ""}`}
                    type="button"
                    aria-label={`Apply ${effect.name} body effect`}
                    aria-pressed={activeBodyEffect.id === effect.id}
                    onClick={() => setActiveBodyEffect(effect)}
                  >
                    <span className="ar-filter-circle"><span>{effect.icon}</span></span>
                    <span className="ar-filter-label">{effect.name}</span>
                  </button>
                ))}
              </div>
              <p className="body-effects-tip">Step back and keep your shoulders in frame for wrist effects.</p>
            </div>

            {/* 3. Couple Proximity, Distance & Harmony Controls */}
            <div style={{ marginBottom: 16, padding: "12px 14px", background: "rgba(255,255,255,0.03)", borderRadius: 14, border: "1px solid var(--border-subtle)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                <span style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.1em", color: "var(--accent-pink)" }}>
                  Your framing
                </span>
                <span style={{ fontSize: 10, color: "var(--text-muted)" }}>
                  Composite 2 Cameras Together
                </span>
              </div>

              {/* Preset Couple Poses */}
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 12 }}>
                {[
                  {
                    name: "👫 Shoulder to Shoulder",
                    framing: { localOffsetX: -15, remoteOffsetX: 15, coupleGap: 0, localScale: 1, remoteScale: 1, localOffsetY: 5, remoteOffsetY: 5 },
                  },
                  {
                    name: "🥰 Cozy Lean-In",
                    framing: { localOffsetX: -8, remoteOffsetX: 8, coupleGap: -15, localScale: 1.05, remoteScale: 1.05, localOffsetY: 5, remoteOffsetY: 5 },
                  },
                  {
                    name: "🤗 Sweet Hug",
                    framing: { localOffsetX: -5, remoteOffsetX: 5, coupleGap: -30, localScale: 1.1, remoteScale: 1, localOffsetY: 6, remoteOffsetY: 2 },
                  },
                  {
                    name: "🫶 Half-Heart Connect",
                    framing: { localOffsetX: -18, remoteOffsetX: 18, coupleGap: -5, localScale: 1, remoteScale: 1, localOffsetY: 5, remoteOffsetY: 5 },
                  },
                  {
                    name: "👑 Height Match",
                    framing: { localOffsetX: -15, remoteOffsetX: 15, coupleGap: 0, localScale: 1, remoteScale: 1, localOffsetY: 2, remoteOffsetY: 8 },
                  },
                ].map((pose, idx) => (
                  <button
                    key={idx}
                    className="btn-outline"
                    style={{ padding: "4px 10px", fontSize: 11 }}
                    onClick={() => {
                      setLocalOffsetX(pose.framing.localOffsetX);
                      setRemoteOffsetX(pose.framing.remoteOffsetX);
                      setCoupleGap(pose.framing.coupleGap);
                      setLocalScale(pose.framing.localScale);
                      setRemoteScale(pose.framing.remoteScale);
                      setLocalOffsetY(pose.framing.localOffsetY);
                      setRemoteOffsetY(pose.framing.remoteOffsetY);
                      syncCustomizations(pose.framing);
                    }}
                  >
                    {pose.name}
                  </button>
                ))}
              </div>

              {/* Interactive Fine-Tuning Sliders */}
              <div className="framing-sliders">
                {/* Distance / Proximity */}
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, color: "var(--text-muted)", marginBottom: 4 }}>
                    <span>Distance Apart</span>
                    <span>{coupleGap > 0 ? `+${coupleGap}px` : `${coupleGap}px`}</span>
                  </div>
                  <input
                    type="range"
                    min="-40"
                    max="50"
                    value={coupleGap}
                    onChange={(e) => {
                      const value = parseInt(e.target.value);
                      setCoupleGap(value);
                      syncCustomizations({ coupleGap: value });
                    }}
                    style={{ width: "100%", accentColor: "var(--accent-pink)" }}
                  />
                </div>

                {/* You Scale / Zoom */}
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, color: "var(--text-muted)", marginBottom: 4 }}>
                    <span>You Zoom</span>
                    <span>{Math.round(localScale * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min="0.6"
                    max="1.4"
                    step="0.05"
                    value={localScale}
                    onChange={(e) => {
                      const value = parseFloat(e.target.value);
                      setLocalScale(value);
                      syncCustomizations({ localScale: value });
                    }}
                    style={{ width: "100%", accentColor: "var(--accent-pink)" }}
                  />
                </div>

                {/* Partner Scale / Zoom */}
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, color: "var(--text-muted)", marginBottom: 4 }}>
                    <span>Partner Zoom</span>
                    <span>{Math.round(remoteScale * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min="0.6"
                    max="1.4"
                    step="0.05"
                    value={remoteScale}
                    onChange={(e) => {
                      const value = parseFloat(e.target.value);
                      setRemoteScale(value);
                      syncCustomizations({ remoteScale: value });
                    }}
                    style={{ width: "100%", accentColor: "var(--accent-pink)" }}
                  />
                </div>
              </div>
            </div>

            {/* Photo strip and capture controls */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 16,
                paddingTop: 8,
                borderTop: "1px solid var(--border-subtle)",
              }}
            >
              {/* Photo Strip Timeline Preview */}
              <div className="timeline-strip-container" style={{ flex: 1 }}>
                {[0, 1, 2, 3].map((idx) => {
                  const shot = capturedShots[idx];
                  return (
                    <div
                      key={idx}
                      className={`timeline-frame-card ${shot ? "filled" : ""} ${currentShotIndex === idx ? "active-target" : ""}`}
                    >
                      <span className="timeline-frame-number">{idx + 1} / 4</span>
                      {shot ? (
                        <img src={shot.dataUrl} alt={`Captured pose ${idx + 1}`} />
                      ) : (
                        <span style={{ fontSize: 16, opacity: 0.3 }}>📷</span>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Shutter / Cancel Buttons */}
              <div style={{ display: "flex", gap: 10 }}>
                {isCapturingSequence ? (
                  <button
                    onClick={cancelCurrentShoot}
                    style={{
                      background: "#ef4444",
                      color: "#fff",
                      border: "none",
                      borderRadius: 9999,
                      padding: "14px 28px",
                      fontSize: 14,
                      fontWeight: 700,
                      cursor: "pointer",
                      boxShadow: "0 4px 15px rgba(239, 68, 68, 0.4)",
                    }}
                  >
                    ✕ Stop & Cancel
                  </button>
                ) : (
                  <button
                    className="btn-pink"
                    onClick={() => startCountdownSequence(4)}
                    style={{
                      padding: "16px 36px",
                      fontSize: 15,
                      fontWeight: 700,
                      whiteSpace: "nowrap",
                    }}
                  >
                    📸 Take our photos
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------------- *
       * Stage 4: Post-Shoot Photo Strip Studio & Customizer
       * ------------------------------------------------------------------- */}
      {stage === "review" && (
        <div className="review-workspace" style={{ width: "100%", maxWidth: 960, display: "grid", gridTemplateColumns: "1fr 360px", gap: 24, alignItems: "start" }}>
          {/* Left Column: Final Assembled Strip Preview */}
          <div className="booth-glass" style={{ padding: 24, display: "flex", flexDirection: "column", alignItems: "center" }}>
            <p style={{ fontSize: 11, textTransform: "uppercase", letterSpacing: "0.15em", color: "var(--accent-pink)", fontWeight: 700, marginBottom: 16 }}>
              Your Photobooth Strip ♡
            </p>

            <div
              className="photobooth-strip-mockup"
              style={{
                maxWidth: layout === "2x2-grid" ? 440 : 320,
                width: "100%",
                background: theme.paperColor,
                color: theme.textColor,
                position: "relative",
              }}
            >
              {finalExportUrl && (
                <img
                  src={finalExportUrl}
                  alt="Final Photobooth Strip"
                  style={{ width: "100%", height: "auto", display: "block", borderRadius: 4 }}
                />
              )}
            </div>

            {/* Action Buttons */}
            <div style={{ display: "flex", gap: 12, marginTop: 24 }}>
              <button
                className="btn-outline"
                onClick={() => {
                  setStage("booth");
                  sendPeerMessage({ type: "retake" });
                }}
              >
                🔄 Retake Photos
              </button>
              <button
                className="btn-pink"
                onClick={() => {
                  if (!finalExportUrl) return;
                  const a = document.createElement("a");
                  a.href = finalExportUrl;
                  a.download = `photobooth-${dateStamp}.png`;
                  a.click();
                }}
              >
                💾 Save High-Res PNG
              </button>
            </div>
          </div>

          {/* Right Column: Customizer Studio (Themes, Borders, Stickers, Text) */}
          <div className="booth-glass" style={{ padding: 22, display: "flex", flexDirection: "column", gap: 18 }}>
            <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>
              Customize Your Strip
            </h3>

            {/* Strip Layouts */}
            <div>
              <label style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: "var(--text-muted)", display: "block", marginBottom: 8 }}>
                Layout Format
              </label>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                {[
                  { id: "4-cut", label: "4-Cut Strip" },
                  { id: "3-cut", label: "3-Cut Strip" },
                  { id: "2x2-grid", label: "2x2 Grid" },
                  { id: "polaroid-single", label: "Polaroid" },
                ].map((lt) => (
                  <button
                    key={lt.id}
                    className={`btn-outline ${layout === lt.id ? "active" : ""}`}
                    style={{ padding: "8px", fontSize: 12 }}
                    onClick={() => {
                      setLayout(lt.id as StripLayout);
                      syncCustomizations({ layout: lt.id as StripLayout });
                    }}
                  >
                    {lt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Themes & Borders */}
            <div>
              <label style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: "var(--text-muted)", display: "block", marginBottom: 8 }}>
                Theme & Border
              </label>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {BOOTH_THEMES.map((th) => (
                  <button
                    key={th.id}
                    className={`btn-outline ${theme.id === th.id ? "active" : ""}`}
                    style={{ justifyContent: "space-between", padding: "8px 14px", fontSize: 12 }}
                    onClick={() => {
                      setTheme(th);
                      setCustomCaption(th.caption);
                      syncCustomizations({ themeId: th.id });
                    }}
                  >
                    <span>{th.name}</span>
                    <span style={{ width: 14, height: 14, borderRadius: "50%", background: th.paperColor, border: "1px solid rgba(0,0,0,0.2)" }} />
                  </button>
                ))}
              </div>
            </div>

            {/* Add Stickers */}
            <div>
              <label style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: "var(--text-muted)", display: "block", marginBottom: 8 }}>
                Cute Stickers & Emojis
              </label>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 8 }}>
                {CUTE_STICKERS.map((st, i) => (
                  <button
                    key={i}
                    className="btn-icon"
                    style={{ width: 34, height: 34, fontSize: 16 }}
                    onClick={() => addSticker(st, "emoji")}
                  >
                    {st}
                  </button>
                ))}
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {STICKER_PHRASES.map((ph, i) => (
                  <button
                    key={i}
                    className="btn-outline"
                    style={{ padding: "4px 10px", fontSize: 11 }}
                    onClick={() => addSticker(ph, "phrase")}
                  >
                    {ph}
                  </button>
                ))}
              </div>
              {stickers.length > 0 && (
                <div style={{ marginTop: 10, display: "flex", flexDirection: "column", gap: 6 }}>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                    {stickers.map((s) => (
                      <span
                        key={s.id}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 4,
                          padding: "2px 8px",
                          borderRadius: 99,
                          background: "rgba(255,255,255,0.08)",
                          border: "1px solid var(--border-subtle)",
                          fontSize: 11,
                        }}
                      >
                        {s.content}
                        <button
                          onClick={() => removeSticker(s.id)}
                          style={{
                            background: "none",
                            border: "none",
                            color: "#ef4444",
                            cursor: "pointer",
                            padding: "0 2px",
                            fontWeight: "bold",
                          }}
                        >
                          ✕
                        </button>
                      </span>
                    ))}
                  </div>
                  <div style={{ display: "flex", gap: 6 }}>
                    <button
                      className="btn-outline"
                      style={{ flex: 1, fontSize: 10, padding: "4px 8px" }}
                      onClick={() => {
                        setStickers((prev) =>
                          prev.map((s) => ({
                            ...s,
                            x: 15 + Math.random() * 70,
                            y: 10 + Math.random() * 80,
                            rotation: (Math.random() - 0.5) * 30,
                          }))
                        );
                      }}
                    >
                      🎲 Shuffle Stickers
                    </button>
                    <button
                      className="btn-outline"
                      style={{ fontSize: 10, padding: "4px 8px", color: "#ef4444" }}
                      onClick={() => setStickers([])}
                    >
                      Clear All
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Custom Caption & Date */}
            <div>
              <label style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: "var(--text-muted)", display: "block", marginBottom: 6 }}>
                Custom Caption
              </label>
              <input
                type="text"
                value={customCaption}
                onChange={(e) => setCustomCaption(e.target.value)}
                style={{
                  width: "100%",
                  padding: "10px 14px",
                  borderRadius: 10,
                  background: "rgba(0,0,0,0.3)",
                  border: "1px solid var(--border-subtle)",
                  color: "#fff",
                  fontSize: 13,
                  outline: "none",
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Persistent Video Stream Inputs (Ensures WebRTC & MediaPipe never drop frames across stage changes) */}
      <video
        ref={localVideoRef}
        autoPlay
        muted
        playsInline
        style={{ position: "fixed", top: -9999, left: -9999, width: 1, height: 1, opacity: 0, pointerEvents: "none" }}
      />
      <video
        ref={remoteVideoRef}
        autoPlay
        muted
        playsInline
        style={{ position: "fixed", top: -9999, left: -9999, width: 1, height: 1, opacity: 0, pointerEvents: "none" }}
      />

      {/* Hidden processing canvas */}
      <canvas ref={finalCanvasRef} style={{ display: "none" }} />
    </main>
  );
}

/* ----------------------------------------------------------------------- *
 * Helper: Rounded Clip on Canvas
 * ----------------------------------------------------------------------- */

function roundedClip(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
  ctx.clip();
}

/* ----------------------------------------------------------------------- *
 * Helper: Draw Face-Tracked AR Filters to Canvas (For Final Strip)
 * ----------------------------------------------------------------------- */

function drawTrackedArFilterToCanvas(
  ctx: CanvasRenderingContext2D,
  filter: ArFilter,
  headCx: number,
  headCy: number,
  size: number,
  rotationDeg: number
) {
  if (!filter || filter.type === "none") return;

  ctx.save();
  ctx.translate(headCx, headCy);
  ctx.rotate((rotationDeg * Math.PI) / 180);

  if (filter.type === "bunny") {
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#e5e7eb";
    ctx.lineWidth = 3;

    ctx.beginPath();
    ctx.ellipse(-size * 0.35, -size * 0.85, size * 0.18, size * 0.55, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(size * 0.35, -size * 0.85, size * 0.18, size * 0.55, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#f472b6";
    ctx.beginPath();
    ctx.ellipse(-size * 0.35, -size * 0.85, size * 0.09, size * 0.38, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(size * 0.35, -size * 0.85, size * 0.09, size * 0.38, 0.15, 0, Math.PI * 2);
    ctx.fill();
  } else if (filter.type === "cat") {
    ctx.fillStyle = "#18181b";
    ctx.beginPath();
    ctx.moveTo(-size * 0.55, -size * 0.2);
    ctx.lineTo(-size * 0.35, -size * 0.8);
    ctx.lineTo(-size * 0.15, -size * 0.3);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(size * 0.55, -size * 0.2);
    ctx.lineTo(size * 0.35, -size * 0.8);
    ctx.lineTo(size * 0.15, -size * 0.3);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#f472b6";
    ctx.beginPath();
    ctx.moveTo(-size * 0.5, -size * 0.25);
    ctx.lineTo(-size * 0.35, -size * 0.7);
    ctx.lineTo(-size * 0.2, -size * 0.3);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(size * 0.5, -size * 0.25);
    ctx.lineTo(size * 0.35, -size * 0.7);
    ctx.lineTo(size * 0.2, -size * 0.3);
    ctx.closePath();
    ctx.fill();
  } else if (filter.type === "halo") {
    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = 10;
    ctx.shadowColor = "#fde047";
    ctx.shadowBlur = 25;
    ctx.beginPath();
    ctx.ellipse(0, -size * 0.65, size * 0.45, size * 0.15, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (filter.type === "devil") {
    ctx.fillStyle = "#ef4444";
    ctx.shadowColor = "#dc2626";
    ctx.shadowBlur = 15;
    ctx.beginPath();
    ctx.moveTo(-size * 0.45, -size * 0.2);
    ctx.quadraticCurveTo(-size * 0.5, -size * 0.75, -size * 0.25, -size * 0.65);
    ctx.quadraticCurveTo(-size * 0.3, -size * 0.4, -size * 0.15, -size * 0.25);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(size * 0.45, -size * 0.2);
    ctx.quadraticCurveTo(size * 0.5, -size * 0.75, size * 0.25, -size * 0.65);
    ctx.quadraticCurveTo(size * 0.3, -size * 0.4, size * 0.15, -size * 0.25);
    ctx.closePath();
    ctx.fill();
  } else if (filter.type === "heart_glasses") {
    ctx.fillStyle = "rgba(244, 63, 94, 0.75)";
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 3;
    drawHeart(ctx, -size * 0.28, size * 0.1, size * 0.22);
    drawHeart(ctx, size * 0.28, size * 0.1, size * 0.22);
    ctx.beginPath();
    ctx.moveTo(-size * 0.1, size * 0.1);
    ctx.lineTo(size * 0.1, size * 0.1);
    ctx.stroke();
  } else if (filter.type === "blush") {
    ctx.fillStyle = "rgba(251, 113, 133, 0.55)";
    ctx.beginPath();
    ctx.arc(-size * 0.38, size * 0.25, size * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(size * 0.38, size * 0.25, size * 0.16, 0, Math.PI * 2);
    ctx.fill();
  } else if (filter.type === "flower_crown") {
    const colors = ["#fbcfe8", "#f472b6", "#fed7aa", "#fbcfe8", "#ffffff"];
    for (let i = 0; i < 7; i++) {
      const angle = (i / 6) * Math.PI - Math.PI;
      const fx = Math.cos(angle) * (size * 0.5);
      const fy = Math.sin(angle) * (size * 0.25) - size * 0.4;
      ctx.fillStyle = colors[i % colors.length];
      ctx.beginPath();
      ctx.arc(fx, fy, size * 0.1, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (filter.type === "star_eyes") {
    ctx.fillStyle = "#fde047";
    ctx.shadowColor = "#facc15";
    ctx.shadowBlur = 10;
    drawStar(ctx, -size * 0.28, size * 0.05, size * 0.2);
    drawStar(ctx, size * 0.28, size * 0.05, size * 0.2);
  } else if (filter.type === "shades") {
    ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 3;
    ctx.fillRect(-size * 0.55, -size * 0.05, size * 0.42, size * 0.25);
    ctx.fillRect(size * 0.13, -size * 0.05, size * 0.42, size * 0.25);
    ctx.beginPath();
    ctx.moveTo(-size * 0.13, size * 0.05);
    ctx.lineTo(size * 0.13, size * 0.05);
    ctx.stroke();
  } else if (filter.type === "puppy") {
    ctx.font = `${size * 0.42}px sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("🐶", -size * 0.38, -size * 0.25);
    ctx.fillText("🐶", size * 0.38, -size * 0.25);
    ctx.fillText("🐾", 0, size * 0.32);
  } else if (filter.type === "party_hat") {
    ctx.font = `${size * 0.72}px sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("🥳", 0, -size * 0.45);
  } else if (filter.type === "tiara") {
    ctx.font = `${size * 0.68}px sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("👑", 0, -size * 0.42);
  } else if (filter.type === "kiss_marks") {
    ctx.font = `${size * 0.3}px sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("💋", -size * 0.55, size * 0.2);
    ctx.fillText("💋", size * 0.55, size * 0.2);
  } else if (filter.type === "coquette_bow") {
    ctx.font = `${size * 0.62}px sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("🎀", 0, -size * 0.42);
  } else if (filter.type === "bear") {
    ctx.fillStyle = "#b45309";
    ctx.strokeStyle = "#78350f";
    ctx.lineWidth = size * 0.06;
    for (const x of [-0.48, 0.48]) {
      ctx.beginPath();
      ctx.arc(size * x, -size * 0.12, size * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#fbbf24";
      ctx.beginPath();
      ctx.arc(size * x, -size * 0.12, size * 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#b45309";
    }
  }

  ctx.restore();
}

function drawRemoteTrackedArFilterToCanvas(
  ctx: CanvasRenderingContext2D,
  filter: ArFilter,
  face: FaceTrackingUpdate,
  personX: number,
  personY: number,
  personW: number,
  personH: number,
  personScale: number,
  mirrored: boolean
) {
  const foreheadX = face.detected ? face.forehead.x / 100 : 0.5;
  const foreheadY = face.detected ? face.forehead.y / 100 : 0.22;
  const x = personX + (mirrored ? 1 - foreheadX : foreheadX) * personW;
  const y = personY + foreheadY * personH;
  const rotation = face.detected ? face.rotationDeg * (mirrored ? -1 : 1) : 0;
  const faceScale = face.detected ? face.scale : 1;
  drawTrackedArFilterToCanvas(ctx, filter, x, y, 130 * faceScale * personScale, rotation);
}

function drawBodyEffectToCanvas(
  ctx: CanvasRenderingContext2D,
  effect: BodyEffect,
  pose: TrackedPose,
  personX: number,
  personY: number,
  personW: number,
  personH: number,
  mirrored: boolean
) {
  if (!pose.detected || effect.type === "none") return;

  const project = (point: PosePoint) => ({
    x: personX + (mirrored ? 1 - point.x : point.x) * personW,
    y: personY + point.y * personH,
  });
  const leftShoulder = project(pose.leftShoulder);
  const rightShoulder = project(pose.rightShoulder);
  const leftElbow = project(pose.leftElbow);
  const rightElbow = project(pose.rightElbow);
  const leftWrist = project(pose.leftWrist);
  const rightWrist = project(pose.rightWrist);
  const wristSize = Math.max(22, personW * 0.1);
  const flowerSize = Math.max(24, personW * 0.11);

  const drawEmoji = (emoji: string, x: number, y: number, size: number, rotation = 0) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);
    ctx.font = `${size}px "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.shadowColor = "rgba(15, 23, 42, 0.65)";
    ctx.shadowBlur = size * 0.16;
    ctx.fillText(emoji, 0, 0);
    ctx.restore();
  };

  const arms = [
    { shoulder: leftShoulder, elbow: leftElbow, wrist: leftWrist, visibility: pose.leftWrist.visibility },
    { shoulder: rightShoulder, elbow: rightElbow, wrist: rightWrist, visibility: pose.rightWrist.visibility },
  ];

  if (effect.type === "angel_wings") {
    for (const [index, shoulder] of [leftShoulder, rightShoulder].entries()) {
      const direction = index === 0 ? -1 : 1;
      const x = shoulder.x + direction * personW * 0.15;
      const rotation = (index === 0 ? -1 : 1) * 0.25;
      drawEmoji("🪽", x, shoulder.y - personH * 0.02, personW * 0.24, rotation);
    }
  } else if (effect.type === "flower_sleeves") {
    for (const arm of arms) {
      drawEmoji("🌸", arm.shoulder.x, arm.shoulder.y, flowerSize);
      if (arm.elbow.y > arm.shoulder.y) drawEmoji("🌼", arm.elbow.x, arm.elbow.y, flowerSize * 0.82);
      if (arm.visibility > 0.35) drawEmoji("🌸", arm.wrist.x, arm.wrist.y, flowerSize * 0.72);
    }
  } else if (effect.type === "heart_trail") {
    for (const arm of arms) {
      const points = [arm.shoulder, arm.elbow, arm.wrist];
      const segmentCount = arm.visibility > 0.35 ? 2 : 1;
      for (let segment = 0; segment < segmentCount; segment++) {
        const start = points[segment];
        const end = points[segment + 1];
        for (const t of [0.38, 0.78]) {
          drawEmoji(
            segment % 2 === 0 ? "💖" : "💕",
            start.x + (end.x - start.x) * t,
            start.y + (end.y - start.y) * t,
            wristSize * (t > 0.7 ? 0.72 : 0.85)
          );
        }
      }
    }
  } else if (effect.type === "wrist_sparkles") {
    for (const arm of arms) {
      const anchor = arm.visibility > 0.35 ? arm.wrist : arm.elbow;
      drawEmoji("✨", anchor.x, anchor.y, wristSize);
      drawEmoji("✦", anchor.x + personW * 0.06, anchor.y - personH * 0.035, wristSize * 0.48);
    }
  } else if (effect.type === "glow_bracelets") {
    for (const arm of arms) {
      const anchor = arm.visibility > 0.35 ? arm.wrist : arm.elbow;
      ctx.save();
      ctx.shadowColor = "#f472b6";
      ctx.shadowBlur = 18;
      ctx.strokeStyle = "#f9a8d4";
      ctx.lineWidth = Math.max(3, personW * 0.012);
      ctx.beginPath();
      ctx.ellipse(anchor.x, anchor.y, wristSize * 0.48, wristSize * 0.3, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      drawEmoji("✧", anchor.x, anchor.y, wristSize * 0.48);
    }
  } else if (effect.type === "bow_tie") {
    drawEmoji(
      "🎀",
      (leftShoulder.x + rightShoulder.x) / 2,
      (leftShoulder.y + rightShoulder.y) / 2 + personH * 0.035,
      Math.max(34, personW * 0.16)
    );
  }
}

function drawStar(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  ctx.beginPath();
  for (let point = 0; point < 10; point++) {
    const angle = -Math.PI / 2 + (point * Math.PI) / 5;
    const radius = point % 2 === 0 ? size : size * 0.42;
    const px = x + Math.cos(angle) * radius;
    const py = y + Math.sin(angle) * radius;
    if (point === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

function drawHeart(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(0, s * 0.3);
  ctx.bezierCurveTo(-s * 0.6, -s * 0.4, -s * 0.8, s * 0.4, 0, s);
  ctx.bezierCurveTo(s * 0.8, s * 0.4, s * 0.6, -s * 0.4, 0, s * 0.3);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawPhotoboothBarcode(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
) {
  ctx.fillStyle = color;
  const pattern = [2, 4, 1, 3, 5, 2, 1, 4, 2, 6, 2, 1, 3, 4, 1, 2, 5, 1, 3, 2];
  let curX = x;
  pattern.forEach((thickness, i) => {
    if (i % 2 === 0) {
      ctx.fillRect(curX, y, thickness * 1.5, h);
    }
    curX += thickness * 1.5 + 2;
  });
}

/* ----------------------------------------------------------------------- *
 * Real-Time Face-Tracking AR Filter Overlay on Web Video (Follows Face!)
 * ----------------------------------------------------------------------- */

function TrackedArFilterOverlay({
  filter,
  face,
  isMirrored,
}: {
  filter: ArFilter;
  face: TrackedFace;
  isMirrored: boolean;
}) {
  if (!filter || filter.type === "none") return null;

  // Mirror adjustment for CSS overlay
  const posX = isMirrored ? 100 - face.forehead.x : face.forehead.x;
  const posY = face.forehead.y;
  const rot = isMirrored ? -face.rotationDeg : face.rotationDeg;
  const scale = face.scale || 1.0;

  return (
    <div
      style={{
        position: "absolute",
        top: `${posY}%`,
        left: `${posX}%`,
        transform: `translate(-50%, -50%) rotate(${rot}deg) scale(${scale})`,
        transformOrigin: "center center",
        pointerEvents: "none",
        zIndex: 25,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        transition: "transform 0.05s linear",
      }}
    >
      {filter.type === "bunny" && (
        <div style={{ display: "flex", gap: 36, marginTop: -80 }}>
          <div
            style={{
              width: 32,
              height: 95,
              background: "#ffffff",
              borderRadius: "50% 50% 30% 30%",
              border: "3px solid #f3f4f6",
              boxShadow: "0 4px 12px rgba(0,0,0,0.2)",
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
              transform: "rotate(-10deg)",
            }}
          >
            <div style={{ width: 14, height: 70, background: "#f472b6", borderRadius: "50%" }} />
          </div>
          <div
            style={{
              width: 32,
              height: 95,
              background: "#ffffff",
              borderRadius: "50% 50% 30% 30%",
              border: "3px solid #f3f4f6",
              boxShadow: "0 4px 12px rgba(0,0,0,0.2)",
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
              transform: "rotate(10deg)",
            }}
          >
            <div style={{ width: 14, height: 70, background: "#f472b6", borderRadius: "50%" }} />
          </div>
        </div>
      )}

      {filter.type === "cat" && (
        <div style={{ display: "flex", gap: 50, marginTop: -65 }}>
          <div
            style={{
              width: 0,
              height: 0,
              borderLeft: "26px solid transparent",
              borderRight: "26px solid transparent",
              borderBottom: "55px solid #18181b",
              transform: "rotate(-18deg)",
              position: "relative",
            }}
          >
            <div
              style={{
                position: "absolute",
                top: 18,
                left: -12,
                width: 0,
                height: 0,
                borderLeft: "12px solid transparent",
                borderRight: "12px solid transparent",
                borderBottom: "28px solid #f472b6",
              }}
            />
          </div>
          <div
            style={{
              width: 0,
              height: 0,
              borderLeft: "26px solid transparent",
              borderRight: "26px solid transparent",
              borderBottom: "55px solid #18181b",
              transform: "rotate(18deg)",
              position: "relative",
            }}
          >
            <div
              style={{
                position: "absolute",
                top: 18,
                left: -12,
                width: 0,
                height: 0,
                borderLeft: "12px solid transparent",
                borderRight: "12px solid transparent",
                borderBottom: "28px solid #f472b6",
              }}
            />
          </div>
        </div>
      )}

      {filter.type === "halo" && (
        <div
          style={{
            width: 140,
            height: 44,
            borderRadius: "50%",
            border: "7px solid #fde047",
            boxShadow: "0 0 30px #fde047, inset 0 0 15px #fde047",
            marginTop: -60,
          }}
        />
      )}

      {filter.type === "devil" && (
        <div style={{ display: "flex", gap: 55, marginTop: -50 }}>
          <span style={{ fontSize: 48, transform: "scaleX(-1) rotate(-15deg)" }}>😈</span>
          <span style={{ fontSize: 48, transform: "rotate(15deg)" }}>😈</span>
        </div>
      )}

      {filter.type === "heart_glasses" && (
        <div style={{ display: "flex", gap: 16, marginTop: 40 }}>
          <span style={{ fontSize: 48, filter: "drop-shadow(0 0 8px rgba(244, 63, 94, 0.6))" }}>💕</span>
          <span style={{ fontSize: 48, filter: "drop-shadow(0 0 8px rgba(244, 63, 94, 0.6))" }}>💕</span>
        </div>
      )}

      {filter.type === "blush" && (
        <div style={{ display: "flex", gap: 95, marginTop: 65 }}>
          <div style={{ width: 44, height: 26, background: "rgba(251, 113, 133, 0.6)", borderRadius: "50%", filter: "blur(5px)" }} />
          <div style={{ width: 44, height: 26, background: "rgba(251, 113, 133, 0.6)", borderRadius: "50%", filter: "blur(5px)" }} />
        </div>
      )}

      {filter.type === "star_eyes" && (
        <div style={{ display: "flex", gap: 70, marginTop: 40 }}>
          <span style={{ fontSize: 36, filter: "drop-shadow(0 0 10px #fde047)" }}>✨</span>
          <span style={{ fontSize: 36, filter: "drop-shadow(0 0 10px #fde047)" }}>✨</span>
        </div>
      )}

      {filter.type === "flower_crown" && (
        <div style={{ fontSize: 48, marginTop: -55, letterSpacing: -6 }}>
          🌸🌼🌸🌼🌸
        </div>
      )}

      {filter.type === "puppy" && (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
          <div style={{ display: "flex", gap: 85, marginTop: -60 }}>
            <span style={{ fontSize: 52, transform: "rotate(-25deg)" }}>🐶</span>
            <span style={{ fontSize: 52, transform: "scaleX(-1) rotate(-25deg)" }}>🐶</span>
          </div>
          <div style={{ width: 22, height: 16, background: "#111", borderRadius: "40% 40% 60% 60%", marginTop: 45 }} />
        </div>
      )}

      {filter.type === "party_hat" && (
        <span style={{ fontSize: 70, marginTop: -70, transform: "rotate(-10deg)" }}>🥳</span>
      )}

      {filter.type === "tiara" && (
        <span style={{ fontSize: 66, marginTop: -65 }}>👑</span>
      )}

      {filter.type === "kiss_marks" && (
        <div style={{ display: "flex", gap: 90, marginTop: 55 }}>
          <span style={{ fontSize: 34, transform: "rotate(-15deg)" }}>💋</span>
          <span style={{ fontSize: 28, transform: "rotate(20deg)" }}>💋</span>
        </div>
      )}

      {filter.type === "coquette_bow" && (
        <span style={{ fontSize: 60, marginTop: -60 }}>🎀</span>
      )}

      {filter.type === "bear" && (
        <div style={{ display: "flex", gap: 65, marginTop: -55 }}>
          <div style={{ width: 44, height: 44, background: "#b45309", borderRadius: "50%", border: "4px solid #78350f" }} />
          <div style={{ width: 44, height: 44, background: "#b45309", borderRadius: "50%", border: "4px solid #78350f" }} />
        </div>
      )}

      {filter.type === "shades" && (
        <span style={{ fontSize: 58, marginTop: 35 }}>🕶️</span>
      )}
    </div>
  );
}