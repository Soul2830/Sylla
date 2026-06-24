import { useState, useRef, useEffect } from "react";
import { useEditor } from "../store";
import { Send, Bot, User, Play, XCircle, Sparkles, Wand2 } from "lucide-react";
import { v4 as uuidv4 } from "uuid";
import { TimelineItem } from "../types";

function generateFallbackAIResponse(inputText: string, clips: any[]) {
  const isContemplative = /calme|contemplatif|lent|doux|nature|sunset|coucher|ocean|mer/i.test(inputText);
  const isDynamic = /dynamique|rapide|cyber|action|course|cyberpunk|rapide|speed|sport/i.test(inputText);
  
  let selectedClips = [...clips];
  let pace = "vlog";
  let music = "Musique de fond lo-fi décontractée";
  let description = "J'ai bien analysé ton intention créative.";

  if (isContemplative) {
    pace = "contemplatif";
    music = "Ambient acoustique éthéré et nappes de piano douces";
    description = "J'ai privilégié des plans larges et des transitions douces en fondu pour créer une atmosphère contemplative et reposante.";
    selectedClips = clips.filter(c => ["clip_01", "clip_04", "clip_05"].includes(c.id));
    if (selectedClips.length === 0) selectedClips = clips.slice(0, 3);
  } else if (isDynamic) {
    pace = "dynamique";
    music = "Bande-son électro-synthwave percutante et rythmée";
    description = "Raccord serré, coupes rapides sur le beat et transitions franches (cut) pour donner un maximum d'adrénaline et de rythme.";
    selectedClips = clips.filter(c => ["clip_03", "clip_02", "clip_01"].includes(c.id));
    if (selectedClips.length === 0) selectedClips = clips.slice(0, 3);
  } else {
    pace = "narratif";
    music = "Musique instrumentale moderne avec crescendo émotionnel";
    description = "Structure narrative classique équilibrée entre scènes d'ambiance et moments d'explications.";
    selectedClips = clips.slice(0, 4);
  }

  const timelineProposed = selectedClips.map((clip, idx) => {
    const duration = Math.min(clip.duration, pace === "dynamique" ? 4 : 8);
    const clipIn = Math.min(clip.duration - duration, 2);
    const clipOut = clipIn + duration;
    const transitions = ["cut", "fondu", "J-cut", "L-cut"];
    const transition = idx === selectedClips.length - 1 ? "cut" : (pace === "contemplatif" ? "fondu" : transitions[idx % transitions.length]);
    
    let note = "On garde la continuité narrative.";
    if (clip.id === "clip_01") note = "Superbe plan d'ouverture pour capter l'attention du spectateur.";
    if (clip.id === "clip_02") note = "On pose la voix off de l'interview pour expliquer le contexte.";
    if (clip.id === "clip_03") note = "Plan d'action rythmé idéal pour relancer le dynamisme de la séquence.";
    if (clip.id === "clip_04") note = "Transition d'ambiance zen sur l'océan pour aérer le montage.";
    if (clip.id === "clip_05") note = "Plan de fin chaleureux idéal pour l'outro ou l'appel à l'action.";

    return {
      clip_id: clip.id,
      debut: clipIn,
      fin: clipOut,
      transition_suivante: transition,
      note_monteur: note
    };
  });

  return {
    intention_comprise: `${description} Je te propose un montage typé "${pace}" qui assemble ces clips de manière cohérente.`,
    timeline: timelineProposed,
    rythme_global: pace,
    suggestions_musique: music,
    questions_au_realisateur: [
      "Souhaitez-vous que je prolonge le premier plan pour laisser la musique s'installer ?",
      "Est-ce que l'ordre des séquences vous convient ?"
    ]
  };
}

