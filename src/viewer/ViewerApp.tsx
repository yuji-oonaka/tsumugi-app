import { useCallback, useState } from "react";
import type { PublicFamily } from "../domain/publicFamily";
import type { ViewMode } from "../domain/viewScope";
import { FamilyView } from "../ui/FamilyView";
import { LicenseDialog } from "../ui/LicenseDialog";
import { PersonDrawer } from "../ui/PersonDrawer";
import { ViewControls } from "../ui/ViewControls";

interface ViewerAppProps {
  family: PublicFamily;
  licenses: string;
  initialMode: ViewMode;
}

/** 閲覧専用HTMLの画面。編集・読込・書き出しの機能は持たない */
export function ViewerApp({ family, licenses, initialMode }: ViewerAppProps) {
  const [mode, setMode] = useState(initialMode);
  const [topId, setTopId] = useState(family.topId);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showsLicenses, setShowsLicenses] = useState(false);
  const loadLicenses = useCallback(async () => licenses, [licenses]);

  const selected = family.people.find((p) => p.id === selectedId);
  const setTop = (id: string) => {
    setTopId(id);
    if (selectedId !== null) setSelectedId(id);
  };

  return (
    <div className={selected ? "app detail-open" : "app"}>
      <header className="toolbar">
        <h1>つむぎ</h1>
        <ViewControls
          // 「非公開」が並んでも選べないため、中心になっている間だけ出す
          people={family.people.filter(
            (p) => p.id === topId || !family.maskedIds.includes(p.id),
          )}
          mode={mode}
          topId={topId}
          onModeChange={setMode}
          onTopChange={setTop}
        />
        <button
          type="button"
          className="link push-left"
          onClick={() => setShowsLicenses(true)}
        >
          ライセンス
        </button>
      </header>
      <div className="workspace">
        <FamilyView
          data={family}
          mode={mode}
          topId={topId}
          selectedId={selectedId}
          onSelect={setSelectedId}
          onSetTop={setTop}
          zoomable
        />
        {selected && (
          <PersonDrawer
            key={selected.id}
            person={selected}
            data={family}
            topId={topId}
            hideBlank
            onSelect={setSelectedId}
            onSetTop={() => setTop(selected.id)}
            onClose={() => setSelectedId(null)}
          />
        )}
      </div>
      {showsLicenses && (
        <LicenseDialog
          load={loadLicenses}
          onClose={() => setShowsLicenses(false)}
        />
      )}
    </div>
  );
}
