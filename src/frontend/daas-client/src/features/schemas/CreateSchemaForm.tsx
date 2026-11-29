import { useState, type FormEvent } from 'react';
import { schemaApi } from '../../app/api';
import { ErrorState } from '../../shared/States';
import { blankField, prepareFields, SchemaFieldEditor } from './SchemaFieldEditor';

type Props = { onCreated: () => Promise<void> };

export function CreateSchemaForm({ onCreated }: Props) {
  const [name, setName] = useState('');
  const [fields, setFields] = useState(() => [blankField()]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault();
    const cleanedName = name.trim();
    if (!cleanedName) {
      setError('Add a schema name.');
      return;
    }
    setSaving(true); setError(''); setSuccess('');
    try {
      const result = await schemaApi.create({ name: cleanedName, fields: prepareFields(fields) });
      setName(''); setFields([blankField()]);
      setSuccess(`Schema created (${result.id}).`);
      await onCreated();
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not create schema.'); }
    finally { setSaving(false); }
  }

  return <form className="schema-form" onSubmit={event => void submit(event)}>
    {error && <ErrorState>{error}</ErrorState>}{success && <div className="notice success-notice" role="status">{success}</div>}
    <label className="input-label" htmlFor="schema-name">Schema name</label>
    <input id="schema-name" className="text-input" value={name} onChange={event => setName(event.target.value)} placeholder="e.g. Customer profile" maxLength={120} required />
    <div className="fields-heading"><span className="input-label">Fields</span></div>
    <SchemaFieldEditor fields={fields} onChange={setFields} />
    <button className="button button-primary create-submit" disabled={saving}>{saving ? 'Creating…' : 'Create schema'} <span aria-hidden="true">→</span></button>
  </form>;
}
