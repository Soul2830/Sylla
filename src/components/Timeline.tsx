import { useEditor } from "../store";
import { formatTime } from "../utils";
import { Trash2, MoveLeft, MoveRight, Scissors, Sparkles, Music, Mic, AudioLines, Check, Play, Pause, AlertCircle } from "lucide-react";
import React, { useState, useRef } from "react";

export function Timeline() {
  const { state, dispatch } = useEditor();
  const [showMusicModal, setShowMusicModal] = useState(false);
  const [showVoiceModal, setShowVoiceModal] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [voiceLength, setVoiceLength] = useState(10);
  
  const recordTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Basic Timeline visualization
  // Total duration based on all clips
  const totalDuration = state.timeline.reduce((acc, item) => acc + (item.clipOut - item.clipIn), 0);
  const timelineScale = 12; // 12px per second

  const handleRulerClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left - 120; // start offset 120px
    if (clickX >= 0) {
      const clickedTime = clickX / timelineScale;
      dispatch({ type: "SET_CURRENT_TIME", payload: Math.round(Math.max(0, Math.min(clickedTime, totalDuration)) * 10) / 10 });
    }
  };

  const handleAddMusic = (name: string, duration: number, genre: string) => {
    dispatch({
      type: "SET_MUSIC_TRACK",
      payload: { name, duration, genre }
    });
    setShowMusicModal(false);
  };

  const handleStartSimulatedRecording = () => {
    setIsRecording(true);
    setCountdown(3);
    
    // Countdown 3-2-1
    const countdownInterval = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(countdownInterval);
          // Start actual simulated record progress
          let elapsed = 0;
          recordTimerRef.current = setInterval(() => {
            elapsed += 1;
            if (elapsed >= voiceLength) {
              handleStopRecording(elapsed);
            }
          }, 1000);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const handleStopRecording = (forcedLength?: number) => {
    if (recordTimerRef.current) {
      clearInterval(recordTimerRef.current);
    }
    setIsRecording(false);
    const finalLength = forcedLength || 8;
    dispatch({
      type: "SET_VOICE_TRACK",
      payload: { name: `Enregistrement Voix-Off #${Math.floor(Math.random() * 900) + 100}`, duration: finalLength }
    });
    setShowVoiceModal(false);
  };

  return (
    <div className="h-96 bg-[#0D0D0D] border-t border-[#2A2A40] flex flex-col shrink-0 relative overflow-hidden">
      
      {/* Time ruler */}
      <div 
        onClick={handleRulerClick}
        className="h-6 border-b border-[#2A2A40] bg-[#1A1A2E] flex relative items-center select-none cursor-ew-resize hover:bg-[#1f1f3a]/80 transition-colors"
      >
        {Array.from({ length: 60 }).map((_, i) => (
          <div 
            key={i} 
            className="absolute h-full flex items-end pb-1 border-l border-[#2A2A40]" 
            style={{ left: i * 5 * timelineScale + 120 }}
          >
            <span className="text-[10px] text-gray-500 ml-1">{formatTime(i * 5)}</span>
          </div>
        ))}
      </div>

      {/* Tracks Container */}
      <div className="flex-1 overflow-x-auto overflow-y-auto relative p-2 space-y-2">
        
        {/* Track 1 - Video */}
        <div className="h-16 bg-[#1A1A2E]/50 rounded flex relative border border-[#2A2A40]/50">
          <div className="w-28 border-r border-[#2A2A40]/50 shrink-0 flex items-center px-3 justify-between bg-[#111124]">
            <span className="text-xs font-semibold text-gray-400">V1 (Vidéo)</span>
          </div>
          
          <div className="flex-1 relative min-w-[1000px]">
            {state.timeline.map((item, index) => {
              const previousDuration = state.timeline
                .slice(0, index)
                .reduce((acc, prev) => acc + (prev.clipOut - prev.clipIn), 0);
              
              const duration = item.clipOut - item.clipIn;
              const clip = state.clips.find(c => c.id === item.clipId);

              return (
                <div 
                  key={item.id}
                  className="absolute h-full top-0 p-1 transition-all duration-300"
                  style={{ 
                    left: previousDuration * timelineScale,
                    width: duration * timelineScale
                  }}
                >
                  <div 
                    className="w-full h-full rounded border border-[#E94560]/30 overflow-hidden relative cursor-pointer hover:border-[#E94560] transition-colors"
                    style={{ backgroundColor: clip?.color || '#2A2A40' }}
                  >
                    <div className="absolute inset-0 bg-black/40 px-2 py-1 flex flex-col justify-between">
                      <span className="text-[10px] text-white font-medium truncate block">{clip?.name || 'Clip introuvable'}</span>
                      <div className="flex items-center justify-between">
                        <span className="text-[9px] text-gray-400 font-mono">{formatTime(duration)}</span>
                        {item.transitionNext && (
                          <span 
                            onClick={() => dispatch({ type: "CYCLE_TRANSITION", payload: item.id })}
                            className="bg-[#E94560] hover:bg-[#ff4f6d] text-white px-1 py-0.5 rounded text-[8px] uppercase tracking-wider font-semibold cursor-pointer"
                            title="Changer la transition"
                          >
                            {item.transitionNext}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Track 2 - Audio */}
        <div className="h-10 bg-[#1A1A2E]/50 rounded flex relative border border-[#2A2A40]/50">
          <div className="w-28 border-r border-[#2A2A40]/50 shrink-0 flex items-center px-3 bg-[#111124]">
            <span className="text-xs font-semibold text-gray-400">A1 (Audio)</span>
          </div>
          <div className="flex-1 relative min-w-[1000px]">
             {state.timeline.map((item, index) => {
              const previousDuration = state.timeline
                .slice(0, index)
                .reduce((acc, prev) => acc + (prev.clipOut - prev.clipIn), 0);
              
              const duration = item.clipOut - item.clipIn;
              const clip = state.clips.find(c => c.id === item.clipId);

              if (!clip?.hasAudio) return null;

              return (
                <div 
                  key={`audio-${item.id}`}
                  className="absolute h-full top-0 p-1"
                  style={{ 
                    left: previousDuration * timelineScale,
                    width: duration * timelineScale
                  }}
                >
                  <div className="w-full h-full rounded bg-[#4CAF50]/10 border border-[#4CAF50]/20 overflow-hidden flex items-center px-2">
                     <div className="w-full h-3 opacity-40" style={{ background: 'repeating-linear-gradient(90deg, #4CAF50, #4CAF50 1px, transparent 1px, transparent 3px)' }}></div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Track 3 - Musique (M1) */}
        {state.musicTrack ? (
          <div className="h-10 bg-[#1C122C]/60 rounded flex relative border border-[#6366F1]/30">
            <div className="w-28 border-r border-[#6366F1]/20 shrink-0 flex items-center px-3 justify-between bg-[#110B1E]">
              <span className="text-xs font-semibold text-[#818CF8]">M1 (Musique)</span>
              <button onClick={() => dispatch({ type: "SET_MUSIC_TRACK", payload: null })} className="text-gray-400 hover:text-red-400 transition-colors">
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
            <div className="flex-1 relative min-w-[1000px] p-1">
              <div 
                className="h-full rounded bg-[#6366F1]/20 border border-[#6366F1]/30 flex items-center justify-between px-3"
                style={{ width: state.musicTrack.duration * timelineScale }}
              >
                <div className="flex items-center gap-2">
                  <Music className="w-3.5 h-3.5 text-[#818CF8]" />
                  <span className="text-[10px] text-white font-medium truncate max-w-[160px]">{state.musicTrack.name}</span>
                  <span className="text-[9px] text-[#818CF8] font-mono">({state.musicTrack.genre})</span>
                </div>
                <span className="text-[9px] text-gray-400 font-mono">{formatTime(state.musicTrack.duration)}</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="h-10 bg-[#1A1A2E]/20 rounded flex relative border border-[#2A2A40]/30 border-dashed">
            <div className="w-28 border-r border-[#2A2A40]/30 shrink-0 flex items-center px-3 bg-[#111124]/40">
              <span className="text-xs font-semibold text-gray-500">M1 (Musique)</span>
            </div>
            <div className="flex-1 flex items-center px-4">
              <button 
                onClick={() => setShowMusicModal(true)}
                className="flex items-center gap-1.5 bg-[#6366F1]/10 hover:bg-[#6366F1]/20 text-[#818CF8] px-2.5 py-0.5 rounded text-[10px] font-bold border border-[#6366F1]/20 transition-all cursor-pointer"
              >
                <Music className="w-3 h-3" />
                Ajouter une Musique
              </button>
            </div>
          </div>
        )}

        {/* Track 4 - Voix-Off (VO1) */}
        {state.voiceTrack ? (
          <div className="h-10 bg-[#2D161F]/60 rounded flex relative border border-[#EC4899]/30">
            <div className="w-28 border-r border-[#EC4899]/20 shrink-0 flex items-center px-3 justify-between bg-[#1D0C13]">
              <span className="text-xs font-semibold text-[#F472B6]">VO1 (Voix)</span>
              <button onClick={() => dispatch({ type: "SET_VOICE_TRACK", payload: null })} className="text-gray-400 hover:text-red-400 transition-colors">
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
            <div className="flex-1 relative min-w-[1000px] p-1">
              <div 
                className="h-full rounded bg-[#EC4899]/20 border border-[#EC4899]/30 flex items-center justify-between px-3"
                style={{ width: state.voiceTrack.duration * timelineScale }}
              >
                <div className="flex items-center gap-2">
                  <Mic className="w-3.5 h-3.5 text-[#F472B6]" />
                  <span className="text-[10px] text-white font-medium truncate max-w-[200px]">{state.voiceTrack.name}</span>
                </div>
                <span className="text-[9px] text-gray-400 font-mono">{formatTime(state.voiceTrack.duration)}</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="h-10 bg-[#1A1A2E]/20 rounded flex relative border border-[#2A2A40]/30 border-dashed">
            <div className="w-28 border-r border-[#2A2A40]/30 shrink-0 flex items-center px-3 bg-[#111124]/40">
              <span className="text-xs font-semibold text-gray-500">VO1 (Voix)</span>
            </div>
            <div className="flex-1 flex items-center px-4">
              <button 
                onClick={() => setShowVoiceModal(true)}
                className="flex items-center gap-1.5 bg-[#EC4899]/10 hover:bg-[#EC4899]/20 text-[#F472B6] px-2.5 py-0.5 rounded text-[10px] font-bold border border-[#EC4899]/20 transition-all cursor-pointer"
              >
                <Mic className="w-3 h-3" />
                Enregistrer Voix-Off
              </button>
            </div>
          </div>
        )}

      </div>

      {/* Interactive Controls List for Timeline items */}
      <div className="h-28 bg-[#131326] border-t border-[#2A2A40] flex items-center overflow-x-auto px-4 py-2 gap-3 shrink-0">
        <div className="flex flex-col shrink-0 pr-3 border-r border-[#2A2A40] justify-center h-full">
          <span className="text-xs font-semibold text-white uppercase tracking-wider flex items-center gap-1">
            <Scissors className="w-3.5 h-3.5 text-[#E94560]" />
            Ajuster la Séquence
          </span>
          <span className="text-[10px] text-gray-400 mt-1">{state.timeline.length} clips assemblés</span>
        </div>

        {state.timeline.length === 0 ? (
          <div className="flex-1 flex items-center justify-center text-sm text-gray-500 italic">
            Clique sur les clips de la Médiathèque à gauche pour les ajouter à ta timeline.
          </div>
        ) : (
          state.timeline.map((item, index) => {
            const clip = state.clips.find((c) => c.id === item.clipId);
            return (
              <div 
                key={`ctrl-${item.id}`} 
                className="bg-[#0D0D0D] border border-[#2B2B42] rounded-lg p-2 flex flex-col justify-between w-64 h-full shrink-0 hover:border-[#E94560] transition-colors relative"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-semibold text-gray-200 truncate flex-1 block" title={clip?.name}>
                    {index + 1}. {clip?.name || "Clip inconnu"}
                  </span>
                  
                  <div className="flex items-center gap-1 shrink-0">
                    <button 
                      onClick={() => dispatch({ type: "MOVE_TIMELINE_ITEM", payload: { id: item.id, direction: "left" } })}
                      className="p-1 hover:bg-[#2A2A40] text-gray-400 hover:text-white rounded transition-colors"
                      title="Déplacer vers la gauche"
                      disabled={index === 0}
                    >
                      <MoveLeft className="w-3.5 h-3.5" />
                    </button>
                    <button 
                      onClick={() => dispatch({ type: "MOVE_TIMELINE_ITEM", payload: { id: item.id, direction: "right" } })}
                      className="p-1 hover:bg-[#2A2A40] text-gray-400 hover:text-white rounded transition-colors"
                      title="Déplacer vers la droite"
                      disabled={index === state.timeline.length - 1}
                    >
                      <MoveRight className="w-3.5 h-3.5" />
                    </button>
                    <button 
                      onClick={() => dispatch({ type: "REMOVE_FROM_TIMELINE", payload: item.id })}
                      className="p-1 hover:bg-[#E94560]/20 text-gray-400 hover:text-[#E94560] rounded transition-colors"
                      title="Supprimer du montage"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] text-gray-400">
                  <div className="flex items-center gap-1 bg-[#1A1A2E] px-1.5 py-0.5 rounded border border-[#2A2A40]">
                    <span>Durée:</span>
                    <span className="font-mono text-white">{item.clipOut - item.clipIn}s</span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button 
                      onClick={() => dispatch({ type: "TRIM_TIMELINE_ITEM", payload: { id: item.id, type: "out", delta: -1 } })}
                      className="bg-[#1C1C30] hover:bg-[#2C2C4A] text-white px-1 py-0.5 rounded border border-[#2A2A40]"
                      title="Raccourcir d'une seconde"
                    >
                      -1s
                    </button>
                    <button 
                      onClick={() => dispatch({ type: "TRIM_TIMELINE_ITEM", payload: { id: item.id, type: "out", delta: 1 } })}
                      className="bg-[#1C1C30] hover:bg-[#2C2C4A] text-white px-1 py-0.5 rounded border border-[#2A2A40]"
                      title="Rallonger d'une seconde"
                    >
                      +1s
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[10px] text-gray-500 mt-1">
                  <span className="truncate flex-1 pr-1 italic" title={item.note}>
                    {item.note ? `"${item.note}"` : "Sans note"}
                  </span>
                  
                  <span 
                    onClick={() => dispatch({ type: "CYCLE_TRANSITION", payload: item.id })}
                    className="bg-[#2A2A40] text-gray-300 hover:text-white px-1.5 py-0.5 rounded cursor-pointer shrink-0 border border-[#3A3A5A]"
                  >
                    Transition: <strong className="text-white uppercase">{item.transitionNext || "cut"}</strong>
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Dynamic Playhead indicator */}
      <div 
        className="absolute top-0 bottom-[112px] w-[1px] bg-[#E94560] z-10 pointer-events-none transition-all duration-100 ease-out"
        style={{ left: 120 + state.currentTime * timelineScale }}
      >
        <div className="w-3 h-3 rotate-45 bg-[#E94560] -ml-[5px] -mt-[6px] shadow-lg"></div>
      </div>

      {/* Music Modal Overlay */}
      {showMusicModal && (
        <div className="absolute inset-0 bg-black/85 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#1A1A2E] border border-[#2A2A40] rounded-xl max-w-md w-full p-5 shadow-2xl relative">
            <div className="flex items-center justify-between border-b border-[#2A2A40] pb-3 mb-4">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <Music className="w-4 h-4 text-[#818CF8]" />
                Ajouter une Musique de Fond
              </h3>
              <button 
                onClick={() => setShowMusicModal(false)}
                className="text-gray-400 hover:text-white text-xs px-2 py-1 bg-black/30 rounded cursor-pointer"
              >
                Fermer
              </button>
            </div>
            
            <p className="text-xs text-gray-400 mb-4">Sélectionne une piste audio libre de droits pour dynamiser ton montage :</p>
            
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {[
                { name: "Sunset Drive", duration: 30, genre: "Synthwave rétro" },
                { name: "Morning Lo-Fi Coffee", duration: 45, genre: "Lo-Fi Détente" },
                { name: "Epic Cinematic Strings", duration: 25, genre: "Orchestre Intense" },
                { name: "Acoustique Cozy Folk", duration: 35, genre: "Guitare acoustique" },
              ].map((m) => (
                <div 
                  key={m.name} 
                  onClick={() => handleAddMusic(m.name, m.duration, m.genre)}
                  className="p-2.5 bg-[#0D0D0D] hover:bg-[#6366F1]/10 border border-[#2A2A40] hover:border-[#6366F1]/40 rounded-lg flex items-center justify-between cursor-pointer group transition-all"
                >
                  <div>
                    <span className="text-xs font-semibold text-white group-hover:text-[#818CF8] transition-colors">{m.name}</span>
                    <span className="text-[10px] text-gray-500 block">{m.genre}</span>
                  </div>
                  <span className="text-xs font-mono text-gray-400 bg-[#1A1A2E] px-2 py-0.5 rounded">{formatTime(m.duration)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Voiceover Modal Overlay */}
      {showVoiceModal && (
        <div className="absolute inset-0 bg-black/85 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#1A1A2E] border border-[#2A2A40] rounded-xl max-w-md w-full p-5 shadow-2xl relative">
            <div className="flex items-center justify-between border-b border-[#2A2A40] pb-3 mb-4">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <Mic className="w-4 h-4 text-[#F472B6]" />
                Enregistrer une Voix-Off
              </h3>
              <button 
                onClick={() => setShowVoiceModal(false)}
                className="text-gray-400 hover:text-white text-xs px-2 py-1 bg-black/30 rounded cursor-pointer"
              >
                Fermer
              </button>
            </div>

            {isRecording ? (
              <div className="flex flex-col items-center justify-center py-6 text-center">
                {countdown > 0 ? (
                  <>
                    <span className="text-4xl font-extrabold text-[#F472B6] animate-ping mb-2">{countdown}</span>
                    <span className="text-xs text-gray-400">Prépare ton micro...</span>
                  </>
                ) : (
                  <>
                    <div className="w-16 h-16 rounded-full bg-red-600/20 border-2 border-red-500 flex items-center justify-center animate-pulse mb-4">
                      <Mic className="w-8 h-8 text-red-500" />
                    </div>
                    <span className="text-xs text-white font-semibold animate-pulse">Enregistrement en cours...</span>
                    <span className="text-[10px] text-red-400 mt-1 font-mono">Enregistrement audio en direct simulé</span>
                    <button 
                      onClick={() => handleStopRecording(voiceLength)}
                      className="mt-5 bg-red-600 hover:bg-red-500 text-white text-xs font-bold px-4 py-2 rounded-full shadow transition-all cursor-pointer"
                    >
                      Terminer et Insérer ({voiceLength}s)
                    </button>
                  </>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-xs text-gray-400">Configure la durée simulée de ton commentaire vocal et commence l'enregistrement :</p>
                
                <div>
                  <label className="text-[10px] text-gray-400 block mb-1 font-semibold">Durée de la voix-off :</label>
                  <select 
                    value={voiceLength} 
                    onChange={(e) => setVoiceLength(Number(e.target.value))}
                    className="w-full bg-[#0D0D0D] border border-[#2A2A40] rounded p-2 text-xs text-white outline-none"
                  >
                    <option value={5}>5 secondes (Rapide)</option>
                    <option value={10}>10 secondes (Standard)</option>
                    <option value={15}>15 secondes (Détaillé)</option>
                    <option value={20}>20 secondes (Long)</option>
                  </select>
                </div>

                <button 
                  onClick={handleStartSimulatedRecording}
                  className="w-full bg-[#EC4899] hover:bg-[#ff5cae] text-white py-2.5 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg"
                >
                  <Mic className="w-4 h-4" />
                  Lancer l'Enregistrement Micro
                </button>
              </div>
            )}
          </div>
        </div>
      )}

    </div>
  );
}
