import React, { createContext, useContext, useReducer, ReactNode } from "react";
import { Clip, TimelineItem, ChatMessage, AIResponse, SubtitleSegment } from "./types";
import { v4 as uuidv4 } from "uuid";

interface EditorState {
  clips: Clip[];
  timeline: TimelineItem[];
  chatHistory: ChatMessage[];
  globalIntent: string;
  targetDuration: string;
  isProcessingAI: boolean;
  currentTime: number;
  isPlaying: boolean;
  voiceTrack: { name: string; duration: number } | null;
  musicTrack: { name: string; duration: number; genre?: string } | null;
  saveStatus: "saved" | "saving" | "unsaved";
}

type Action =
  | { type: "ADD_CLIPS"; payload: Clip[] }
  | { type: "SET_TIMELINE"; payload: TimelineItem[] }
  | { type: "ADD_TO_TIMELINE"; payload: Clip }
  | { type: "REMOVE_FROM_TIMELINE"; payload: string }
  | { type: "MOVE_TIMELINE_ITEM"; payload: { id: string; direction: "left" | "right" } }
  | { type: "TRIM_TIMELINE_ITEM"; payload: { id: string; type: "in" | "out"; delta: number } }
  | { type: "CYCLE_TRANSITION"; payload: string }
  | { type: "UPDATE_TIMELINE_ITEM"; payload: { id: string; updates: Partial<TimelineItem> } }
  | { type: "ADD_CHAT_MESSAGE"; payload: ChatMessage }
  | { type: "SET_PROCESSING_AI"; payload: boolean }
  | { type: "SET_GLOBAL_INTENT"; payload: string }
  | { type: "SET_TARGET_DURATION"; payload: string }
  | { type: "SET_CURRENT_TIME"; payload: number }
  | { type: "SET_IS_PLAYING"; payload: boolean }
  | { type: "SET_VOICE_TRACK"; payload: { name: string; duration: number } | null }
  | { type: "SET_MUSIC_TRACK"; payload: { name: string; duration: number; genre?: string } | null }
  | { type: "SET_SAVE_STATUS"; payload: "saved" | "saving" | "unsaved" }
  | { type: "SET_CLIP_SUBTITLES"; payload: { clipId: string; subtitles: SubtitleSegment[] } }
  | { type: "RESET_PROJECT"; payload?: { clean: boolean } };

const defaultClips: Clip[] = [
  {
    id: "clip_01",
    name: "01_Drone_Sunset_GoldenHour.mp4",
    duration: 15,
    url: "",
    hasAudio: false,
    fps: 24,
    resolution: "4K (2160p)",
    color: "#E29578" // Peach amber
  },
  {
    id: "clip_02",
    name: "02_Interview_Director_A-Roll.mp4",
    duration: 25,
    url: "",
    hasAudio: true,
    fps: 24,
    resolution: "1080p",
    color: "#457B9D" // Deep slate blue
  },
  {
    id: "clip_03",
    name: "03_Cyberpunk_Street_Chase.mp4",
    duration: 12,
    url: "",
    hasAudio: true,
    fps: 24,
    resolution: "1080p",
    color: "#E94560" // Vibrant crimson
  },
  {
    id: "clip_04",
    name: "04_Ocean_Waves_Macro.mp4",
    duration: 10,
    url: "",
    hasAudio: false,
    fps: 24,
    resolution: "4K (2160p)",
    color: "#83C5BE" // Teal waves
  },
  {
    id: "clip_05",
    name: "05_Cozy_Campfire_Acoustic.mp4",
    duration: 18,
    url: "",
    hasAudio: true,
    fps: 24,
    resolution: "1080p",
    color: "#FFB703" // Warm amber yellow
  }
];

const defaultTimeline: TimelineItem[] = [
  {
    id: "tl_item_1",
    clipId: "clip_01",
    clipIn: 0,
    clipOut: 8,
    transitionNext: "fondu",
    note: "Intro aérienne calme pour poser l'ambiance chaleureuse"
  },
  {
    id: "tl_item_2",
    clipId: "clip_02",
    clipIn: 2,
    clipOut: 12,
    transitionNext: "L-cut",
    note: "On coupe sur la voix du réalisateur avec raccord sonore"
  },
  {
    id: "tl_item_3",
    clipId: "clip_03",
    clipIn: 1,
    clipOut: 7,
    transitionNext: "cut",
    note: "Transition dynamique vers l'action urbaine"
  }
];

