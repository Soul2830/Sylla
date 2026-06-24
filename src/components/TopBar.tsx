import { useEditor } from "../store";
import { Download, Film, Settings, Wand2, FolderPlus, RotateCcw, Plus, AlertCircle } from "lucide-react";
import { v4 as uuidv4 } from "uuid";
import { useState } from "react";

export function TopBar() {
  const { state, dispatch } = useEditor();
  const [showResetMenu, setShowResetMenu] = useState(false);

  const handleAutoEdit = async () => {
    if (state.clips.length === 0) {
      alert("Ajoutez des clips dans la médiathèque d'abord.");
      return;
    }
    
    const autoIntent = `Fais-moi un montage automatique avec tous les clips disponibles, en respectant l'intention globale : ${state.globalIntent} et la durée cible : ${state.targetDuration}.`;
    
    const userMessage = { id: uuidv4(), role: "user" as const, text: autoIntent };
    dispatch({ type: "ADD_CHAT_MESSAGE", payload: userMessage });
    dispatch({ type: "SET_PROCESSING_AI", payload: true });

    try {
      const res = await fetch("/api/editor/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          intention: autoIntent,
          clips: state.clips,
          timeline: state.timeline,
          currentIntentConfig: state.globalIntent,
        }),
      });

      const aiData = await res.json();
      
      const aiMessage = {
        id: uuidv4(),
        role: "ai" as const,
        text: aiData.intention_comprise || "Voici ma proposition de montage automatique :",
        aiData,
      };

      dispatch({ type: "ADD_CHAT_MESSAGE", payload: aiMessage });
    } catch (err) {
      dispatch({ 
        type: "ADD_CHAT_MESSAGE", 
        payload: { id: uuidv4(), role: "ai" as const, text: "Erreur lors du montage automatique." }
      });
    } finally {
      dispatch({ type: "SET_PROCESSING_AI", payload: false });
    }
  };

  const handleNewProject = (clean: boolean) => {
    dispatch({ type: "RESET_PROJECT", payload: { clean } });
    setShowResetMenu(false);
  };

  return (
    <div className="h-14 bg-[#1A1A2E] border-b border-[#2A2A40] flex items-center justify-between px-4 text-white shrink-0 relative z-50">
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2">
          <Film className="w-5 h-5 text-[#E94560]" />
          <span className="font-semibold text-lg tracking-wide">AI.CutPro</span>
        </div>

        {/* New Project Selector */}
        <div className="relative">
          <button 
            onClick={() => setShowResetMenu(!showResetMenu)}
            className="flex items-center gap-1.5 bg-[#0D0D0D] hover:bg-[#2A2A40] text-gray-300 hover:text-white px-2.5 py-1 rounded text-xs font-semibold border border-[#2A2A40] transition-colors"
          >
            <FolderPlus className="w-3.5 h-3.5 text-[#E94560]" />
            Nouveau Projet
          </button>

          {showResetMenu && (
            <>
              <div 
                className="fixed inset-0 z-40" 
                onClick={() => setShowResetMenu(false)}
              />
              <div className="absolute left-0 mt-2 w-64 bg-[#111124] border border-[#2A2A40] rounded-lg shadow-2xl z-50 p-2 space-y-1">
                <div className="px-2.5 py-1.5 text-[11px] font-bold text-gray-500 uppercase tracking-wider flex items-center gap-1 border-b border-[#2A2A40]/50 mb-1">
                  <AlertCircle className="w-3.5 h-3.5 text-amber-500" />
                  Options de Réinitialisation
                </div>
                
                <button
                  onClick={() => handleNewProject(true)}
                  className="w-full text-left flex items-center gap-2 px-2.5 py-2 hover:bg-[#E94560]/10 hover:text-[#E94560] text-gray-300 rounded text-xs font-medium transition-colors"
                >
                  <Plus className="w-4 h-4 text-emerald-500" />
                  <div>
                    <p className="font-semibold">Projet vierge (Vide)</p>
                    <p className="text-[10px] text-gray-500">Supprime tous les médias et le montage</p>
                  </div>
                </button>

                <button
                  onClick={() => handleNewProject(false)}
                  className="w-full text-left flex items-center gap-2 px-2.5 py-2 hover:bg-[#2A2A40] text-gray-300 rounded text-xs font-medium transition-colors"
                >
                  <RotateCcw className="w-4 h-4 text-sky-400" />
                  <div>
                    <p className="font-semibold">Restaurer Projet Démo</p>
                    <p className="text-[10px] text-gray-500">Recharge les clips et la timeline de démo</p>
                  </div>
                </button>
              </div>
            </>
          )}
        </div>

        {/* Auto-save status indicator */}
        <div className="flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded bg-[#0D0D0D]/60 border border-[#2A2A40] select-none">
          {state.saveStatus === "saving" && (
            <>
              <div className="w-1.5 h-1.5 rounded-full bg-yellow-400 animate-pulse" />
              <span className="text-gray-400">Sauvegarde...</span>
            </>
          )}
          {state.saveStatus === "saved" && (
            <>
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              <span className="text-emerald-500/90">Sauvegardé</span>
            </>
          )}
          {state.saveStatus === "unsaved" && (
            <>
              <div className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-bounce" />
              <span className="text-amber-400">Non enregistré</span>
            </>
          )}
        </div>
      </div>

      <div className="flex items-center gap-4 text-sm">
        <div className="flex items-center gap-2">
          <span className="text-gray-400">Intention:</span>
          <select 
            className="bg-[#0D0D0D] border border-[#2A2A40] rounded px-2 py-1 text-white outline-none focus:border-[#E94560]"
            value={state.globalIntent}
            onChange={(e) => dispatch({ type: "SET_GLOBAL_INTENT", payload: e.target.value })}
          >
            <option value="court-métrage">Court-métrage</option>
            <option value="clip">Clip musical</option>
            <option value="reportage">Reportage</option>
            <option value="vlog">Vlog YouTube</option>
          </select>
        </div>
        
        <div className="flex items-center gap-2">
          <span className="text-gray-400">Durée cible:</span>
          <input 
            type="text" 
            className="bg-[#0D0D0D] border border-[#2A2A40] rounded w-16 px-2 py-1 text-white outline-none focus:border-[#E94560] text-center"
            value={state.targetDuration}
            onChange={(e) => dispatch({ type: "SET_TARGET_DURATION", payload: e.target.value })}
            placeholder="00:30"
          />
        </div>
      </div>

      <div className="flex items-center gap-3">
        <button 
          onClick={handleAutoEdit}
          className="flex items-center gap-2 bg-[#2A2A40] hover:bg-[#3A3A50] transition-colors px-3 py-1.5 rounded text-sm font-medium"
        >
          <Wand2 className="w-4 h-4 text-[#E94560]" />
          Montage IA
        </button>
        <button className="flex items-center gap-2 bg-[#E94560] hover:bg-[#ff4f6d] transition-colors px-3 py-1.5 rounded text-sm font-medium">
          <Download className="w-4 h-4" />
          Exporter
        </button>
      </div>
    </div>
  );
}