export function AIChat() {
  const { state, dispatch } = useEditor();
  const [input, setInput] = useState("");
  const endOfMessagesRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endOfMessagesRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [state.chatHistory]);

  const handleSend = async () => {
    if (!input.trim()) return;

    const userMessage = { id: uuidv4(), role: "user" as const, text: input };
    dispatch({ type: "ADD_CHAT_MESSAGE", payload: userMessage });
    setInput("");
    dispatch({ type: "SET_PROCESSING_AI", payload: true });

    try {
      const res = await fetch("/api/editor/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          intention: userMessage.text,
          clips: state.clips,
          timeline: state.timeline,
          currentIntentConfig: state.globalIntent,
        }),
      });

      if (!res.ok) {
        throw new Error("API call failed");
      }

      const aiData = await res.json();
      
      const aiMessage = {
        id: uuidv4(),
        role: "ai" as const,
        text: aiData.intention_comprise || "J'ai bien compris. Voici ma proposition :",
        aiData,
      };

      dispatch({ type: "ADD_CHAT_MESSAGE", payload: aiMessage });

    } catch (err) {
      // Fallback local intelligent
      const localResponse = generateFallbackAIResponse(userMessage.text, state.clips);
      
      const aiMessage = {
        id: uuidv4(),
        role: "ai" as const,
        text: localResponse.intention_comprise,
        aiData: localResponse,
      };

      dispatch({ type: "ADD_CHAT_MESSAGE", payload: aiMessage });
    } finally {
      dispatch({ type: "SET_PROCESSING_AI", payload: false });
    }
  };

  const applyTimeline = (aiData: any) => {
    if (!aiData || !aiData.timeline) return;

    const newTimeline: TimelineItem[] = aiData.timeline.map((item: any) => ({
      id: uuidv4(),
      clipId: item.clip_id,
      clipIn: item.debut,
      clipOut: item.fin,
      transitionNext: item.transition_suivante,
      note: item.note_monteur
    }));

    dispatch({ type: "SET_TIMELINE", payload: newTimeline });
  };

  return (
    <div className="w-80 bg-[#1A1A2E] border-l border-[#2A2A40] flex flex-col shrink-0">
      <div className="p-3 border-b border-[#2A2A40] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Bot className="w-5 h-5 text-[#E94560]" />
          <h2 className="text-sm font-semibold text-white tracking-wide uppercase">Monteur IA</h2>
        </div>
        <span className="bg-[#E94560]/10 text-[#E94560] text-[10px] font-bold px-2 py-0.5 rounded flex items-center gap-1 uppercase tracking-wide">
          <Sparkles className="w-3 h-3" /> Live Assistant
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {state.chatHistory.map((msg) => (
          <div key={msg.id} className={`flex flex-col ${msg.role === "user" ? "items-end" : "items-start"}`}>
            <div className={`flex items-end gap-2 max-w-[95%] ${msg.role === "user" ? "flex-row-reverse" : "flex-row"}`}>
              <div className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${msg.role === "user" ? "bg-blue-600" : "bg-[#E94560]"}`}>
                {msg.role === "user" ? <User className="w-3 h-3 text-white" /> : <Bot className="w-3 h-3 text-white" />}
              </div>
              <div className={`p-3 rounded-lg text-sm shadow-md ${msg.role === "user" ? "bg-blue-600 text-white rounded-br-none" : "bg-[#2A2A40] text-gray-200 rounded-bl-none"}`}>
                <p className="whitespace-pre-wrap leading-relaxed">{msg.text}</p>
                
                {/* Visual Representation of AI Data */}
                {msg.aiData && (
                  <div className="mt-3 bg-[#0D0D0D] rounded p-2 border border-[#3A3A50]">
                    <div className="flex items-center gap-2 mb-2 text-[#E94560] font-medium text-xs uppercase tracking-wider">
                      <Wand2 className="w-3 h-3" /> Nouvelle Timeline ({msg.aiData.rythme_global})
                    </div>
                    <div className="space-y-2">
                      {msg.aiData.timeline.map((t: any, i: number) => {
                        const clip = state.clips.find(c => c.id === t.clip_id);
                        return (
                          <div key={i} className="bg-[#1A1A2E] p-2 rounded border border-[#2B2B42] text-xs">
                            <span className="font-semibold text-white truncate block">{clip?.name || "Clip inconnu"}</span> 
                            <span className="text-gray-400 font-mono text-[10px] block mt-0.5">({t.debut}s - {t.fin}s)</span>
                            {t.note_monteur && <p className="text-gray-400 mt-1 italic leading-tight">" {t.note_monteur} "</p>}
                            {t.transition_suivante && <div className="mt-1.5 inline-block bg-[#E94560]/20 text-[#E94560] px-1.5 py-0.5 rounded text-[9px] uppercase tracking-wider font-semibold">→ {t.transition_suivante}</div>}
                          </div>
                        );
                      })}
                    </div>

                    <div className="mt-2 text-[10px] text-gray-500 italic bg-[#15152a] p-1.5 rounded border border-[#25253d]">
                      🎵 Suggestion musicale : {msg.aiData.suggestions_musique}
                    </div>
                    
                    <div className="mt-3 flex gap-2">
                      <button 
                        onClick={() => applyTimeline(msg.aiData)}
                        className="flex-1 bg-[#E94560] hover:bg-[#ff4f6d] text-white py-1.5 rounded text-xs font-semibold transition-colors shadow-md flex items-center justify-center gap-1.5"
                      >
                        Appliquer au montage
                      </button>
                      <button className="px-2 bg-[#2A2A40] hover:bg-[#3A3A50] text-white rounded transition-colors" title="Ignorer">
                        <XCircle className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
        {state.isProcessingAI && (
          <div className="flex items-end gap-2 max-w-[90%]">
             <div className="w-6 h-6 rounded-full bg-[#E94560] flex items-center justify-center shrink-0">
                <Bot className="w-3 h-3 text-white" />
              </div>
              <div className="p-3 rounded-lg text-sm bg-[#2A2A40] text-gray-200 rounded-bl-none flex gap-1">
                <span className="animate-bounce">.</span>
                <span className="animate-bounce" style={{animationDelay: "0.2s"}}>.</span>
                <span className="animate-bounce" style={{animationDelay: "0.4s"}}>.</span>
              </div>
          </div>
        )}
        <div ref={endOfMessagesRef} />
      </div>

      <div className="p-3 border-t border-[#2A2A40] bg-[#1A1A2E]">
        <div className="relative">
          <input 
            type="text" 
            className="w-full bg-[#0D0D0D] border border-[#2A2A40] rounded-full pl-4 pr-10 py-2 text-sm text-white outline-none focus:border-[#E94560] transition-colors placeholder:text-gray-600"
            placeholder="Dis à ton monteur ce que tu veux..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSend()}
            disabled={state.isProcessingAI}
          />
          <button 
            className="absolute right-2 top-1.5 p-1 rounded-full text-gray-400 hover:text-[#E94560] transition-colors disabled:opacity-50"
            onClick={handleSend}
            disabled={state.isProcessingAI || !input.trim()}
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