const loadInitialState = (): EditorState => {
  const base: EditorState = {
    clips: defaultClips,
    timeline: defaultTimeline,
    chatHistory: [
      {
        id: uuidv4(),
        role: "ai",
        text: "Bonjour réalisateur ! 🎬 Je suis ton monteur professionnel IA.\n\nJ'ai déjà importé quelques superbes rushs de base pour toi (Drone, Interview, Cyberpunk, etc.).\n\nDis-moi ce que tu veux faire ! Par exemple :\n👉 \"Je veux quelque chose de très calme et contemplatif\"\n👉 \"Commence par le clip cyberpunk et fais un montage super dynamique\"\n👉 \"Raccourcis le deuxième clip de 2 secondes\""
      }
    ],
    globalIntent: "vlog",
    targetDuration: "00:30",
    isProcessingAI: false,
    currentTime: 0,
    isPlaying: false,
    voiceTrack: null,
    musicTrack: null,
    saveStatus: "saved"
  };

  try {
    const saved = localStorage.getItem("ai_cutpro_project");
    if (saved) {
      const parsed = JSON.parse(saved);
      const clips = parsed.clips ? parsed.clips.map((c: any) => {
        const defaultMatch = defaultClips.find(dc => dc.id === c.id);
        return {
          ...c,
          url: defaultMatch ? defaultMatch.url : (c.url || "")
        };
      }) : defaultClips;

      return {
        ...base,
        ...parsed,
        clips,
        currentTime: 0,
        isPlaying: false,
        saveStatus: "saved"
      };
    }
  } catch (e) {
    console.error("Failed to load initial state from localStorage", e);
  }
  return base;
};

const initialState = loadInitialState();

