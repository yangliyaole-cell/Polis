import { useState } from "react";
import { GameCanvas } from "./render/GameCanvas";
import { Hud } from "./ui/Hud";
import { SavePanel } from "./ui/SavePanel";
import { TilePanel } from "./ui/TilePanel";
import "./App.css";

export default function App() {
  const [saveOpen, setSaveOpen] = useState(false);

  return (
    <div className="app">
      <Hud onOpenSave={() => setSaveOpen(true)} />
      <div className="stage">
        <GameCanvas />
        <TilePanel />
      </div>
      {saveOpen ? <SavePanel onClose={() => setSaveOpen(false)} /> : null}
    </div>
  );
}
