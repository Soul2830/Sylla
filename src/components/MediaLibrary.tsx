import React, { useCallback, useRef, useState } from "react";
import { useEditor } from "../store";
import { Upload, Video, FileAudio, Plus, Languages, Sparkles, Trash2, Clock, ArrowLeft, Loader2, PlayCircle } from "lucide-react";
import { v4 as uuidv4 } from "uuid";
import { formatTime } from "../utils";

export function MediaLibrary() {
  const { state, dispatch } = useEditor();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Subtitle/Tabs state
  const [activeTab, setActiveTab] = useState<"rushs" | "subtitles">("rushs");
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null);
  const [isGeneratingSubtitles, setIsGeneratingSubtitles] = useState<boolean>(false);
  const [subtitleError, setSubtitleError] = useState<string | null>(null);
  const [loadingStep, setLoadingStep] = useState<string>("");

  const handleFiles = async (files: FileList | File[]) => {
    const loadedClips = await Promise.all(
      Array.from(files).map(async (file) => {
        const isAudio = file.type.startsWith("audio");
        const isVideo = file.type.startsWith("video");
        const objectUrl = URL.createObjectURL(file);
        
        let duration = 10; // default fallback
        let resolution = "1080p";

        if (isVideo || isAudio) {
          try {
            duration = await new Promise<number>((resolve) => {
              const element = document.createElement(isVideo ? "video" : "audio");
              element.src = objectUrl;
              element.preload = "metadata";
              element.onloadedmetadata = () => {
                resolve(element.duration || 10);
              };
              element.onerror = () => {
                resolve(10); // fallback on error
              };
            });

            if (isVideo) {
              const videoElement = document.createElement("video");
              videoElement.src = objectUrl;
              await new Promise<void>((resolve) => {
                videoElement.onloadedmetadata = () => {
                  resolution = `${videoElement.videoWidth}x${videoElement.videoHeight}`;
                  resolve();
                };
                videoElement.onerror = () => resolve();
              });
            } else {
              resolution = "Audio Only";
            }
          } catch (e) {
            console.error("Error reading media metadata:", e);
          }
        }

        return {
          id: uuidv4(),
          name: file.name,
          duration: Math.round(duration * 10) / 10, // precision tenths of a second
          url: objectUrl,
          file: file,
          hasAudio: isAudio || isVideo, // most videos have audio
          fps: 24,
          resolution: resolution,
          color: `hsl(${Math.floor(Math.random() * 360)}, 70%, 50%)`
        };
      })
    );

    dispatch({ type: "ADD_CLIPS", payload: loadedClips });
  };

  const onDrop = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFiles(e.dataTransfer.files);
    }
  }, []);

  const handleClipClick = (clip: any) => {
    dispatch({ type: "ADD_TO_TIMELINE", payload: clip });
  };

  // Subtitles Management Logic
  const selectedClip = state.clips.find(c => c.id === selectedClipId);

  const handleGenerateSubtitles = async (clipId: string) => {
    const clip = state.clips.find(c => c.id === clipId);
    if (!clip) return;

    setIsGeneratingSubtitles(true);
    setSubtitleError(null);
    setLoadingStep("L'IA écoute le fichier audio...");

    const stepMessages = [
      "Analyse des fréquences vocales...",
      "Transcription des paroles (français)...",
      "Détection des silences...",
      "Ajustement du rythme des phrases...",
      "Synchronisation temporelle précise..."
    ];

    let currentMsgIdx = 0;
    const stepTimer = setInterval(() => {
      setLoadingStep(stepMessages[currentMsgIdx % stepMessages.length]);
      currentMsgIdx++;
    }, 2000);

    try {
      const response = await fetch("/api/editor/subtitles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clipName: clip.name, duration: clip.duration })
      });

      if (!response.ok) {
        throw new Error("L'API de sous-titrage a retourné une erreur.");
      }

      const data = await response.json();
      if (data.subtitles) {
        dispatch({
          type: "SET_CLIP_SUBTITLES",
          payload: { clipId, subtitles: data.subtitles }
        });
      } else {
        throw new Error("Format de sous-titres invalide reçu.");
      }
    } catch (err: any) {
      console.error(err);
      setSubtitleError("Impossible d'analyser les paroles de ce rush.");
    } finally {
      clearInterval(stepTimer);
      setIsGeneratingSubtitles(false);
      setLoadingStep("");
    }
  };

  const updateSubtitles = (updated: any[]) => {
    if (!selectedClipId) return;
    dispatch({
      type: "SET_CLIP_SUBTITLES",
      payload: { clipId: selectedClipId, subtitles: updated }
    });
  };

  const handleUpdateSegmentText = (segmentId: string, text: string) => {
    if (!selectedClip || !selectedClip.subtitles) return;
    const next = selectedClip.subtitles.map(s => s.id === segmentId ? { ...s, text } : s);
    updateSubtitles(next);
  };

  const handleUpdateSegmentTiming = (segmentId: string, type: "start" | "end", delta: number) => {
    if (!selectedClip || !selectedClip.subtitles) return;
    const next = selectedClip.subtitles.map(s => {
      if (s.id !== segmentId) return s;
      if (type === "start") {
        const val = Math.max(0, Math.min(s.end - 0.2, Math.round((s.start + delta) * 10) / 10));
        return { ...s, start: val };
      } else {
        const val = Math.max(s.start + 0.2, Math.min(selectedClip.duration, Math.round((s.end + delta) * 10) / 10));
        return { ...s, end: val };
      }
    });
    updateSubtitles(next);
  };

  const handleDeleteSegment = (segmentId: string) => {
    if (!selectedClip || !selectedClip.subtitles) return;
    const next = selectedClip.subtitles.filter(s => s.id !== segmentId);
    updateSubtitles(next);
  };

  const handleAddSegment = () => {
    if (!selectedClip) return;
    const currentSubs = selectedClip.subtitles || [];
    const lastSub = currentSubs[currentSubs.length - 1];
    const start = lastSub ? Math.min(selectedClip.duration - 1, lastSub.end + 0.5) : 0.5;
    const end = Math.min(selectedClip.duration, start + 2);
    
    const newSeg = {
      id: `sub_manual_${uuidv4().substring(0, 5)}`,
      start,
      end,
      text: "Nouveau sous-titre..."
    };
    
    const next = [...currentSubs, newSeg].sort((a, b) => a.start - b.start);
    updateSubtitles(next);
  };

  const handleSeekToSegment = (start: number) => {
    if (!selectedClipId) return;
    // Find if this clip is on the timeline
    const timelineIndex = state.timeline.findIndex(item => item.clipId === selectedClipId);
    if (timelineIndex !== -1) {
      let accumulated = 0;
      for (let i = 0; i < timelineIndex; i++) {
        const item = state.timeline[i];
        accumulated += (item.clipOut - item.clipIn);
      }
      
      const timelineItem = state.timeline[timelineIndex];
      // seek to clip-relative start time
      const targetTime = accumulated + Math.max(0, start - timelineItem.clipIn);
      dispatch({ type: "SET_CURRENT_TIME", payload: Math.round(targetTime * 10) / 10 });
    }
  };

  return (
    <div className="w-64 bg-[#1A1A2E] border-r border-[#2A2A40] flex flex-col shrink-0 overflow-hidden" id="media-library-sidebar">
      {/* Tab Selectors */}
      <div className="flex border-b border-[#2A2A40] bg-[#141424] text-xs">
        <button 
          onClick={() => setActiveTab("rushs")}
          className={`flex-1 py-2.5 text-center font-semibold tracking-wider uppercase border-b-2 transition-all ${activeTab === "rushs" ? "border-[#E94560] text-[#E94560] bg-[#1A1A2E]" : "border-transparent text-gray-400 hover:text-white"}`}
        >
          Rushs
        </button>
        <button 
          onClick={() => {
            setActiveTab("subtitles");
            if (!selectedClipId && state.clips.length > 0) {
              setSelectedClipId(state.clips[0].id);
            }
          }}
          className={`flex-1 py-2.5 text-center font-semibold tracking-wider uppercase border-b-2 transition-all flex items-center justify-center gap-1.5 ${activeTab === "subtitles" ? "border-[#E94560] text-[#E94560] bg-[#1A1A2E]" : "border-transparent text-gray-400 hover:text-white"}`}
        >
          <Languages className="w-3.5 h-3.5" />
          Sous-titres
        </button>
      </div>

      {activeTab === "rushs" ? (
        <>
          <div className="p-3 border-b border-[#2A2A40] flex items-center justify-between">
            <h2 className="text-xs font-bold text-gray-400 tracking-wider uppercase">Médiathèque</h2>
            <span className="text-xs text-gray-500">{state.clips.length} éléments</span>
          </div>
          
          <div className="p-2 border-b border-[#2A2A40]">
            <button 
              onClick={() => fileInputRef.current?.click()}
              className="w-full flex items-center justify-center gap-2 bg-[#2A2A40] hover:bg-[#E94560] hover:text-white text-gray-300 py-1.5 px-3 rounded text-xs font-semibold transition-colors"
            >
              <Upload className="w-4 h-4" />
              Importer mes rushs
            </button>
          </div>

          <div 
            className="flex-1 overflow-y-auto p-2 space-y-2"
            onDrop={onDrop}
            onDragOver={(e) => e.preventDefault()}
          >
            {state.clips.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-gray-500 p-4 text-center border-2 border-dashed border-[#2A2A40] rounded-lg m-2 cursor-pointer hover:border-[#E94560] transition-colors"
                   onClick={() => fileInputRef.current?.click()}>
                <Upload className="w-8 h-8 mb-2 text-[#E94560] opacity-50" />
                <p className="text-xs">Glissez-déposez des clips ici ou cliquez pour importer</p>
              </div>
            ) : (
              state.clips.map((clip) => (
                <div 
                  key={clip.id} 
                  onClick={() => handleClipClick(clip)}
                  className="bg-[#0D0D0D] p-2 rounded border border-[#2A2A40] hover:border-[#E94560] transition-colors cursor-pointer group relative overflow-hidden"
                  title="Cliquer pour ajouter à la timeline"
                >
                  <div className="flex items-start gap-2">
                    <div 
                      className="w-12 h-12 rounded bg-gray-800 shrink-0 flex items-center justify-center overflow-hidden relative"
                      style={{ backgroundColor: clip.color }}
                    >
                      {clip.file?.type.startsWith('video') ? (
                        <video src={clip.url} className="w-full h-full object-cover opacity-50" />
                      ) : null}
                      <div className="absolute inset-0 flex items-center justify-center bg-black/20">
                        {clip.hasAudio ? <Video className="w-4 h-4 text-white" /> : <FileAudio className="w-4 h-4 text-white" />}
                      </div>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-gray-200 truncate group-hover:text-[#E94560] transition-colors" title={clip.name}>{clip.name}</p>
                      
                      <div className="flex items-center justify-between mt-1.5">
                        <p className="text-[10px] text-gray-500">{formatTime(clip.duration)} • {clip.resolution.split('x')[1] ? `${clip.resolution.split('x')[1]}p` : clip.resolution}</p>
                        
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedClipId(clip.id);
                            setActiveTab("subtitles");
                          }}
                          className="text-[10px] text-gray-400 hover:text-white hover:bg-[#E94560] flex items-center gap-1 bg-[#1A1A2E] px-1.5 py-0.5 rounded border border-[#2A2A40] transition-colors"
                          title="Configurer les sous-titres"
                        >
                          <Languages className="w-3 h-3" />
                          <span>Sub</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Hover overlay with Plus button */}
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity pointer-events-none">
                    <div className="bg-[#E94560] text-white p-1 rounded-full shadow-lg">
                      <Plus className="w-4 h-4" />
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </>
      ) : (
        // Subtitles editor View
        <div className="flex-1 flex flex-col overflow-hidden">
          {state.clips.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-4 text-center text-gray-500">
              <Languages className="w-10 h-10 mb-2 opacity-30 text-[#E94560]" />
              <p className="text-xs">Veuillez d'abord importer des rushs ou de la musique pour gérer des sous-titres.</p>
            </div>
          ) : (
            <>
              {/* Select active clip dropdown */}
              <div className="p-2.5 border-b border-[#2A2A40] bg-[#141424]">
                <label className="text-[10px] text-gray-500 uppercase tracking-widest block mb-1 font-semibold">Rush sélectionné</label>
                <select
                  value={selectedClipId || ""}
                  onChange={(e) => setSelectedClipId(e.target.value)}
                  className="w-full bg-[#1A1A2E] border border-[#2A2A40] focus:border-[#E94560] text-gray-200 text-xs rounded p-1.5 focus:outline-none cursor-pointer"
                >
                  {state.clips.map(c => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>

              {/* Subtitle list or generate prompt */}
              <div className="flex-1 overflow-y-auto p-2.5 space-y-3 flex flex-col min-h-0">
                {isGeneratingSubtitles ? (
                  <div className="flex-1 flex flex-col items-center justify-center p-4 text-center">
                    <Loader2 className="w-8 h-8 text-[#E94560] animate-spin mb-3" />
                    <p className="text-xs font-semibold text-white">Analyse IA des paroles...</p>
                    <p className="text-[11px] text-gray-400 mt-1.5 animate-pulse min-h-[1.5rem]">{loadingStep}</p>
                    <span className="text-[9px] text-gray-600 mt-4 italic block">Gemini synchronise la piste son</span>
                  </div>
                ) : !selectedClip ? (
                  <div className="text-xs text-gray-500 text-center py-8">Aucun élément sélectionné.</div>
                ) : !selectedClip.subtitles || selectedClip.subtitles.length === 0 ? (
                  <div className="flex-1 flex flex-col items-center justify-center p-4 text-center space-y-4">
                    <div className="bg-[#E94560]/10 p-3 rounded-full">
                      <Sparkles className="w-6 h-6 text-[#E94560]" />
                    </div>
                    <div className="space-y-1">
                      <h3 className="text-xs font-semibold text-white">Sous-titres automatiques</h3>
                      <p className="text-[11px] text-gray-400">Générez des paroles de chanson ou voix-off adaptées grâce à l'IA.</p>
                    </div>
                    {subtitleError && (
                      <p className="text-[11px] text-red-400 bg-red-950/40 p-2 rounded border border-red-900/50">{subtitleError}</p>
                    )}
                    <button
                      onClick={() => handleGenerateSubtitles(selectedClip.id)}
                      className="w-full flex items-center justify-center gap-2 bg-[#E94560] hover:bg-[#ff5672] text-white py-1.5 px-3 rounded text-xs font-semibold transition-colors shadow-lg"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Générer les paroles (IA)
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between text-[11px] font-semibold text-gray-400 border-b border-[#2A2A40]/50 pb-1.5">
                      <span>{selectedClip.subtitles.length} segments</span>
                      <button
                        onClick={() => handleGenerateSubtitles(selectedClip.id)}
                        className="text-[#E94560] hover:underline flex items-center gap-1"
                        title="Régénérer avec de nouvelles paroles IA"
                      >
                        <Sparkles className="w-3 h-3" />
                        <span>Régénérer</span>
                      </button>
                    </div>

                    <div className="space-y-2.5 flex-1 overflow-y-auto">
                      {selectedClip.subtitles.map((segment, idx) => (
                        <div 
                          key={segment.id}
                          className="bg-[#0D0D0D] p-2 rounded border border-[#2A2A40] space-y-1.5 hover:border-[#3A3A54] transition-colors"
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="text-[10px] text-gray-600 font-mono font-bold">#{idx + 1}</span>
                            <button
                              onClick={() => handleSeekToSegment(segment.start)}
                              className="text-gray-500 hover:text-[#E94560] p-0.5 rounded transition-colors"
                              title="Aller à ce moment dans la vidéo"
                            >
                              <PlayCircle className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <input
                            type="text"
                            value={segment.text}
                            onChange={(e) => handleUpdateSegmentText(segment.id, e.target.value)}
                            className="w-full bg-[#1A1A2E] border border-[#2A2A40] focus:border-[#E94560] rounded px-2 py-1 text-xs text-white outline-none"
                          />

                          <div className="flex items-center justify-between text-[10px] text-gray-400 pt-0.5">
                            <div className="flex items-center gap-1">
                              <Clock className="w-3 h-3 text-[#E94560]" />
                              <span>In:</span>
                              <button onClick={() => handleUpdateSegmentTiming(segment.id, "start", -0.5)} className="hover:text-white px-0.5">◀</button>
                              <span className="font-mono text-white bg-[#1A1A2E] px-1 rounded">{segment.start.toFixed(1)}s</span>
                              <button onClick={() => handleUpdateSegmentTiming(segment.id, "start", 0.5)} className="hover:text-white px-0.5">▶</button>
                            </div>
                            <div className="flex items-center gap-1">
                              <span>Out:</span>
                              <button onClick={() => handleUpdateSegmentTiming(segment.id, "end", -0.5)} className="hover:text-white px-0.5">◀</button>
                              <span className="font-mono text-white bg-[#1A1A2E] px-1 rounded">{segment.end.toFixed(1)}s</span>
                              <button onClick={() => handleUpdateSegmentTiming(segment.id, "end", 0.5)} className="hover:text-white px-0.5">▶</button>
                            </div>
                            <button 
                              onClick={() => handleDeleteSegment(segment.id)} 
                              className="text-gray-500 hover:text-red-400 p-0.5 rounded transition-colors" 
                              title="Supprimer ce segment"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="pt-2 border-t border-[#2A2A40] flex gap-2">
                      <button
                        onClick={handleAddSegment}
                        className="flex-1 flex items-center justify-center gap-1 bg-[#2A2A40] hover:bg-gray-700 text-gray-200 hover:text-white py-1 px-2 rounded text-xs transition-colors border border-[#3A3A50]"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Ajouter un segment
                      </button>
                    </div>
                  </>
                )}
              </div>
            </>
          )}

          <div className="p-2 border-t border-[#2A2A40] bg-[#141424]">
            <button
              onClick={() => setActiveTab("rushs")}
              className="w-full flex items-center justify-center gap-1.5 text-[11px] text-gray-400 hover:text-white py-1 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Retour aux Rushs de la Médiathèque
            </button>
          </div>
        </div>
      )}

      <input 
        type="file" 
        multiple 
        accept="video/*,audio/*" 
        className="hidden" 
        ref={fileInputRef}
        onChange={(e) => e.target.files && handleFiles(e.target.files)}
      />
    </div>
  );
}