function editorReducer(state: EditorState, action: Action): EditorState {
  switch (action.type) {
    case "ADD_CLIPS":
      return { ...state, clips: [...state.clips, ...action.payload], saveStatus: "unsaved" };
    case "SET_TIMELINE":
      return { ...state, timeline: action.payload, saveStatus: "unsaved" };
    case "ADD_TO_TIMELINE": {
      const clip = action.payload;
      const newItem: TimelineItem = {
        id: uuidv4(),
        clipId: clip.id,
        clipIn: 0,
        clipOut: Math.min(clip.duration, 10),
        transitionNext: "cut",
        note: `Ajout manuel de ${clip.name}`
      };
      return { ...state, timeline: [...state.timeline, newItem], saveStatus: "unsaved" };
    }
    case "REMOVE_FROM_TIMELINE":
      return {
        ...state,
        timeline: state.timeline.filter((item) => item.id !== action.payload),
        saveStatus: "unsaved"
      };
    case "MOVE_TIMELINE_ITEM": {
      const { id, direction } = action.payload;
      const index = state.timeline.findIndex((item) => item.id === id);
      if (index === -1) return state;
      const newTimeline = [...state.timeline];
      if (direction === "left" && index > 0) {
        [newTimeline[index - 1], newTimeline[index]] = [newTimeline[index], newTimeline[index - 1]];
      } else if (direction === "right" && index < newTimeline.length - 1) {
        [newTimeline[index + 1], newTimeline[index]] = [newTimeline[index], newTimeline[index + 1]];
      }
      return { ...state, timeline: newTimeline, saveStatus: "unsaved" };
    }
    case "TRIM_TIMELINE_ITEM": {
      const { id, type, delta } = action.payload;
      return {
        ...state,
        timeline: state.timeline.map((item) => {
          if (item.id !== id) return item;
          const clip = state.clips.find((c) => c.id === item.clipId);
          const maxDur = clip ? clip.duration : 30;
          if (type === "in") {
            const newIn = Math.max(0, Math.min(item.clipOut - 1, item.clipIn + delta));
            return { ...item, clipIn: newIn };
          } else {
            const newOut = Math.max(item.clipIn + 1, Math.min(maxDur, item.clipOut + delta));
            return { ...item, clipOut: newOut };
          }
        }),
        saveStatus: "unsaved"
      };
    }
    case "CYCLE_TRANSITION": {
      const transitions = ["cut", "fondu", "J-cut", "L-cut"];
      return {
        ...state,
        timeline: state.timeline.map((item) => {
          if (item.id !== action.payload) return item;
          const currentIdx = transitions.indexOf(item.transitionNext || "cut");
          const nextIdx = (currentIdx + 1) % transitions.length;
          return { ...item, transitionNext: transitions[nextIdx] };
        }),
        saveStatus: "unsaved"
      };
    }
    case "UPDATE_TIMELINE_ITEM":
      return {
        ...state,
        timeline: state.timeline.map((item) =>
          item.id === action.payload.id ? { ...item, ...action.payload.updates } : item
        ),
        saveStatus: "unsaved"
      };
    case "ADD_CHAT_MESSAGE":
      return { ...state, chatHistory: [...state.chatHistory, action.payload] };
    case "SET_PROCESSING_AI":
      return { ...state, isProcessingAI: action.payload };
    case "SET_GLOBAL_INTENT":
      return { ...state, globalIntent: action.payload, saveStatus: "unsaved" };
    case "SET_TARGET_DURATION":
      return { ...state, targetDuration: action.payload, saveStatus: "unsaved" };
    case "SET_CURRENT_TIME":
      return { ...state, currentTime: action.payload };
    case "SET_IS_PLAYING":
      return { ...state, isPlaying: action.payload };
    case "SET_VOICE_TRACK":
      return { ...state, voiceTrack: action.payload, saveStatus: "unsaved" };
    case "SET_MUSIC_TRACK":
      return { ...state, musicTrack: action.payload, saveStatus: "unsaved" };
    case "SET_SAVE_STATUS":
      return { ...state, saveStatus: action.payload };
    case "SET_CLIP_SUBTITLES":
      return {
        ...state,
        clips: state.clips.map(c => c.id === action.payload.clipId ? { ...c, subtitles: action.payload.subtitles } : c),
        saveStatus: "unsaved"
      };
    case "RESET_PROJECT": {
      const clean = action.payload?.clean ?? false;
      return {
        ...state,
        clips: clean ? [] : defaultClips,
        timeline: clean ? [] : defaultTimeline,
        chatHistory: [
          {
            id: uuidv4(),
            role: "ai",
            text: clean 
              ? "Nouveau projet vierge créé ! 🎬 Importe tes propres rushs de caméra ou fichiers audio pour commencer de zéro." 
              : "Projet réinitialisé avec les clips de démonstration ! 🎬 Dis-moi comment tu veux monter ces séquences."
          }
        ],
        globalIntent: "vlog",
        targetDuration: "00:30",
        isProcessingAI: false,
        currentTime: 0,
        isPlaying: false,
        voiceTrack: null,
        musicTrack: null,
        saveStatus: "unsaved"
      };
    }
    default:
      return state;
  }
}

const EditorContext = createContext<{
  state: EditorState;
  dispatch: React.Dispatch<Action>;
} | null>(null);

export function EditorProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(editorReducer, initialState);

  // Auto-save effect
  React.useEffect(() => {
    if (state.saveStatus === "unsaved") {
      dispatch({ type: "SET_SAVE_STATUS", payload: "saving" });
      const timer = setTimeout(() => {
        try {
          const serialized = {
            clips: state.clips.map(c => ({
              id: c.id,
              name: c.name,
              duration: c.duration,
              hasAudio: c.hasAudio,
              fps: c.fps,
              resolution: c.resolution,
              color: c.color,
              subtitles: c.subtitles
            })),
            timeline: state.timeline,
            chatHistory: state.chatHistory,
            globalIntent: state.globalIntent,
            targetDuration: state.targetDuration,
            voiceTrack: state.voiceTrack,
            musicTrack: state.musicTrack
          };
          localStorage.setItem("ai_cutpro_project", JSON.stringify(serialized));
          dispatch({ type: "SET_SAVE_STATUS", payload: "saved" });
        } catch (e) {
          console.error("Auto-save failed:", e);
          dispatch({ type: "SET_SAVE_STATUS", payload: "unsaved" });
        }
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [state.clips, state.timeline, state.chatHistory, state.globalIntent, state.targetDuration, state.voiceTrack, state.musicTrack, state.saveStatus]);

  return <EditorContext.Provider value={{ state, dispatch }}>{children}</EditorContext.Provider>;
}

export function useEditor() {
  const context = useContext(EditorContext);
  if (!context) {
    throw new Error("useEditor must be used within an EditorProvider");
  }
  return context;
}
