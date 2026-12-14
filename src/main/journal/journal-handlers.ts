// IPC-Handler für Journale. Alle setzen ein geöffnetes Projekt voraus.
import type { Handlers } from '../ipc-handler';
import type { TemplateService } from '../templates/template-service';
import type { JournalService } from './journal-service';

type JournalChannels =
  | 'journal:list'
  | 'journal:get'
  | 'journal:create'
  | 'journal:createUek'
  | 'journal:updateMeta'
  | 'journal:updateSections'
  | 'journal:setStatus'
  | 'journal:setQvSelected'
  | 'journal:duplicate'
  | 'journal:delete'
  | 'journal:discardUntouched';

export function createJournalHandlers(
  journals: JournalService,
  templates: TemplateService,
): Pick<Handlers, JournalChannels> {
  return {
    'journal:list': ({ includeArchived }) => journals.list({ includeArchived }),
    'journal:get': ({ id }) => journals.get(id),
    // Vorlage (oder Standardvorlage) in Startinhalt auflösen
    'journal:create': (req) => journals.create(templates.resolve(req?.template)),
    'journal:createUek': ({ slot }) => journals.createUek(slot),
    'journal:updateMeta': ({ id, meta }) => journals.updateMeta(id, meta),
    'journal:updateSections': ({ id, sections }) => journals.updateSections(id, sections),
    'journal:setStatus': ({ id, status }) => journals.setStatus(id, status),
    'journal:setQvSelected': ({ id, selected }) => journals.setQvSelected(id, selected),
    'journal:duplicate': ({ id }) => journals.duplicate(id),
    'journal:discardUntouched': ({ id }) => ({ discarded: journals.discardIfUntouched(id) }),
    'journal:delete': ({ id }) => ({ deleted: journals.delete(id) }),
  };
}
