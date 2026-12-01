import { useState, type FormEvent } from 'react';
import { schemaApi } from '../../app/api';
import { ErrorState } from '../../shared/States';
import { blankField, prepareFields, SchemaFieldEditor } from './SchemaFieldEditor';

export function CreateSchemaForm({ onCreated }: { onCreated: (id: string, name: string) => Promise<void> }) {
  const [name, setName] = useState('');
  const [fields, setFields] = useState(() => [blankField()]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault();
    const schemaName = name.trim();
    if (!schemaName) {
      setError('Enter a schema name.'); return;
    }
    setSaving(true); setError('');
    try {
      const result = await schemaApi.create({ name: schemaName, fields: prepareFields(fields) });
      await onCreated(result.id, schemaName);
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not save schema.'); }
    finally { setSaving(false); }
  }

  return <form onSubmit={event => void submit(event)}>
    {error && <ErrorState>{error}</ErrorState>}
    <fieldset className="form-stack" disabled={saving}>
      <label>Schema name<input autoFocus value={name} onChange={event => setName(event.target.value)} placeholder="e.g. Customer" maxLength={120} required /></label>
      <div className="fields-heading"><strong>Field definitions</strong><span>{fields.length}</span></div>
      <SchemaFieldEditor fields={fields} onChange={setFields} />
      <button className="button button-primary">{saving ? 'Saving…' : 'Save schema'}</button>
    </fieldset>
  </form>;
}
