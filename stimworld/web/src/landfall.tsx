/** The start of the valley's page: its panels, then the valley itself. */
import * as THREE from "three";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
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
import { buildValley } from "./valley/tools/buildValley";
import { Editor } from "./valley/tools/edit/Editor";
import { openEditor } from "./valley/tools/edit/openClose";
import { frame } from "./valley/tools/frame";
import { setLook } from "./valley/tools/setLook";

const panels = (
  <>
    <Hud onBuild={enterBuild}><ValleySettings onLook={setLook} onEdit={() => openEditor()} /></Hud>
    <CameraTools />
    <SampleNote />
    <SidePanel />
    <ValleyToast />
    <ClinicNote />
    <BuildBar />
    <Editor />
  </>
);
flushSync(() => createRoot(document.getElementById("panels")!).render(panels));
buildValley();
// for the checks in browser_tests, which draw frames of their own
window.valleyForTests = { THREE, scene, renderer, setLook, frame };
