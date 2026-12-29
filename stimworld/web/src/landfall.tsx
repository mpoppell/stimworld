/** The start of the valley's page: its panels, then the valley itself. */
import * as THREE from "three";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import "./styles/tokens.css";  // the shared sizes; the valley's own look below wins where it differs
import "./styles/valley.css";
import { renderer, scene } from "./valley/world/renderer";
import { CameraTools } from "./valley/panels/CameraTools";
import { ClinicNote } from "./valley/panels/ClinicNote";
import { Hud } from "./valley/panels/Hud";
import { SampleNote } from "./valley/panels/SampleNote";
import { SidePanel } from "./valley/panels/SidePanel";
import { ValleySettings } from "./valley/panels/ValleySettings";
import { ValleyToast } from "./valley/panels/ValleyToast";
import { enterBuild } from "./valley/tools/build/build";
import { BuildBar } from "./valley/tools/build/BuildBar";
import { ReplayBar } from "./valley/panels/ReplayBar";
import { closeReplay, openReplay, playPause, seekReplay, setSpeed, stepWeek } from "./valley/tools/replay";
import { startValley } from "./valley/tools/startValley";
import { Editor } from "./valley/tools/edit/Editor";
import { openEditor } from "./valley/tools/edit/openClose";
import { frame } from "./valley/tools/frame";
import { setLook } from "./valley/tools/setLook";

const panels = (
  <>
    <Hud onBuild={enterBuild} onReplay={() => openReplay()}><ValleySettings onLook={setLook} onEdit={() => openEditor()} /></Hud>
    <CameraTools />
    <SampleNote />
    <SidePanel />
    <ValleyToast />
    <ClinicNote />
    <BuildBar />
    <ReplayBar onPlay={playPause} onSeek={seekReplay} onSpeed={setSpeed} onWeek={stepWeek} onClose={closeReplay} />
    <Editor />
  </>
);
flushSync(() => createRoot(document.getElementById("panels")!).render(panels));
startValley();
// for the checks in browser_tests, which draw frames of their own
window.valleyForTests = { THREE, scene, renderer, setLook, frame };
