import { useEffect, useRef, useState } from "react";
import { useEditor } from "../store";
import { Play, Pause, SkipBack, SkipForward, MonitorPlay } from "lucide-react";
import { formatTime } from "../utils";

export function VideoPlayer() {
  const { state, dispatch } = useEditor();
  const videoRef = useRef<HTMLVideoElement>(null);

  const currentTime = state.currentTime;
  const isPlaying = state.isPlaying;

  // Total duration based on all clips
  const totalDuration = state.timeline.reduce((acc, item) => acc + (item.clipOut - item.clipIn), 0);

  // Find the current clip based on time
  let currentClipItem = null;
  let accumulatedTime = 0;
  
  for (const item of state.timeline) {
    const duration = item.clipOut - item.clipIn;
    if (currentTime >= accumulatedTime && currentTime < accumulatedTime + duration) {
      currentClipItem = item;
      break;
    }
    accumulatedTime += duration;
  }

  // If we are exactly at the end, show the last frame (or keep the last clip)
  if (!currentClipItem && state.timeline.length > 0 && currentTime >= totalDuration) {
    currentClipItem = state.timeline[state.timeline.length - 1];
    // Find accumulated time for the last clip
    accumulatedTime = state.timeline.slice(0, -1).reduce((acc, item) => acc + (item.clipOut - item.clipIn), 0);
  }

  const activeClip = state.clips.find(c => c.id === currentClipItem?.clipId);

  // Offset within the active clip
  const clipTimeOffset = currentClipItem ? currentClipItem.clipIn + (currentTime - accumulatedTime) : 0;

  // Active subtitle segment
  const activeSubtitle = activeClip?.subtitles?.find(
    sub => clipTimeOffset >= sub.start && clipTimeOffset <= sub.end
  );

  // Synchronize actual video tag currentTime
  useEffect(() => {
    if (videoRef.current && activeClip?.file?.type.startsWith('video')) {
      const diff = Math.abs(videoRef.current.currentTime - clipTimeOffset);
      if (diff > 0.4) {
        videoRef.current.currentTime = clipTimeOffset;
      }
    }
  }, [clipTimeOffset, activeClip]);

  // Handle play/pause state of the actual video element
  useEffect(() => {
    if (videoRef.current) {
      if (isPlaying) {
        videoRef.current.play().catch(() => {});
      } else {
        videoRef.current.pause();
      }
    }
  }, [isPlaying]);

  // Simulated playback loop
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isPlaying) {
      interval = setInterval(() => {
        if (currentTime >= totalDuration) {
          dispatch({ type: "SET_IS_PLAYING", payload: false });
          dispatch({ type: "SET_CURRENT_TIME", payload: 0 });
        } else {
          dispatch({ type: "SET_CURRENT_TIME", payload: Math.round((currentTime + 0.1) * 10) / 10 });
        }
      }, 100);
    }
    return () => clearInterval(interval);
  }, [isPlaying, currentTime, totalDuration, dispatch]);

  const togglePlay = () => {
    if (totalDuration === 0) return;
    if (!isPlaying && currentTime >= totalDuration) {
      dispatch({ type: "SET_CURRENT_TIME", payload: 0 });
    }
    dispatch({ type: "SET_IS_PLAYING", payload: !isPlaying });
  };

  const seekStart = () => {
    dispatch({ type: "SET_CURRENT_TIME", payload: 0 });
  };

  const seekEnd = () => {
    dispatch({ type: "SET_CURRENT_TIME", payload: totalDuration });
  };

  return (
    <div className="flex-1 bg-black flex flex-col items-center justify-center relative min-h-0">
      
      {/* Video Display Area */}
      <div className="w-full h-full flex items-center justify-center p-4">
        <div className="relative w-full max-w-4xl aspect-video bg-[#0D0D0D] border border-[#2A2A40] rounded-lg overflow-hidden shadow-2xl flex flex-col items-center justify-center">
          
          {state.timeline.length === 0 ? (
            <div className="flex flex-col items-center text-gray-600">
              <MonitorPlay className="w-16 h-16 mb-4 opacity-20" />
              <p className="font-medium tracking-widest uppercase text-sm">Aucun Média</p>
            </div>
          ) : activeClip ? (
            <div 
              className="w-full h-full relative"
              style={{ backgroundColor: activeClip.color || '#1A1A2E' }}
            >
              {activeClip.file?.type.startsWith('video') ? (
                <video 
                  src={activeClip.url} 
                  className="w-full h-full object-cover"
                  autoPlay
                  muted
                  loop
                />
              ) : (
                <div className="absolute inset-0 flex items-center justify-center text-white/50 text-2xl font-bold uppercase tracking-widest">
                  {activeClip.name}
                </div>
              )}
              {/* Subtitle Overlay */}
              {activeSubtitle && (
                <div className="absolute bottom-16 left-4 right-4 text-center pointer-events-none z-10 flex justify-center">
                  <span className="bg-black/85 text-white font-semibold px-4 py-1.5 rounded-lg text-base md:text-lg shadow-2xl border border-white/10 tracking-wide">
                    {activeSubtitle.text}
                  </span>
                </div>
              )}

              {/* Note d'intention overlay */}
              {currentClipItem?.note && (
                <div className="absolute bottom-4 left-4 right-4 text-center pointer-events-none">
                  <span className="bg-black/70 text-white px-3 py-1 rounded-full text-sm shadow-lg backdrop-blur-sm border border-white/10">
                    "{currentClipItem.note}"
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div className="text-gray-600">Fin de la séquence</div>
          )}

        </div>
      </div>

      {/* Transport Controls */}
      <div className="h-16 w-full bg-[#1A1A2E]/80 backdrop-blur border-t border-[#2A2A40] flex items-center justify-center gap-6 absolute bottom-0 z-10">
        <span className="text-[#E94560] font-mono text-sm w-16 text-right">
          {formatTime(currentTime)}
        </span>
        
        <div className="flex items-center gap-4">
          <button 
            className="text-gray-400 hover:text-white transition-colors"
            onClick={seekStart}
          >
            <SkipBack className="w-5 h-5" fill="currentColor" />
          </button>
          
          <button 
            className="w-10 h-10 rounded-full bg-white text-black flex items-center justify-center hover:bg-[#E94560] hover:text-white transition-colors"
            onClick={togglePlay}
          >
            {isPlaying ? <Pause className="w-5 h-5" fill="currentColor" /> : <Play className="w-5 h-5 ml-1" fill="currentColor" />}
          </button>
          
          <button 
            className="text-gray-400 hover:text-white transition-colors"
            onClick={seekEnd}
          >
            <SkipForward className="w-5 h-5" fill="currentColor" />
          </button>
        </div>

        <span className="text-gray-500 font-mono text-sm w-16 text-left">
          {formatTime(totalDuration)}
        </span>
      </div>

    </div>
  );
}
