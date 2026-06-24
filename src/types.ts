export interface SubtitleSegment {
  id: string;
  start: number; // relative to clip (seconds)
  end: number;   // relative to clip (seconds)
  text: string;
}

export interface Clip {
  id: string;
  name: string;
  duration: number;
  url: string; // Object URL for preview
  file?: File;
  hasAudio: boolean;
  fps: number;
  resolution: string;
  color?: string; // For mock visual representation if needed
  subtitles?: SubtitleSegment[];
}

export interface TimelineItem {
  id: string;
  clipId: string;
  clipIn: number; // In-point in the source clip (seconds)
  clipOut: number; // Out-point in the source clip (seconds)
  transitionNext?: string;
  note?: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "ai";
  text: string;
  aiData?: AIResponse; // Structured data from AI
}

export interface AIResponse {
  intention_comprise: string;
  timeline: {
    clip_id: string;
    debut: number;
    fin: number;
    transition_suivante?: string;
    note_monteur?: string;
  }[];
  rythme_global: string;
  suggestions_musique: string;
  questions_au_realisateur: string[];
}
