// Hauptansichten Start, Journale, Export und Einstellungen. Das Fachbuch
// (AJ-11) liegt in src/renderer/src/fachbuch/. Noch nicht umgesetzte
// Ansichten zeigen leere Zustände mit klaren Hinweisen statt Scheinfunktionen.
import { SettingsTabs } from '../project/SettingsTabs';
import { JournalList } from '../journal/JournalList';
import { NewJournalButton } from '../journal/NewJournalButton';

export function ViewFrame({
  title,
  actions,
  children,
}: {
  title: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="workspace-frame space-y-6 py-7 lg:py-9 @max-[50rem]:space-y-3 @max-[50rem]:py-3">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4.5 @max-[50rem]:pb-2">
        <h1 className="workspace-heading text-3xl leading-tight lg:text-[2.35rem] @max-[50rem]:text-2xl">
          {title}
        </h1>
        {actions}
      </div>
      {children}
    </div>
  );
}

export function JournaleView() {
  return (
    <ViewFrame title="Journale" actions={<NewJournalButton />}>
      <JournalList />
    </ViewFrame>
  );
}

export function EinstellungenView() {
  return (
    <ViewFrame title="Einstellungen">
      <SettingsTabs />
    </ViewFrame>
  );
}
