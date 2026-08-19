import { useState } from "react";
import { engine } from "./game/engine";
import { migrateLegacyAutosave } from "./game/save";
import { GameCanvas } from "./render/GameCanvas";
import { CornerHud } from "./ui/CornerHud";
import { InfoRail } from "./ui/InfoRail";
import { SavePanel } from "./ui/SavePanel";
import { TitleScreen } from "./ui/TitleScreen";
import "./App.css";

migrateLegacyAutosave();

export default function App() {
  const [inGame, setInGame] = useState(false);
  const [hasSession, setHasSession] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);

  if (!inGame) {
    return (
      <TitleScreen
        hasSession={hasSession}
        onEnter={() => {
          setHasSession(true);
          setInGame(true);
        }}
      />
    );
  }

  return (
    <div className="app">
      <div className="stage">
        <GameCanvas />
        <CornerHud
          onOpenSave={() => setSaveOpen(true)}
          onBackToTitle={() => {
            engine.autosave();
            setSaveOpen(false);
            setInGame(false);
          }}
        />
        <InfoRail />
      </div>
      {saveOpen ? <SavePanel onClose={() => setSaveOpen(false)} /> : null}
    </div>
  );
}
