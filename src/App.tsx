import { EditorProvider } from "./store";
import { TopBar } from "./components/TopBar";
import { MediaLibrary } from "./components/MediaLibrary";
import { Timeline } from "./components/Timeline";
import { VideoPlayer } from "./components/VideoPlayer";
import { AIChat } from "./components/AIChat";

export default function App() {
  return (
    <EditorProvider>
      <div className="flex flex-col h-screen bg-[#0D0D0D] text-gray-200 overflow-hidden font-sans">
        <TopBar />
        <div className="flex flex-1 overflow-hidden">
          <MediaLibrary />
          <div className="flex flex-col flex-1 overflow-hidden">
            <VideoPlayer />
            <Timeline />
          </div>
          <AIChat />
        </div>
      </div>
    </EditorProvider>
  );
}
