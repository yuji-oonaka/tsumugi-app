import { createRoot } from "react-dom/client";
import type { PublicFamily } from "../domain/publicFamily";
import "../ui/app.css";
import { ViewerApp } from "./ViewerApp";
import "./viewer.css";

// createViewerHtml.tsx が作るHTMLの中で動く

const root = document.getElementById("root")!;
const family: PublicFamily = JSON.parse(
  document.getElementById("family")!.textContent!,
);

// 写真は一覧の画像にだけ入っているため、画面を置き換える前に読み取る
const photos = new Map(
  [...root.querySelectorAll<HTMLImageElement>("img[data-photo-of]")].map(
    (img) => [img.dataset.photoOf!, img.src],
  ),
);
for (const person of family.people) {
  person.photoData = photos.get(person.id) ?? "";
}

const licenses = document.getElementById("licenses")!.textContent!;

const isNarrow = window.matchMedia("(max-width: 760px)").matches;
createRoot(root).render(
  <ViewerApp
    family={family}
    licenses={licenses}
    initialMode={isNarrow ? "focus" : "all"}
  />,
);
